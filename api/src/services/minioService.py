import io
import os
import mimetypes
from datetime import timedelta
from typing import List
import uuid
import logging
from fastapi import UploadFile
from minio import Minio  # type: ignore
from minio.error import S3Error

from src.core.settings import settings

logger = logging.getLogger(__name__)

class MinioService:

    _buckets_checked: bool = False

    def __init__(self):
        self.endpoint = os.getenv("MINIO_ENDPOINT")
        self.external_endpoint = os.getenv("MINIO_PUBLIC_URL", "localhost:9000")

        self.user = os.getenv("MINIO_ROOT_USER")
        self.password = os.getenv("MINIO_ROOT_PASSWORD")
        self.bucket   = os.getenv("MINIO_BUCKET_NAME")
        self.profile_pic_bucket = os.getenv("MINIO_PROFILE_PIC_BUCKET_NAME")

        self.secure = os.getenv("MINIO_SECURE", "false").lower() == "true"
        self.external_secure = os.getenv("MINIO_EXTERNAL_SECURE",os.getenv("MINIO_SECURE", "false"),).lower() == "true"

        missing = [
            name for name, val in {
                "MINIO_ENDPOINT": self.endpoint,
                "MINIO_ROOT_USER": self.user,
                "MINIO_ROOT_PASSWORD": self.password,
                "MINIO_BUCKET_NAME": self.bucket,
                "MINIO_PROFILE_PIC_BUCKET_NAME": self.profile_pic_bucket,
            }.items() if not val
        ]
        if missing:
            logger.info(f" Missing required environment variables: {', '.join(missing)}")
            raise ValueError(f"[MinIO] Missing required environment variables: {', '.join(missing)}")




        clean_endpoint = self.endpoint.replace("http://", "").replace("https://", "")

        self.client = Minio(
            clean_endpoint,
            access_key=self.user,
            secret_key=self.password,
            secure=self.secure,
        )

        if self.external_endpoint:
            clean_external = self.external_endpoint.replace("http://", "").replace("https://", "")
            self.external_client = Minio(
                clean_external,
                access_key=self.user,
                secret_key=self.password,
                secure=self.external_secure,
            )
        else:
            self.external_client = self.client

        if not MinioService._buckets_checked:
            self._ensure_bucket_exists()
            MinioService._buckets_checked = True
        else:
            logger.debug("minio.bucket_check_skipped already verified in this process")

    def _ensure_bucket_exists(self):
        try:
            form_bucket_exists = self.client.bucket_exists(self.bucket)
            profile_pic_buctet_exists = self.client.bucket_exists(self.profile_pic_bucket)
            if not form_bucket_exists:
                logger.info("minio.bucket_not_found bucket=%s creating", self.bucket)
                self.client.make_bucket(self.bucket)
                logger.info("minio.bucket_created bucket=%s", self.bucket)
            else:
                logger.info("minio.bucket_exists bucket=%s", self.bucket)
            if not profile_pic_buctet_exists:
                logger.info("minio.bucket_not_found bucket=%s creating", self.profile_pic_bucket)
                self.client.make_bucket(self.profile_pic_bucket)
                logger.info("minio.bucket_created bucket=%s", self.profile_pic_bucket)
            else:
                logger.info("minio.bucket_exists bucket=%s", self.profile_pic_bucket)
        except S3Error as e:
            logger.exception("minio.bucket_init_error bucket=%s", self.bucket)
            raise e

    def _guess_content_type(self, filename: str, provided_content_type: str | None = None) -> str:
        if provided_content_type and provided_content_type.strip():
            return provided_content_type

        guessed, _ = mimetypes.guess_type(filename)
        if guessed:
            return guessed

        return "application/octet-stream"

    def upload_form_file(
        self,
        content: bytes,
        filename: str,
        folder: str,
        content_type: str | None = None,
    ) -> str:
        extension = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
        unique_name = f"{uuid.uuid4()}.{extension}"
        object_name = f"{folder.strip('/')}/{unique_name}"

        resolved_content_type = self._guess_content_type(filename, content_type)

        data_stream = io.BytesIO(content)
        self.client.put_object(
            bucket_name=self.bucket,
            object_name=object_name,
            data=data_stream,
            length=len(content),
            content_type=resolved_content_type,
        )
        logger.debug("minio.file_uploaded filename=%s object_name=%s", filename, object_name)
        return object_name

    def upload_file(self, file: UploadFile, prefix: str = "uploads", bucket: str = None) -> str:
        extension = file.filename.rsplit(".", 1)[-1] if "." in file.filename else "bin"
        unique_name = f"{uuid.uuid4()}.{extension}"
        object_name = f"{prefix}/{unique_name}"

        resolved_content_type = self._guess_content_type(file.filename, file.content_type)

        self.client.put_object(
            bucket_name=bucket or self.bucket, # se nao for passado bucket, usa o bucket de forms , se sim usar o do profile pic
            object_name=object_name,
            data=file.file,
            length=-1,
            part_size=10 * 1024 * 1024,
            content_type=resolved_content_type,
        )
        return object_name

    def upload_multiple_files(self, files: List[UploadFile], prefix: str = "uploads") -> List[str]:
        return [self.upload_file(f, prefix=prefix) for f in files]

    def upload_file_to_folder(self, file: UploadFile, folder: str) -> str:
        return self.upload_file(file=file, prefix=folder.strip("/"))

    def upload_multiple_files_to_folder(self, files: List[UploadFile], folder: str) -> List[str]:
        return self.upload_multiple_files(files=files, prefix=folder.strip("/"))


    def get_file_stream(self, object_name: str, bucket: str = None):
        return self.client.get_object(bucket_name=bucket or self.bucket, object_name=object_name)

    def get_file_info(self, object_name: str, bucket: str = None):
        return self.client.stat_object(bucket_name=bucket or self.bucket, object_name=object_name)

    def get_download_url(self, object_name: str, expires: int = 3600, bucket: str = None) -> str:
       
        return self.external_client.presigned_get_object(
            bucket_name=bucket or self.bucket,
            object_name=object_name,
            expires=timedelta(seconds=expires),
        )


    def delete_file(self, object_name: str, bucket: str = None):
        try:
            self.client.remove_object(bucket or self.bucket, object_name)
        except S3Error as e:
            logger.exception("minio.delete_error object_name=%s", object_name)
            raise e