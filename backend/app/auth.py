
"""
FoodFit AI - Authentication Service

Responsibilities:
1. Hash passwords securely.
2. Verify existing and new passwords.
3. Generate JWT access tokens.
4. Validate authentication tokens.
5. Retrieve the authenticated user.

Password hashing:
- New accounts use PBKDF2-SHA256.
- Existing bcrypt hashes remain supported for login.
"""

import os
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .database import get_db
from .models import User


# =====================================================
# 1. AUTHENTICATION CONFIGURATION
# =====================================================

SECRET = os.getenv(
    "JWT_SECRET",
    "dev-only-change-me",
)

ALGORITHM = "HS256"

ACCESS_TOKEN_MINUTES = int(
    os.getenv("ACCESS_TOKEN_MINUTES", "1440")
)

# PBKDF2-SHA256 is used for new passwords.
# bcrypt remains available to verify older accounts.
pwd = CryptContext(
    schemes=["pbkdf2_sha256", "bcrypt"],
    deprecated=["bcrypt"],
    pbkdf2_sha256__rounds=600000,
)

bearer = HTTPBearer(auto_error=False)


# =====================================================
# 2. PASSWORD HASHING
# =====================================================

def hash_password(value: str) -> str:
    """
    Hash a new password using PBKDF2-SHA256.
    """

    if not isinstance(value, str):
        raise ValueError("Invalid password.")

    if len(value) < 8:
        raise ValueError(
            "Password must be at least 8 characters."
        )

    if len(value.encode("utf-8")) > 1024:
        raise ValueError(
            "Password is too long."
        )

    return pwd.hash(value)


def verify_password(value: str, hashed: str) -> bool:
    """
    Verify passwords using their stored hash format.

    Supports:
    - PBKDF2-SHA256 for new accounts.
    - bcrypt for previously registered accounts.
    """

    if not isinstance(value, str):
        return False

    if not isinstance(hashed, str):
        return False

    try:
        return pwd.verify(value, hashed)
    except (ValueError, TypeError):
        return False


# =====================================================
# 3. CREATE ACCESS TOKEN
# =====================================================

def create_token(user_id: int) -> str:
    """
    Generate a signed JWT for the authenticated user.
    """

    now = datetime.now(timezone.utc)

    expires_at = now + timedelta(
        minutes=ACCESS_TOKEN_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "iat": now,
        "exp": expires_at,
    }

    return jwt.encode(
        payload,
        SECRET,
        algorithm=ALGORITHM,
    )


# =====================================================
# 4. AUTHENTICATION ERRORS
# =====================================================

def authentication_error(detail: str) -> HTTPException:
    """
    Create a standard HTTP 401 response.
    """

    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={
            "WWW-Authenticate": "Bearer"
        },
    )


# =====================================================
# 5. GET CURRENT AUTHENTICATED USER
# =====================================================

def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(
        bearer
    ),
    db: Session = Depends(get_db),
):
    """
    Validate the JWT and retrieve the logged-in user.
    """

    if (
        creds is None
        or creds.scheme.lower() != "bearer"
        or not creds.credentials
    ):
        raise authentication_error(
            "Authentication required. Please log in."
        )

    try:
        payload = jwt.decode(
            creds.credentials,
            SECRET,
            algorithms=[ALGORITHM],
        )

        subject = payload.get("sub")

        if subject is None:
            raise authentication_error(
                "Invalid authentication token. "
                "Please log in again."
            )

        user_id = int(subject)

        if user_id <= 0:
            raise ValueError("Invalid user ID")

    except JWTError:
        raise authentication_error(
            "Invalid or expired authentication token. "
            "Please log in again."
        )

    except (TypeError, ValueError):
        raise authentication_error(
            "Invalid authentication token. "
            "Please log in again."
        )

    user = db.get(User, user_id)

    if user is None:
        raise authentication_error(
            "User account not found. Please log in again."
        )

    return user
