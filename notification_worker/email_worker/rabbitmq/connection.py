import pika
from pika.adapters.blocking_connection import BlockingChannel
from settings import settings


class RabbitMQConnection:

    def __init__(self):
        self.connection = None
        self.channel = None

    def connect(self) -> BlockingChannel:
        if self.channel and self.channel.is_open:
            return self.channel

        credentials = pika.PlainCredentials(settings.RABBITMQ_USER, settings.RABBITMQ_PASSWORD)

        params = pika.ConnectionParameters(
            host=settings.RABBITMQ_HOST,
            port=settings.RABBITMQ_PORT,
            virtual_host=settings.RABBITMQ_VHOST,
            credentials=credentials,
            heartbeat=600,
            blocked_connection_timeout=300,
        )

        self.connection = pika.BlockingConnection(params)
        self.channel = self.connection.channel()
        return self.channel

    def close(self) -> None:
        try:
            if self.channel and self.channel.is_open:
                self.channel.close()
        except Exception:
            pass
        try:
            if self.connection and self.connection.is_open:
                self.connection.close()
        except Exception:
            pass
