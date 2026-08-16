import os
import re
from typing import List, Optional
from src.models.ProfilePic import ProfilePic
from src.services.minioService import MinioService
from dotenv import load_dotenv
from sqlmodel import UUID , Session
from src.models.user import  UserCreate,UserResponse, UserUpdate
import requests 
from src.Enums.RoleEnum import RoleEnum
import logging
from fastapi import  File, UploadFile

logger = logging.getLogger(__name__)

load_dotenv()  

KEYCLOAK_BASE = os.getenv("KC_BASE_URL_INTERNAL", os.getenv("KEYCLOAK_BASE_URL"))
REALM = os.getenv("KC_REALM")
BACKEND_CLIENT_ID = os.getenv("KC_BACKEND_CLIENT_ID")
BACKEND_CLIENT_SECRET = os.getenv("KC_BACKEND_CLIENT_SECRET")
KEYCLOAK_BASE_URL = os.getenv("KEYCLOAK_BASE_URL")
KEYCLOAK_FRONTEND_CLIENT_ID = os.getenv("KEYCLOAK_FRONTEND_CLIENT_ID")
FRONTEND_URL = os.getenv("KC_ALLOWED_FRONTEND_ORIGINS", KEYCLOAK_BASE_URL)  

TOKEN_URL = f"{KEYCLOAK_BASE}/realms/{REALM}/protocol/openid-connect/token"
ADMIN_USERS_URL = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users"
OPENID_CONFIG = f"{KEYCLOAK_BASE}/realms/{REALM}/.well-known/openid-configuration"

CONTENT_TYPE:str ="application/json"
    

class UserService:
    def __init__(self):
        self.current_token = None
        self.profile_pic_bucket = os.getenv("MINIO_PROFILE_PIC_BUCKET_NAME")
        self.minio = MinioService()
        

    def _get_admin_token(self):
        payload = {
            "client_id": BACKEND_CLIENT_ID,
            "client_secret": BACKEND_CLIENT_SECRET,
            "grant_type": "client_credentials"
        }
        response = requests.post(TOKEN_URL, data=payload)
        response.raise_for_status()
        token_data = response.json()
        return token_data["access_token"]
    
    ## depois validar so pra imagens 
    def crete_user_profile_pic(self, user_id: str, file: UploadFile) -> bool:
        if file.content_type not in ["image/jpeg", "image/png", "image/webp"]:
            logger.error(f"Invalid file type for profile picture: {file.content_type}")
            return False
        try:
            # Remove all existing profile pics with this user_id (regardless of extension)
            objects = self.minio.client.list_objects(self.profile_pic_bucket, prefix=user_id)
            for obj in objects:
                self.minio.client.remove_object(self.profile_pic_bucket, obj.object_name)
                logger.debug(f"Removed existing profile picture: {obj.object_name}")
        except Exception as e:
            logger.warning(f"Warning: Error removing existing profile pictures for user {user_id}: {e}")      

        file_extension = os.path.splitext(file.filename)[1]
        object_name = f"{user_id}{file_extension}"
        try:
            self.minio.client.put_object(
                bucket_name=self.profile_pic_bucket,
                object_name=object_name,
                data=file.file,
                length=-1,  # Use -1 for unknown size (streaming)
                part_size=10*1024*1024  # 10MB part size for multipart upload
            )
            logger.info(f"Profile picture uploaded successfully for user {user_id}")
            return True
        except Exception as e:
            logger.error(f"Failed to upload profile picture for user {user_id}: {e}")
            return False
        
    def get_user_profile_pic(self, user_id: str) -> Optional[ProfilePic]:
        try:
            objects = self.minio.client.list_objects(self.profile_pic_bucket, prefix=user_id)
            for obj in objects:
                file_key = obj.object_name
                file_name = file_key.split("/")[-1]
                extension = file_name.rsplit(".", 1)[-1].lower() if "." in file_name else "jpeg"
                mime_types = {"jpg": "image/jpeg", "jpeg": "image/jpeg", "png": "image/png", "webp": "image/webp"}
                mime_type = mime_types.get(extension, "image/jpeg")
                return ProfilePic(
                    fileKey=file_key,
                    fileName=file_name,
                    mimeType=mime_type,
                    size=obj.size,
                    userID=user_id
                )
            logger.info(f"No profile picture found for user {user_id}")
            return None
        except Exception as e:
            logger.error(f"Failed to retrieve profile picture for user {user_id}: {e}")
            return None
    
    
    def _get_role_id(self, admin_token: str, role_name: str):
        """Busca o ID de uma role pelo nome (realm-level role)"""

        roles_url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/roles/{role_name}"
        logger.debug("keycloak.role_search role_name=%s url=%s", role_name, roles_url)
        
        response = requests.get(roles_url, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        logger.debug("keycloak.role_search_status status=%s", response.status_code)
        
        if response.status_code == 200:
            role_data = response.json()
            #print(f"Role data found: {role_data}")
            return role_data
        else:
            logger.warning("keycloak.role_not_found role_name=%s status=%s", role_name, response.status_code)
            #print(f"Response: {response.text}")
            return None
    
    def _assign_role_to_user(self, admin_token: str, user_id: str, role_name: str):
        """Atribui uma realm-level role a um usuário"""
        
        logger.info(f"Attempting to assign realm-level role '{role_name}' to user {user_id}")        
        role_data = self._get_role_id(admin_token, role_name)
        if not role_data:
            logger.warning("keycloak.cannot_assign_role role_name=%s", role_name)
            return False
        
        user_roles_url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/role-mappings/realm"
        
        payload = [role_data]
        
        response = requests.post(user_roles_url, json=payload, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        if response.status_code == 204:
            logger.info(f"Realm-level role '{role_name}' assigned to user successfully")
            return True
        else:
            logger.error(f"Failed to assign role (status {response.status_code}): {response.text}")
            return False
        
    def change_user_role(self, user_id: str, new_role: str):
        if new_role.upper() not in RoleEnum.__members__:
            logger.error(f"Invalid role: {new_role}")
            return False
        admin_token = self._get_admin_token()
        
        user_roles_url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/role-mappings/realm"
        
        response = requests.get(user_roles_url, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        if response.status_code != 200:
            logger.error(f"Failed to get user roles (status {response.status_code}): {response.text}")
            return False
        
        current_roles = response.json()
        
        if current_roles:
            response = requests.delete(user_roles_url, json=current_roles, headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": CONTENT_TYPE
            })
            
            if response.status_code != 204:
                logger.error(f"Failed to remove current roles (status {response.status_code}): {response.text}")
                return False
        
        # Atribuir a nova role
        success = self._assign_role_to_user(admin_token, user_id, new_role)
        return success

    def create_user_in_keycloak(self, data: UserCreate):
        payload = {
            "username": data.username,
            "email": data.email,
            "firstName": data.firstName,
            "lastName": data.lastName,
            "enabled": data.enabled,
            "emailVerified": data.emailVerified,
            "credentials": [
                {
                    "type": "password",
                    "value": data.password,
                    "temporary": False
                }
            ],
            #"attributes": attributes
        }

        # ---- chamada à API do Keycloak ----
        admin_token = self._get_admin_token()
        response = requests.post(ADMIN_USERS_URL, json=payload, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        if response.status_code != 201:
            logger.error(f"Failed to create user in Keycloak (status {response.status_code}): {response.text}")
            #logger.error(f"Failed to create user in Keycloak (status {response.status_code}): {response.text}")
            return None
        logger.info("User created in Keycloak successfully")
        
        # Keycloak retorna 201 com corpo vazio e Location header com o ID do usuário
        location = response.headers.get('Location', '')
        user_id = location.split('/')[-1] if location else None
        
        if user_id:
            logger.info(f"New user ID: {user_id}")
            
            # Atribuir role ao usuário
            if data.role:
              success_assign_role = self._assign_role_to_user(admin_token, user_id, data.role.name)
              logger.info(f"Assigning role '{data.role.name}' to user {user_id}: {'Success' if success_assign_role else 'Failed'}")
              if not success_assign_role:
                    logger.warning(f"Warning: Failed to assign role '{data.role}' to user {user_id}")
                    return None
        else:
            logger.warning("Warning: Could not extract user ID from Location header")
        
        response_data=UserResponse(
                userID=user_id,
                username=data.username,
                email=data.email,
                firstName=data.firstName,
                lastName=data.lastName,
                enabled=data.enabled,
                emailVerified=data.emailVerified,
                role = data.role
                )
        
        return response_data


    def get_user_from_keycloak(self, user_id: str):
        admin_token = self._get_admin_token()
        # Validate user_id is a valid UUID to prevent path traversal
        if not re.match(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$', user_id.lower()):
            logger.warning("keycloak.invalid_user_id user_id=%s", user_id)
            return None
        
        user_url = f"{ADMIN_USERS_URL}/{user_id}"
        response = requests.get(user_url, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        if response.status_code != 200:
            logger.error(f"Failed to get user (status {response.status_code}): {response.text}")
            return None
        user_data = response.json()
        try:    
            user_role = self.get_user_role_from_keycloak_by_user_id(user_id)
        except Exception as e:
            logger.error(f"Error getting user role: {e}")
            raise e
            
        user_response = UserResponse(
                       userID=user_data.get("id"),
                       username=user_data.get("username"),
                       email=user_data.get("email"),
                       firstName=user_data.get("firstName"),
                       lastName=user_data.get("lastName"),
                       enabled=user_data.get("enabled"),
                       emailVerified=user_data.get("emailVerified"),
                       role = user_role
                       )
        return user_response
    
    def update_user_in_keycloak(self, data: UserUpdate):
        admin_token = self._get_admin_token()
        
        # Validate userId is a valid UUID to prevent path traversal
        if not re.match(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$', data.userId.lower()):
            logger.error(f"Invalid userId format: {data.userId}")
            return None
        
        user_url = f"{ADMIN_USERS_URL}/{data.userId}"
        
        # Preparar payload de atualização
        payload = {
        
        }
        
        if data.email is not None:
            payload["email"] = data.email
        if data.lastName is not None:
            payload["lastName"] = data.lastName
        if data.firstName is not None:
            payload["firstName"] = data.firstName
        if data.enabled is not None:
            payload["enabled"] = data.enabled
        if data.emailVerified is not None:
            payload["emailVerified"] = data.emailVerified


        response = requests.put(user_url, json=payload, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        if response.status_code != 204:
            logger.error(f"Failed to update user (status {response.status_code}): {response.text}")
            return None
        
        logger.info("User updated successfully in Keycloak")
        
        updated_user_data = self.get_user_from_keycloak(data.userId)
        
        return updated_user_data
    
    
    def delete_user_in_keycloak(self, user_id: str):
        admin_token = self._get_admin_token()
        
        if not re.match(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$', user_id.lower()):
            logger.error(f"Invalid user_id format: {user_id}")
            return False
        
        user_url = f"{ADMIN_USERS_URL}/{user_id}"
        
        response = requests.delete(user_url, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        if response.status_code != 204:
            logger.error(f"Failed to delete user (status {response.status_code}): {response.text}")
            return False
        
        logger.info("User deleted successfully from Keycloak")
        return True

    def get_all_users_from_keycloak(self):
        admin_token = self._get_admin_token()
        
        response = requests.get(ADMIN_USERS_URL, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        if response.status_code != 200:
            logger.error(f"Failed to get users (status {response.status_code}): {response.text}")
            return []
        users_data = response.json()
        users_response = []
        for user_data in users_data:
            
            role = self.get_user_role_from_keycloak_by_user_id(user_data.get("id"))
            user_response = UserResponse(
                userID=user_data.get("id"),
                username=user_data.get("username"),
                email=user_data.get("email"),
                firstName=user_data.get("firstName"),
                lastName=user_data.get("lastName"),
                enabled=user_data.get("enabled"),
                emailVerified=user_data.get("emailVerified"),
                role=role
            )
            users_response.append(user_response)
        return users_response
    
    def get_user_role_from_keycloak_by_user_id(self, user_id: str) -> Optional[RoleEnum]:
        admin_token = self._get_admin_token()

        if not re.match(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$', user_id.lower()):
            logger.error(f"Invalid user_id format: {user_id}")
            return None

        #url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/role-mappings/realm"
        url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/role-mappings/realm/composite"
        response = requests.get(url, headers={
            "Authorization": f"Bearer {admin_token}",
            "Content-Type": CONTENT_TYPE
        })
        
        

        if response.status_code != 200:
            logger.error(f"Failed to get user roles (status {response.status_code}): {response.text}")
            return None

        roles_data = response.json()
        if not roles_data:
            logger.info("No roles found for the user")  
            return None

        # Filtrar roles reais (ignorar default-roles)
        filtered_role_names = [
            role["name"]
            for role in roles_data
            if not role["name"].startswith("default-roles") 
        ]

        if not filtered_role_names:
            return None
        if len(filtered_role_names)>1:
            for role in filtered_role_names:
                if role == RoleEnum.USER:
                    filtered_role_names.remove(role)
        role_name = filtered_role_names[0]

        try:
            return RoleEnum[role_name]
        except KeyError:
            logger.warning(f"Warning: Role '{role_name}' does not exist in RoleEnum")
            return None


    def get_all_users(self):
        admin_token = self._get_admin_token()

        params = {
            "first": 0,
            "max": 1000
        }

        response = requests.get(
            ADMIN_USERS_URL,
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": CONTENT_TYPE
            },
            params=params
        )

        if response.status_code != 200:
            logger.error(f"Failed to get users (status {response.status_code}): {response.text}")
            return []

        users_data = response.json()

        users: List[UserResponse] = []

        for u in users_data:
            user = UserResponse(
                userID=u.get("id"),
                username=u.get("username"),
                email=u.get("email"),
                firstName=u.get("firstName"),
                lastName=u.get("lastName"),
                enabled=u.get("enabled"),
                emailVerified=u.get("emailVerified"),
                attributes=u.get("attributes")
            )
            users.append(user)

        return users
            
        
    
    def get_users_by_role(self, *, session: Session, role: RoleEnum, org_id: int) -> List[UserResponse]:
        users = self.get_all_users_from_keycloak()
        filtered_users = [user for user in users if user.role == role]
        return filtered_users
    
    def send_verification_email(self, user_id: str, email: str) -> bool:
        admin_token = self._get_admin_token()
        
        if not re.match(r'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$', user_id.lower()):
            logger.error(f"Invalid user_id format: {user_id}")
            return False

        # 1. Atualiza o email e marca como não verificado
        url_update = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}"
        update_response = requests.put(
            url_update,
            json={
                "email": email,
                "emailVerified": False
            },
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": CONTENT_TYPE
            }
        )

        if update_response.status_code != 204:
            logger.error(f"Failed to update email for user {user_id}: {update_response.text}")
            return False

        # 2. Envia o email de verificação
        url_verify = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/send-verify-email"
        response = requests.put(
            url_verify,
            params={
                "client_id": KEYCLOAK_FRONTEND_CLIENT_ID,
                "redirect_uri": FRONTEND_URL,
            },
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": CONTENT_TYPE
            }
        )
        if response.status_code == 204:
            logger.info(f"Verification email sent successfully to user {user_id}")
            return True
        else:
            logger.error(f"Failed to send verification email (status {response.status_code}): {response.text}")
            return False
        
    def change_user_password(self, user_id: str) -> bool:
        """
        Sends a password reset email to the user via Keycloak.
        Uses the recommended execute-actions-email endpoint.
        """
        admin_token = self._get_admin_token()
        url = f"{KEYCLOAK_BASE}/admin/realms/{REALM}/users/{user_id}/execute-actions-email"
        
        response = requests.put(
            url,
            json=["UPDATE_PASSWORD"],
            headers={
                "Authorization": f"Bearer {admin_token}",
                "Content-Type": CONTENT_TYPE
            }
        )
        
        if response.status_code == 204:
            logger.info(f"Password reset email sent successfully for user {user_id}")
            return True
        
        logger.error(f"Failed to send password reset email (status {response.status_code}): {response.text}")
        return False