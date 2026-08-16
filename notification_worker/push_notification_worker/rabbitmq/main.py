import logging
import time

from logging_config import configure_worker_logging
from rabbitmq.consumer import RabbitMQConsumer

configure_worker_logging()

logger = logging.getLogger(__name__)

_RECONNECT_DELAYS: list[int] = [5, 10, 30, 60]


def main() -> None:
    attempt = 0
    while True:
        try:
            logger.info("push-worker.starting attempt=%d", attempt + 1)
            consumer = RabbitMQConsumer()
            consumer.start()
            logger.info("push-worker.stopped_gracefully")
            attempt = 0

        except KeyboardInterrupt:
            logger.info("push-worker.shutdown_requested")
            break

        except Exception as exc:
            delay = _RECONNECT_DELAYS[min(attempt, len(_RECONNECT_DELAYS) - 1)]
            logger.error(
                "push-worker.disconnected attempt=%d retry_in=%ds error=%s",
                attempt + 1,
                delay,
                exc,
                exc_info=True,
            )
            time.sleep(delay)
            attempt += 1


if __name__ == "__main__":
    main()