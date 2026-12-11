
from datetime import datetime

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)

from .database import Base


# =====================================================
# 1. USER MODEL
# =====================================================

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True)

    # Nullable to support existing user accounts.
    first_name = Column(
        String(100),
        nullable=True
    )

    last_name = Column(
        String(100),
        nullable=True
    )

    email = Column(
        String(255),
        unique=True,
        nullable=False,
        index=True
    )

    password_hash = Column(
        String(255),
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )


# =====================================================
# 2. HEALTH PROFILE MODEL
# =====================================================

class Profile(Base):
    __tablename__ = "profiles"

    id = Column(Integer, primary_key=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        unique=True,
        nullable=False,
        index=True
    )

    conditions = Column(JSON, default=list)
    allergies = Column(JSON, default=list)
    medications = Column(JSON, default=list)
    dietary_preferences = Column(JSON, default=list)
    doctor_restrictions = Column(JSON, default=list)
    custom_limits = Column(JSON, default=list)

    consent_accepted = Column(
        Boolean,
        default=False
    )

    consent_version = Column(
        String(20),
        nullable=True
    )

    consent_at = Column(
        DateTime,
        nullable=True
    )

    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )


# =====================================================
# 3. SCAN HISTORY MODEL
# =====================================================

class Scan(Base):
    __tablename__ = "scans"

    id = Column(Integer, primary_key=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False,
        index=True
    )

    barcode = Column(
        String(64),
        nullable=False
    )

    product_name = Column(String(255))

    assessment = Column(
        String(80),
        nullable=False
    )

    confidence = Column(
        String(30),
        nullable=False
    )

    triggers = Column(JSON, default=list)

    missing_information = Column(
        JSON,
        default=list
    )

    explanation = Column(Text)

    created_at = Column(
        DateTime,
        default=datetime.utcnow
    )


# =====================================================
# 4. EMAIL OTP VERIFICATION MODEL
# =====================================================

class EmailOTP(Base):
    """
    Stores email verification challenges.

    Supports:
    - Registration email verification
    - Passwordless email login
    - Five-minute OTP expiration
    - Limited verification attempts
    - Single-use verification codes

    OTP generation and verification will be
    implemented separately.

    Never store plaintext OTP codes.
    """

    __tablename__ = "email_otps"

    id = Column(
        Integer,
        primary_key=True
    )

    email = Column(
        String(255),
        nullable=False,
        index=True
    )

    # Purpose: register or login.
    purpose = Column(
        String(20),
        nullable=False
    )

    # Store a keyed hash of the OTP.
    code_hash = Column(
        String(128),
        nullable=False
    )

    created_at = Column(
        DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    expires_at = Column(
        DateTime,
        nullable=False
    )

    # Number of unsuccessful verification attempts.
    attempts = Column(
        Integer,
        default=0,
        nullable=False
    )

    # Timestamp when the OTP was used.
    used_at = Column(
        DateTime,
        nullable=True
    )
