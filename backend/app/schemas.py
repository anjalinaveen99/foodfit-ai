
"""
FoodFit AI - API Request and Response Schemas

Supports:
- Email/password authentication
- Registered user health profiles
- Temporary guest and family profiles
- Custom health conditions and food allergies
- Individual requirement comparisons
- Personalized food recommendations
- Product ingredients and nutrition
- Allergen and cross-contact information
- Personal nutrient limits
- Family alternative product comparisons
"""

from typing import Any, Annotated, Literal

from pydantic import (
    BaseModel,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)


# =====================================================
# 1. SHARED VALIDATION TYPES
# =====================================================

HealthEntry = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        min_length=1,
        max_length=120,
    ),
]

Barcode = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        pattern=r"^[0-9]{8,14}$",
    ),
]


# =====================================================
# 2. AUTHENTICATION SCHEMAS
# =====================================================

class RegisterIn(BaseModel):

    first_name: str = Field(
        min_length=1,
        max_length=100,
    )

    last_name: str = Field(
        min_length=1,
        max_length=100,
    )

    email: EmailStr

    password: str = Field(
        min_length=8,
        max_length=1024,
    )


class LoginIn(BaseModel):

    email: EmailStr

    password: str


class TokenOut(BaseModel):

    access_token: str

    token_type: str = "bearer"


# =====================================================
# 3. LEGACY OTP SCHEMAS
# =====================================================

# Retained for compatibility only.
# These schemas do not activate OTP authentication.


class OTPRequestIn(BaseModel):

    email: EmailStr

    purpose: Literal["register", "login"]


class OTPVerifyIn(BaseModel):

    email: EmailStr

    purpose: Literal["register", "login"]

    code: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^[0-9]{6}$",
    )


class OTPRegisterIn(RegisterIn):

    code: str = Field(
        min_length=6,
        max_length=6,
        pattern=r"^[0-9]{6}$",
    )


# =====================================================
# 4. REGISTERED USER HEALTH PROFILE
# =====================================================

class ProfileIn(BaseModel):

    conditions: list[str] = Field(
        default_factory=list
    )

    allergies: list[str] = Field(
        default_factory=list
    )

    medications: list[str] = Field(
        default_factory=list
    )

    dietary_preferences: list[str] = Field(
        default_factory=list
    )

    doctor_restrictions: list[str] = Field(
        default_factory=list
    )

    custom_limits: list[dict[str, Any]] = Field(
        default_factory=list
    )

    consent_accepted: bool

    consent_version: str = "1.0"


# =====================================================
# 5. TEMPORARY FAMILY MEMBER PROFILE
# =====================================================

class FamilyMemberIn(BaseModel):

    id: str = Field(
        min_length=1,
        max_length=100,
    )

    name: str = Field(
        min_length=1,
        max_length=60,
    )

    relationship: str = Field(
        default="Self",
        max_length=50,
    )

    # Common and custom health conditions.

    conditions: list[HealthEntry] = Field(
        default_factory=list,
        max_length=30,
    )

    # Common and custom food allergies.

    allergies: list[HealthEntry] = Field(
        default_factory=list,
        max_length=30,
    )

    # Optional medications.

    medications: list[HealthEntry] = Field(
        default_factory=list,
        max_length=30,
    )

    # Common and custom dietary preferences.

    dietary_preferences: list[HealthEntry] = Field(
        default_factory=list,
        max_length=30,
    )

    # Doctor-recommended food restrictions.

    doctor_restrictions: list[HealthEntry] = Field(
        default_factory=list,
        max_length=30,
    )

    # Personal ingredient or nutrient limits.
    #
    # Example:
    # {
    #     "nutrient": "sugar",
    #     "max": 8,
    #     "unit": "g",
    #     "basis": "serving"
    # }

    custom_limits: list[dict[str, Any]] = Field(
        default_factory=list,
        max_length=30,
    )

    # Consent is required for every profile.

    consent_accepted: Literal[True]

    consent_version: str = "1.0"


    @field_validator(
        "id",
        "name",
        "relationship",
    )
    @classmethod
    def validate_required_text(cls, value: str):

        value = value.strip()

        if not value:

            raise ValueError(
                "This field cannot be empty."
            )

        return value


    @field_validator(
        "conditions",
        "allergies",
        "medications",
        "dietary_preferences",
        "doctor_restrictions",
    )
    @classmethod
    def remove_duplicate_entries(
        cls,
        values: list[str],
    ):

        unique = []

        seen = set()

        for value in values:

            cleaned = value.strip()

            normalized = cleaned.casefold()

            if normalized not in seen:

                seen.add(normalized)

                unique.append(cleaned)

        return unique


# =====================================================
# 6. GUEST AND FAMILY ASSESSMENT REQUEST
# =====================================================

class GuestAssessmentIn(BaseModel):

    barcode: Barcode

    # Only selected family members are submitted.

    members: list[FamilyMemberIn] = Field(
        min_length=1,
        max_length=10,
    )


    @model_validator(mode="after")
    def validate_unique_members(self):

        member_ids = [
            member.id
            for member in self.members
        ]

        if len(member_ids) != len(set(member_ids)):

            raise ValueError(
                "Duplicate family profiles are not allowed."
            )

        return self


# =====================================================
# 7. PRODUCT INFORMATION
# =====================================================

class ProductOut(BaseModel):

    # PRODUCT IDENTITY

    barcode: str

    product_name: str | None = None

    brands: str | None = None

    image_url: str | None = None

    quantity: str | None = None


    # INGREDIENTS

    ingredients_text: str | None = None


    # DECLARED ALLERGENS

    allergens: list[str] = Field(
        default_factory=list
    )

    allergens_text: str | None = None

    allergen_information_available: bool = False


    # CROSS-CONTACT INFORMATION

    traces: list[str] = Field(
        default_factory=list
    )

    traces_text: str | None = None

    cross_contact_information_available: bool = False


    # NUTRITION INFORMATION

    nutriments: dict[str, Any] = Field(
        default_factory=dict
    )

    serving_size: str | None = None

    serving_quantity: float | str | None = None

    nutrition_data_per: str | None = None


    # PRODUCT CLASSIFICATIONS

    categories_tags: list[str] = Field(
        default_factory=list
    )

    labels_tags: list[str] = Field(
        default_factory=list
    )

    ingredients_analysis_tags: list[str] = Field(
        default_factory=list
    )

    countries_tags: list[str] = Field(
        default_factory=list
    )


    # PRODUCT DATA SOURCE

    source: str = "Open Food Facts"

    source_url: str | None = None

    last_modified_t: int | None = None


    # MISSING INFORMATION

    missing_information: list[str] = Field(
        default_factory=list
    )

    disclaimer: str = (
        "Product information may be incomplete "
        "or outdated. Always check the actual "
        "package label."
    )


# =====================================================
# 8. ASSESSMENT COVERAGE
# =====================================================

class AssessmentCoverageOut(BaseModel):

    total_requirements: int = Field(
        default=0,
        ge=0,
    )

    requirements_with_reviewed_rules: int = Field(
        default=0,
        ge=0,
    )

    unsupported_requirements: int = Field(
        default=0,
        ge=0,
    )

    detected_conflicts: int = Field(
        default=0,
        ge=0,
    )


# =====================================================
# 9. UNSUPPORTED HEALTH REQUIREMENTS
# =====================================================

class UnsupportedRequirementOut(BaseModel):

    type: str

    value: Any

    reason: str


# =====================================================
# 10. INDIVIDUAL REQUIREMENT COMPARISON
# =====================================================

class RequirementResultOut(BaseModel):

    """
    Result of comparing one saved profile
    requirement against a product.

    Examples:
    - Peanut allergy
    - Milk allergy
    - Vegetarian preference
    - Celiac disease
    - Personal sugar limit
    - Doctor-recommended restriction
    """

    # Requirement category.

    type: str

    # User's saved requirement.

    value: Any

    # Result of the individual comparison.

    status: Literal[
        "match",
        "conflict",
        "possible_conflict",
        "no_match_unconfirmed",
        "limit_exceeded",
        "missing",
        "unsupported",
    ]

    # Simple explanation of the result.

    reason: str

    # Recommended next action.

    recommendation: str

    # Actual ingredient keywords detected.

    matched_terms: list[str] = Field(
        default_factory=list
    )

    # Type of evidence that produced the result.

    match_type: str | None = None

    # Supporting rule information.

    rule_id: str | None = None

    rule_status: str = "preliminary"

    # Optional supporting medical references.

    source_title: str | None = None

    source_url: str | None = None


# =====================================================
# 11. COMMON ASSESSMENT RESULT
# =====================================================

class AssessmentDetailsOut(BaseModel):

    # Existing backend assessment category.

    assessment: str

    # Friendly recommendation heading.

    display_title: str = ""

    # Confidence in available information.

    confidence: str

    # Detected ingredient or allergen conflicts.

    triggers: list[dict[str, Any]] = Field(
        default_factory=list
    )

    # Missing product information.

    missing_information: list[str] = Field(
        default_factory=list
    )

    # Medical rules that produced a match.

    rules_applied: list[str] = Field(
        default_factory=list
    )

    # Reviewed rules evaluated.

    rules_evaluated: list[str] = Field(
        default_factory=list
    )

    # Requirements that are not supported.

    unsupported_requirements: list[
        UnsupportedRequirementOut
    ] = Field(default_factory=list)

    # NEW:
    # Individual results for every saved
    # health or dietary requirement.

    requirement_results: list[
        RequirementResultOut
    ] = Field(default_factory=list)

    # Simple personalized explanation.

    explanation: str

    # Clear next action for the shopper.

    recommendation: str = (
        "Check the actual package label "
        "before making a food decision."
    )

    # Assessment coverage.
    # This is not a medical safety score.

    assessment_coverage: AssessmentCoverageOut = Field(
        default_factory=AssessmentCoverageOut
    )

    # Educational disclaimer.

    disclaimer: str = (
        "FoodFit AI provides educational guidance, "
        "not medical advice. Always check the "
        "actual package label. No assessment "
        "guarantees medical safety."
    )


# =====================================================
# 12. REGISTERED USER ASSESSMENT
# =====================================================

class AnalyzeIn(BaseModel):

    barcode: Barcode


class AssessmentOut(AssessmentDetailsOut):

    product: ProductOut

    scan_id: int


# =====================================================
# 13. INDIVIDUAL FAMILY MEMBER RESULT
# =====================================================

class FamilyMemberAssessmentOut(
    AssessmentDetailsOut
):

    member_id: str

    member_name: str

    relationship: str


# =====================================================
# 14. COMPLETE FAMILY ASSESSMENT RESULT
# =====================================================

class FamilyAssessmentOut(BaseModel):

    product: ProductOut

    # Overall assessment for selected members.

    overall_assessment: str

    # Friendly family recommendation.

    display_title: str

    # Personalized results for each member.

    family_results: list[
        FamilyMemberAssessmentOut
    ]

    # Number of selected profiles.

    selected_count: int = Field(
        ge=1
    )

    # Number of members with detected conflicts.

    concern_count: int = Field(
        ge=0
    )

    # Number of members with incomplete checks.

    incomplete_count: int = Field(
        ge=0
    )

    # Overall explanation.

    explanation: str

    # Recommended next action.

    recommendation: str

    disclaimer: str = (
        "FoodFit AI provides educational guidance, "
        "not medical advice. Always check the "
        "actual package label. No assessment "
        "guarantees medical safety."
    )


# =====================================================
# 15. FAMILY ALTERNATIVE PRODUCT REQUEST
# =====================================================

class GuestAlternativesIn(
    GuestAssessmentIn
):

    pass


# =====================================================
# 16. FAMILY ALTERNATIVE PRODUCT RESPONSE
# =====================================================

class FamilyAlternativeOut(
    FamilyAssessmentOut
):

    # Why this product was selected for comparison.

    comparison_reason: str = ""

    # Store inventory is not verified.

    availability_verified: bool = False


class GuestAlternativesOut(BaseModel):

    original_barcode: str

    alternatives: list[
        FamilyAlternativeOut
    ] = Field(default_factory=list)

    message: str = ""

    disclaimer: str = (
        "Alternative products are comparison "
        "candidates, not guaranteed suitable foods. "
        "Store availability and prices are not "
        "verified. Always check the actual label."
    )
