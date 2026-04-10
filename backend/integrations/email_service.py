from __future__ import annotations

import os
from email.message import EmailMessage
import json
from pathlib import Path
from datetime import datetime, timezone

import aiosmtplib


class EmailService:
    async def send_html(self, to_email: str, subject: str, html: str) -> None:
        sender = os.getenv("SMTP_USER") or "screening.bot@talentflow-mail.com"
        if not os.getenv("SMTP_HOST"):
            outbox = Path("data/outbox")
            outbox.mkdir(parents=True, exist_ok=True)
            stamp = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S%f")
            filename = f"{stamp}_{subject.replace(' ', '_').replace('/', '_')}"
            html_path = outbox / f"{filename}.html"
            html_path.write_text(html, encoding="utf-8")
            metadata = {
                "from": sender,
                "to": to_email,
                "subject": subject,
                "html_path": str(html_path),
                "sent_at": datetime.now(timezone.utc).isoformat(),
            }
            (outbox / f"{filename}.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
            return
        message = EmailMessage()
        message["From"] = sender
        message["To"] = to_email
        message["Subject"] = subject
        message.add_alternative(html, subtype="html")
        await aiosmtplib.send(
            message,
            hostname=os.getenv("SMTP_HOST"),
            port=int(os.getenv("SMTP_PORT", "587")),
            username=os.getenv("SMTP_USER"),
            password=os.getenv("SMTP_PASSWORD"),
            start_tls=True,
        )
