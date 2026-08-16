from pydantic import PostgresDsn, computed_field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

  model_config = SettingsConfigDict( {
    "env_file": ".env",
    "env_ignore_empty": True,
    "extra": "ignore",
  })

  POSTGRES_SERVER: str
  POSTGRES_PORT: int 
  POSTGRES_USER: str
  POSTGRES_PASSWORD: str = ""
  POSTGRES_DB: str = ""
  
  
  # MongoDB
  MONGO_URL: str
  MONGO_INITDB_DATABASE: str = "quickdesk"

  @computed_field
  @property
  def PGSQL_DATABASE_URI(self) -> PostgresDsn:
      return PostgresDsn.build(
          scheme="postgresql+psycopg",
          username=self.POSTGRES_USER,
          password=self.POSTGRES_PASSWORD,
          host=self.POSTGRES_SERVER,
          port=self.POSTGRES_PORT,
          path=self.POSTGRES_DB,
        )
  
  # MinIO and file upload settings
  MAX_FILE_SIZE_MB: int = 10
  @property
  def MAX_FILE_SIZE_BYTES(self) -> int:
      return self.MAX_FILE_SIZE_MB * 1024 * 1024
    
  RABBITMQ_HOST: str
  RABBITMQ_PORT: int
  RABBITMQ_USER: str
  RABBITMQ_PASSWORD: str
  RABBITMQ_VHOST: str 
  RABBITMQ_EXCHANGE: str 
  RABBITMQ_EMAIL_QUEUE: str
  RABBITMQ_NOTIFICATION_QUEUE: str = "quickdesk.push_notifications"
  RABBITMQ_ROUTING_KEY: str
  
  #Keycloak
  KC_REALM: str                        
  KC_FRONTEND_CLIENT_ID: str           
  KC_BASE_URL: str                     
  KC_BASE_URL_INTERNAL: str            
  KC_BACKEND_CLIENT_ID: str            
  KC_BACKEND_CLIENT_SECRET: str  

 

  @property
  def RABBITMQ_URL(self) -> str:
      return (
          f"amqp://{self.RABBITMQ_USER}:{self.RABBITMQ_PASSWORD}"
          f"@{self.RABBITMQ_HOST}:{self.RABBITMQ_PORT}"
          f"{self.RABBITMQ_VHOST}"
      )
  
settings = Settings() 



     


