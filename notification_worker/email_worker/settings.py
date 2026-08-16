import os


class Settings:
    RABBITMQ_USER = os.getenv("RABBITMQ_USER")
    RABBITMQ_PASSWORD = os.getenv("RABBITMQ_PASSWORD")
    RABBITMQ_HOST = os.getenv("RABBITMQ_HOST")
    RABBITMQ_PORT = int(os.getenv("RABBITMQ_PORT"))
    RABBITMQ_VHOST = os.getenv("RABBITMQ_VHOST")
    RABBITMQ_EXCHANGE = os.getenv("RABBITMQ_EXCHANGE")
    RABBITMQ_EMAIL_QUEUE = os.getenv("RABBITMQ_EMAIL_QUEUE")

    PREFETCH_COUNT = int(os.getenv("PREFETCH_COUNT", "10"))

    TEMPLATES_DIR = os.getenv("TEMPLATES_DIR", "/app/templates")
    

    SMTP_HOST = os.getenv("SMTP_HOST")
    SMTP_PORT = os.getenv("SMTP_PORT")
    SMTP_USERNAME = os.getenv("SMTP_USERNAME")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD")
    SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
    EMAIL_FROM = os.getenv("EMAIL_FROM")
    
    QUICKDESK_DOMAIN_URL = os.getenv("QUICKDESK_DOMAIN_URL")


settings = Settings()
