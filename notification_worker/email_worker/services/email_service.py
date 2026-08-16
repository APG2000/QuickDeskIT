import logging
import smtplib
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import List

from settings import settings

logger = logging.getLogger(__name__)


class EmailService:

    def send(self, *, to: List[str], subject: str, html: str) -> bool:
        if not settings.SMTP_HOST:
            logger.warning("email.smtp_not_configured")
            return False

        msg = MIMEMultipart("alternative")
        msg["Subject"] = subject
        msg["From"] = settings.EMAIL_FROM
        msg["To"] = ", ".join(to)

        msg.attach(MIMEText(html, "html", "utf-8"))

        try:
            if settings.SMTP_PORT == 465:
                with smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30) as server:
                    if settings.SMTP_USERNAME:
                        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                    server.sendmail(settings.EMAIL_FROM, to, msg.as_string())
            else:
                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=30) as server:
                    if settings.SMTP_USE_TLS:
                        server.starttls()
                    if settings.SMTP_USERNAME:
                        server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
                    server.sendmail(settings.EMAIL_FROM, to, msg.as_string())

            logger.info("email.sent to=%s subject=%s", to, subject)
            return True

        except Exception as exc:
            logger.exception("email.send_failed to=%s subject=%s", to, subject)
            return False