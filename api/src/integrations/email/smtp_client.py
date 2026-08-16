class SMTPClient:
    """
    Sends emails using SMTP.
    Only transport logic lives here.
    """

    def __init__(self, host: str, port: int, username: str, password: str):
        self.host = host
        self.port = port
        self.username = username
        self.password = password

    def send_email(self, to: str, subject: str, body: str):
        """
        Sends an email.
        Implementation coming soon.
        """
        raise NotImplementedError("SMTP sending not implemented yet.")
