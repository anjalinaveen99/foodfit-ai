
"""
FoodFit AI - Main FastAPI Application

Features:
1. Email/password registration and login
2. JWT authentication
3. Registered user health profiles
4. Health-information consent
5. Product barcode lookup
6. Personalized food assessments
7. Temporary guest and family assessments
8. Individual and family alternative products
9. Registered user scan history
10. Rule-based educational chatbot

Guest assessments do not save profiles or
scan history to the application database.

Email OTP integration is deferred.
"""

import logging
from datetime import datetime
from pathlib import Path

from dotenv import load_dotenv


# =====================================================
# 0. LOAD ENVIRONMENT CONFIGURATION
# =====================================================

load_dotenv(
    Path(__file__).resolve().parent.parent / ".env"
)


from fastapi import (
    Depends,
    FastAPI,
    HTTPException,
    Request,
    Response,
)

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .auth import (
    create_token,
    current_user,
    hash_password,
    verify_password,
)

from .database import Base, engine, get_db

from .models import (
    Profile,
    Scan,
    User,
)

from .schemas import (
    AnalyzeIn,
    AssessmentOut,
    LoginIn,
    ProductOut,
    ProfileIn,
    RegisterIn,
    TokenOut,
    GuestAssessmentIn,
    FamilyAssessmentOut,
    GuestAlternativesIn,
    GuestAlternativesOut,
)

from .services.products import fetch_product

from .services.rules import (
    assess,
    assess_family,
)

from .services.alternatives import (
    find_alternatives,
    find_family_alternatives,
)

from .routers.chatbot import router as chatbot_router


logger = logging.getLogger(__name__)


# =====================================================
# 1. DATABASE INITIALIZATION
# =====================================================

# Creates missing tables.
# Existing database records are preserved.
# Existing table changes require migrations.

Base.metadata.create_all(bind=engine)


# =====================================================
# 2. FASTAPI APPLICATION
# =====================================================

app = FastAPI(
    title="FoodFit AI API",
    version="0.4.0",
    description=(
        "Personalized food-label education, "
        "individual and family assessments, "
        "temporary guest profiles, "
        "alternative product comparisons, "
        "and an educational chatbot."
    ),
)


# =====================================================
# 3. CORS CONFIGURATION
# =====================================================

app.add_middleware(
    CORSMiddleware,

    allow_origins=[
        "http://localhost:8081",
        "http://127.0.0.1:8081",
    ],

    allow_credentials=True,

    allow_methods=["*"],

    allow_headers=["*"],
)


# =====================================================
# 4. PRIVACY-AWARE RESPONSE HANDLING
# =====================================================

@app.middleware("http")
async def protect_guest_responses(
    request: Request,
    call_next,
):

    response = await call_next(request)

    if request.url.path.startswith("/guest/"):

        response.headers["Cache-Control"] = (
            "no-store, private"
        )

        response.headers["Pragma"] = "no-cache"

    return response


@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request: Request,
    exc: RequestValidationError,
):

    # Do not echo submitted health information
    # or passwords in validation error responses.

    errors = []

    for error in exc.errors():

        errors.append({
            "loc": list(
                error.get("loc", [])
            ),

            "msg": error.get(
                "msg",
                "Invalid information.",
            ),

            "type": error.get(
                "type",
                "validation_error",
            ),
        })

    return JSONResponse(
        status_code=422,
        content={"detail": errors},
        headers={
            "Cache-Control": "no-store",
        },
    )


# =====================================================
# 5. REGISTER CHATBOT ROUTER
# =====================================================

app.include_router(chatbot_router)


# =====================================================
# 6. HEALTH CHECK
# =====================================================

@app.get("/health")
def health():

    return {
        "status": "ok",

        "service": "FoodFit AI API",

        "version": "0.4.0",

        "features": {
            "guest_assessment": True,
            "family_assessment": True,
            "family_alternatives": True,
            "email_password_login": True,
            "email_otp": False,
        },
    }


# =====================================================
# 7. USER REGISTRATION
# =====================================================

@app.post(
    "/auth/register",
    response_model=TokenOut,
)
def register(
    body: RegisterIn,
    db: Session = Depends(get_db),
):

    email = body.email.strip().lower()

    first_name = body.first_name.strip()

    last_name = body.last_name.strip()

    if not first_name or not last_name:

        raise HTTPException(
            status_code=422,
            detail=(
                "First name and last name "
                "are required."
            ),
        )

    existing_user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if existing_user:

        raise HTTPException(
            status_code=409,
            detail="Email already registered.",
        )

    try:

        password_hash = hash_password(
            body.password
        )

    except ValueError:

        raise HTTPException(
            status_code=422,
            detail=(
                "Invalid password. Please choose "
                "another password."
            ),
        )

    user = User(
        first_name=first_name,
        last_name=last_name,
        email=email,
        password_hash=password_hash,
    )

    try:

        db.add(user)

        db.commit()

        db.refresh(user)

    except IntegrityError:

        db.rollback()

        raise HTTPException(
            status_code=409,
            detail=(
                "Unable to create this account. "
                "The email may already be registered."
            ),
        )

    return {
        "access_token": create_token(user.id),
    }


# =====================================================
# 8. EMAIL/PASSWORD LOGIN
# =====================================================

@app.post(
    "/auth/login",
    response_model=TokenOut,
)
def login(
    body: LoginIn,
    db: Session = Depends(get_db),
):

    user = (
        db.query(User)
        .filter(
            User.email
            == body.email.strip().lower()
        )
        .first()
    )

    if not user or not verify_password(
        body.password,
        user.password_hash,
    ):

        raise HTTPException(
            status_code=401,
            detail="Invalid email or password.",
        )

    return {
        "access_token": create_token(user.id),
    }


# =====================================================
# 9. GET REGISTERED USER HEALTH PROFILE
# =====================================================

@app.get("/profile")
def get_profile(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):

    profile = (
        db.query(Profile)
        .filter(Profile.user_id == user.id)
        .first()
    )

    if profile:

        return profile

    return {
        "user_id": user.id,

        "conditions": [],

        "allergies": [],

        "medications": [],

        "dietary_preferences": [],

        "doctor_restrictions": [],

        "custom_limits": [],

        "consent_accepted": False,
    }


# =====================================================
# 10. SAVE REGISTERED USER HEALTH PROFILE
# =====================================================

@app.put("/profile")
def save_profile(
    body: ProfileIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):

    if not body.consent_accepted:

        raise HTTPException(
            status_code=400,
            detail=(
                "Health-data consent is required "
                "to save a profile."
            ),
        )

    profile = (
        db.query(Profile)
        .filter(Profile.user_id == user.id)
        .first()
    )

    if not profile:

        profile = Profile(
            user_id=user.id
        )

    for field in [

        "conditions",

        "allergies",

        "medications",

        "dietary_preferences",

        "doctor_restrictions",

        "custom_limits",

    ]:

        setattr(
            profile,
            field,
            getattr(body, field),
        )

    profile.consent_accepted = True

    profile.consent_version = (
        body.consent_version
    )

    profile.consent_at = datetime.utcnow()

    db.add(profile)

    db.commit()

    db.refresh(profile)

    return profile


# =====================================================
# 11. REGISTERED USER PROFILE HELPER
# =====================================================

def require_health_profile(
    user: User,
    db: Session,
):

    profile = (
        db.query(Profile)
        .filter(Profile.user_id == user.id)
        .first()
    )

    if not profile or not profile.consent_accepted:

        raise HTTPException(
            status_code=400,
            detail=(
                "Create your health profile "
                "and provide consent first."
            ),
        )

    return profile


# =====================================================
# 12. PUBLIC PRODUCT LOOKUP
# =====================================================

@app.get(
    "/products/{barcode}",
    response_model=ProductOut,
)
async def product(
    barcode: str,
):

    return await fetch_product(barcode)


# =====================================================
# 13. REGISTERED USER ALTERNATIVES
# =====================================================

@app.get(
    "/products/{barcode}/alternatives"
)
async def get_alternatives(
    barcode: str,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):

    profile = require_health_profile(
        user,
        db,
    )

    return await find_alternatives(
        barcode,
        profile,
        limit=3,
    )


# =====================================================
# 14. REGISTERED USER ASSESSMENT
# =====================================================

@app.post(
    "/assess",
    response_model=AssessmentOut,
)
async def analyze(
    body: AnalyzeIn,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):

    profile = require_health_profile(
        user,
        db,
    )

    # Retrieve product information.

    product_data = await fetch_product(
        body.barcode
    )

    # Evaluate the registered user's profile.

    result = assess(
        profile,
        product_data,
    )

    # Registered users retain their scan history.

    scan = Scan(

        user_id=user.id,

        barcode=product_data["barcode"],

        product_name=product_data.get(
            "product_name"
        ),

        assessment=result["assessment"],

        confidence=result["confidence"],

        triggers=result["triggers"],

        missing_information=result[
            "missing_information"
        ],

        explanation=result["explanation"],
    )

    db.add(scan)

    db.commit()

    db.refresh(scan)

    return {
        **result,

        "product": product_data,

        "scan_id": scan.id,
    }


# =====================================================
# 15. TEMPORARY GUEST AND FAMILY ASSESSMENT
# =====================================================

@app.post(
    "/guest/assess",
    response_model=FamilyAssessmentOut,
)
async def guest_assessment(
    body: GuestAssessmentIn,
    response: Response,
):

    """
    Assess one product against every selected
    family member.

    No account or authentication token required.

    Guest profiles and assessment results are
    not written to the application database.
    """

    response.headers["Cache-Control"] = (
        "no-store, private"
    )

    members = body.members

    if not members:

        raise HTTPException(
            status_code=400,
            detail=(
                "Select at least one "
                "family member."
            ),
        )

    if len(members) > 10:

        raise HTTPException(
            status_code=400,
            detail=(
                "Select no more than "
                "10 family members."
            ),
        )

    if any(
        member.consent_accepted is not True
        for member in members
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "Consent is required for "
                "every selected family member."
            ),
        )

    # Retrieve the product only once.

    product_data = await fetch_product(
        body.barcode
    )

    try:

        # Evaluate every selected profile
        # independently using the same engine.

        result = assess_family(
            members,
            product_data,
        )

    except ValueError:

        raise HTTPException(
            status_code=400,
            detail=(
                "Unable to assess the selected "
                "family profiles. Please review "
                "the profile information."
            ),
        )

    return result


# =====================================================
# 16. TEMPORARY GUEST AND FAMILY ALTERNATIVES
# =====================================================

@app.post(
    "/guest/alternatives",
    response_model=GuestAlternativesOut,
)
async def guest_alternatives(
    body: GuestAlternativesIn,
    response: Response,
):

    """
    Find comparable products and assess each
    against all selected family members.

    Products with detected conflicts are excluded
    by the alternatives service.

    Store inventory and prices are not verified.
    """

    response.headers["Cache-Control"] = (
        "no-store, private"
    )

    members = body.members

    if not members:

        raise HTTPException(
            status_code=400,
            detail=(
                "Select at least one "
                "family member."
            ),
        )

    if len(members) > 10:

        raise HTTPException(
            status_code=400,
            detail=(
                "Select no more than "
                "10 family members."
            ),
        )

    if any(
        member.consent_accepted is not True
        for member in members
    ):

        raise HTTPException(
            status_code=400,
            detail=(
                "Consent is required for "
                "every selected family member."
            ),
        )

    try:

        result = await find_family_alternatives(

            barcode=body.barcode,

            members=members,

            limit=3,
        )

    except ValueError:

        raise HTTPException(
            status_code=400,
            detail=(
                "Unable to compare alternatives "
                "for the selected profiles."
            ),
        )

    return result


# =====================================================
# 17. REGISTERED USER SCAN HISTORY
# =====================================================

@app.get("/history")
def history(
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):

    rows = (
        db.query(Scan)

        .filter(
            Scan.user_id == user.id
        )

        .order_by(
            Scan.created_at.desc()
        )

        .limit(100)

        .all()
    )

    return [

        {
            "id": row.id,

            "barcode": row.barcode,

            "product_name": row.product_name,

            "assessment": row.assessment,

            "confidence": row.confidence,

            "triggers": row.triggers,

            "created_at": row.created_at,
        }

        for row in rows
    ]
