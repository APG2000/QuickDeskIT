import logging
import time
from logging_config import configure_worker_logging
from rabbitmq.consumer import RabbitMQConsumer

configure_worker_logging()

logger = logging.getLogger(__name__)

_RETRY_DELAYS = [5, 10, 30, 60]


def main() -> None:
    attempt = 0
    while True:
        try:
            consumer = RabbitMQConsumer()
            consumer.start()
        except KeyboardInterrupt:
            break
        except Exception as exc:
            delay = _RETRY_DELAYS[min(attempt, len(_RETRY_DELAYS) - 1)]
            logger.warning("push-worker.disconnected error=%s retry_in=%ss", exc, delay)
            time.sleep(delay)
            attempt += 1
        else:
            attempt = 0


if __name__ == "__main__":
    main()
