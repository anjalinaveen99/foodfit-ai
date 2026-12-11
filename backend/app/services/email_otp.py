
"""
FoodFit AI - Brevo Email Service

Sends verification codes through Brevo.
OTP generation, storage, expiration, and
verification will be handled separately.
"""

import logging
import os
from html import escape

import httpx

logger = logging.getLogger(__name__)

BREVO_URL = "https://api.brevo.com/v3/smtp/email"


async def send_otp_email(email: str, code: str) -> bool:
    """
    Send a six-digit verification code.

    Returns True when Brevo accepts the request.
    This does not guarantee inbox delivery.
    """

    api_key = os.getenv("BREVO_API_KEY")
    sender_email = os.getenv("BREVO_SENDER_EMAIL")
    sender_name = os.getenv(
        "BREVO_SENDER_NAME", "FoodFit AI"
    )

    if not api_key or not sender_email:
        logger.error("Brevo configuration is missing.")
        return False

    # Never log the OTP or API key.
    safe_code = escape(code)

    payload = {
        "sender": {
            "name": sender_name,
            "email": sender_email,
        },
        "to": [{"email": email}],
        "subject": "Your FoodFit AI verification code",
        "htmlContent": (
            "<h2>FoodFit AI</h2>"
            "<p>Your verification code is:</p>"
            f"<h1>{safe_code}</h1>"
            "<p>This code expires in 5 minutes.</p>"
            "<p>If you did not request this code, "
            "you can ignore this email.</p>"
        ),
        "textContent": (
            "Your FoodFit AI verification code is: "
            f"{code}\n"
            "This code expires in 5 minutes.\n"
            "If you did not request it, ignore this email."
        ),
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                BREVO_URL,
                headers={
                    "api-key": api_key,
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                },
                json=payload,
            )

        if response.status_code == 201:
            return True

        logger.error(
            "Brevo email request failed. HTTP status: %s",
            response.status_code,
        )
        return False

    except httpx.RequestError:
        logger.exception("Unable to contact Brevo.")
        return False
