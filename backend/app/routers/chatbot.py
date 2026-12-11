
"""
FoodFit AI - Chatbot API Router

Provides authenticated, educational chatbot
responses using the user's saved assessment.

No OpenAI API credits required.
"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..auth import current_user
from ..database import get_db
from ..models import Scan, User
from ..services.chatbot import chatbot_reply


router = APIRouter(
    prefix="/chatbot",
    tags=["FoodFit AI Assistant"],
)


# =====================================================
# REQUEST AND RESPONSE MODELS
# =====================================================

class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=500,
    )

    scan_id: int = Field(gt=0)


class ChatResponse(BaseModel):
    reply: str


# =====================================================
# CHATBOT ENDPOINT
# =====================================================

@router.post("/ask", response_model=ChatResponse)
def ask_chatbot(
    body: ChatRequest,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
):
    """
    Answer questions about an existing assessment.

    The scan must belong to the authenticated user.
    """

    # Find the user's saved assessment.
    scan = (
        db.query(Scan)
        .filter(
            Scan.id == body.scan_id,
            Scan.user_id == user.id,
        )
        .first()
    )

    if scan is None:
        raise HTTPException(
            status_code=404,
            detail="Assessment not found.",
        )

    # Reconstruct only the assessment fields
    # required by the chatbot.
    assessment = {
        "assessment": scan.assessment,
        "confidence": scan.confidence,
        "triggers": scan.triggers or [],
        "missing_information": (
            scan.missing_information or []
        ),
        "explanation": scan.explanation,
        "product": {
            "barcode": scan.barcode,
            "product_name": scan.product_name,
        },
    }

    return chatbot_reply(
        message=body.message,
        assessment=assessment,
    )
