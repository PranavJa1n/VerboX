"""Transactional email through Resend. Password reset is the only email VerboX sends."""

import base64
import html
import logging
import os
import re
from pathlib import Path

import httpx

# Uvicorn already prints this logger, so outcomes reach the API console.
log = logging.getLogger("uvicorn.error")
RESEND_URL = "https://api.resend.com/emails"
EMAIL_DIR = Path(__file__).parent / "email"


def app_url() -> str:
    return os.getenv("APP_URL", "http://localhost:3000").strip().rstrip("/")


def reset_link(token: str) -> str:
    # The token travels in the URL fragment, so browsers never send it to a server,
    # into access logs or in a Referer header. The reset page reads it locally.
    return f"{app_url()}/reset-password#token={token}"


def render_reset_html(username: str, link: str) -> str:
    # Wording and design live in email/reset_password.html. Values are escaped before they go in.
    page = (EMAIL_DIR / "reset_password.html").read_text(encoding="utf-8")
    page = re.sub(r"<!--.*?-->\s*", "", page, flags=re.S)
    values = {"username": html.escape(username), "link": html.escape(link, quote=True)}
    return re.sub(r"\{\{(username|link)\}\}", lambda match: values[match[1]], page)


def logo_attachment() -> dict:
    # Sent inside the email, so it needs no public URL and also works from localhost.
    data = (EMAIL_DIR / "logo.png").read_bytes()
    return {
        "filename": "verbox-logo.png",
        "content": base64.b64encode(data).decode(),
        "content_id": "verbox-logo",
    }


async def send_reset_email(to: str, username: str, link: str) -> None:
    """Never raises: the caller has already answered the request with a generic message."""
    key = os.getenv("RESEND_API_KEY", "").strip()
    if not key:
        if os.getenv("VERBOX_DEV_PRINT_RESET_LINKS", "").strip().lower() == "true":
            # Local development only. Never enable this on a shared or hosted server.
            print(f"[dev] Password reset link for {username}: {link}", flush=True)
        else:
            log.warning("RESEND_API_KEY is not set. Password reset email was not sent.")
        return

    message = {
        "from": os.getenv("EMAIL_FROM", "VerboX <onboarding@resend.dev>"),
        "to": [to],
        "subject": "Reset your VerboX password",
        "text": (
            f"Hi {username},\n\n"
            "We received a request to reset the password for your VerboX account.\n"
            f"Open this link to choose a new one:\n\n{link}\n\n"
            "This link expires in 30 minutes and works once.\n"
            "Didn't ask for this? Ignore this email and your password stays the same. "
            "Never forward it, because anyone with the link can change your password.\n"
        ),
        "html": render_reset_html(username, link),
        "attachments": [logo_attachment()],
    }
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                RESEND_URL, json=message, headers={"Authorization": f"Bearer {key}"}
            )
        if response.status_code >= 300:
            log.error("Resend rejected a password reset email (HTTP %s)", response.status_code)
        else:
            log.info("Password reset email accepted by Resend")
    except httpx.HTTPError:
        log.error("Could not reach Resend to send a password reset email")
