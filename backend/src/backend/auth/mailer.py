"""Transactional email through Resend: sign-up codes and password resets."""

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


def render(template: str, **values: str) -> str:
    # Wording and design live in email/<template>. Values are escaped before they go in.
    page = (EMAIL_DIR / template).read_text(encoding="utf-8")
    page = re.sub(r"<!--.*?-->\s*", "", page, flags=re.S)
    return re.sub(r"\{\{(\w+)\}\}", lambda match: html.escape(values[match[1]], quote=True), page)


def render_reset_html(username: str, link: str) -> str:
    return render("reset_password.html", username=username, link=link)


def logo_attachment() -> dict:
    # Sent inside the email, so it needs no public URL and also works from localhost.
    data = (EMAIL_DIR / "logo.png").read_bytes()
    return {
        "filename": "verbox-logo.png",
        "content": base64.b64encode(data).decode(),
        "content_id": "verbox-logo",
    }


async def deliver(kind: str, to: str, subject: str, text: str, page: str, dev: str) -> bool:
    """Send one email. Returns whether Resend accepted it, and never raises."""
    key = os.getenv("RESEND_API_KEY", "").strip()
    if not key:
        if os.getenv("VERBOX_DEV_PRINT_RESET_LINKS", "").strip().lower() == "true":
            # Local development only. Never enable this on a shared or hosted server.
            print(f"[dev] {dev}", flush=True)
            return True
        log.warning("RESEND_API_KEY is not set. %s email was not sent.", kind)
        return False
    message = {
        "from": os.getenv("EMAIL_FROM", "VerboX <onboarding@resend.dev>"),
        "to": [to],
        "subject": subject,
        "text": text,
        "html": page,
        "attachments": [logo_attachment()],
    }
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                RESEND_URL, json=message, headers={"Authorization": f"Bearer {key}"}
            )
    except httpx.HTTPError:
        log.error("Could not reach Resend to send a %s email", kind)
        return False
    if response.status_code >= 300:
        log.error("Resend rejected a %s email (HTTP %s)", kind, response.status_code)
        return False
    log.info("%s email accepted by Resend", kind)
    return True


async def send_reset_email(to: str, username: str, link: str) -> None:
    text = (
        f"Hi {username},\n\n"
        "We received a request to reset the password for your VerboX account.\n"
        f"Open this link to choose a new one:\n\n{link}\n\n"
        "This link expires in 30 minutes and works once.\n"
        "Didn't ask for this? Ignore this email and your password stays the same. "
        "Never forward it, because anyone with the link can change your password.\n"
    )
    await deliver(
        "Password reset",
        to,
        "Reset your VerboX password",
        text,
        render_reset_html(username, link),
        f"Password reset link for {username}: {link}",
    )


async def send_signup_code(to: str, username: str, code: str) -> bool:
    text = (
        f"Hi {username},\n\n"
        f"Your VerboX verification code is {code}\n\n"
        "Enter it on the sign-up page to create your account. It expires in 15 minutes.\n"
        "Never share this code. Didn't sign up? Ignore this email and no account is created.\n"
    )
    return await deliver(
        "Verification code",
        to,
        f"{code} is your VerboX verification code",
        text,
        render("verify_email.html", username=username, code=code),
        f"Verification code for {username}: {code}",
    )
