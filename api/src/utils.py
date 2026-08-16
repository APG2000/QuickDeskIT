from fastapi import UploadFile, HTTPException
from src.core.constants import ALLOWED_EXTENSIONS, ALLOWED_MIME_TYPES


def validate_file_type(file: UploadFile):
    # Validação pela extensão
    ext = file.filename.rsplit(".", 1)[-1].lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type. Allowed types: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Validação pelo MIME type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported MIME type. Allowed types: {', '.join(ALLOWED_MIME_TYPES)}"
        )
