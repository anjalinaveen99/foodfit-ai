
"""
FoodFit AI - Product Data Service

Supports:
- Barcode-based product lookup
- Product images and brands
- Improved ingredient retrieval
- Ingredient completeness warnings
- Allergens and cross-contact information
- Nutrition and serving size
- Dietary labels
- Alternative product discovery
- Product source transparency

Product information comes from Open Food Facts.
Medical assessments remain in the rules engine.
"""

import logging
import re

import httpx
from fastapi import HTTPException


# =====================================================
# 1. CONFIGURATION
# =====================================================

BASE_URL = "https://world.openfoodfacts.org/api/v2/product"

USER_AGENT = (
    "FoodFitAI/0.2 "
    "(SFBU capstone; educational prototype)"
)

REQUEST_TIMEOUT = 15.0

PRODUCT_FIELDS = [
    "code",
    "product_name",
    "brands",
    "image_front_url",
    "image_url",
    "selected_images",
    "ingredients_text",
    "ingredients_text_en",
    "lang",
    "lc",
    "ingredients_n",
    "allergens",
    "allergens_tags",
    "traces",
    "traces_tags",
    "nutriments",
    "serving_size",
    "serving_quantity",
    "nutrition_data_per",
    "categories_tags",
    "labels_tags",
    "ingredients_analysis_tags",
    "quantity",
    "countries_tags",
    "last_modified_t",
]

logger = logging.getLogger(__name__)


# =====================================================
# 2. BARCODE VALIDATION
# =====================================================

def validate_barcode(barcode: str) -> str:

    barcode = str(barcode).strip()

    if not re.fullmatch(r"[0-9]{8,14}", barcode):

        raise HTTPException(
            status_code=400,
            detail="Barcode must contain 8-14 digits.",
        )

    return barcode


# =====================================================
# 3. NORMALIZE PRODUCT TAGS
# =====================================================

def normalize_allergens(allergen_tags: list) -> list[str]:

    normalized = []

    if not isinstance(allergen_tags, list):
        return normalized

    for tag in allergen_tags:

        if not isinstance(tag, str):
            continue

        name = (
            tag.split(":")[-1]
            .replace("-", " ")
            .strip()
            .lower()
        )

        if name and name not in normalized:

            normalized.append(name)

    return normalized


# =====================================================
# 4. INGREDIENT INFORMATION
# =====================================================

def ingredient_text(value):

    if isinstance(value, str) and value.strip():

        return value.strip()

    return None


def get_ingredients(product: dict):

    english = ingredient_text(
        product.get("ingredients_text_en")
    )

    original = ingredient_text(
        product.get("ingredients_text")
    )

    language = str(
        product.get("lang")
        or product.get("lc")
        or ""
    ).lower()

    # Prefer English ingredient information.
    #
    # If the original ingredient list is also English
    # and contains a more complete version of the
    # shorter English list, use the original.
    #
    # Do not invent or merge unconfirmed ingredients.

    if (
        english
        and original
        and language in (
            "en",
            "en-us",
            "en-gb",
        )
    ):

        short = re.sub(
            r"\s+",
            " ",
            english.lower(),
        ).strip(" .;")

        long = re.sub(
            r"\s+",
            " ",
            original.lower(),
        )

        if (
            len(long) > len(short)
            and short in long
        ):

            return original

    return english or original


# =====================================================
# 5. INGREDIENT QUALITY WARNINGS
# =====================================================

def ingredient_quality_warnings(
    product: dict,
) -> list[str]:

    warnings = []

    english = ingredient_text(
        product.get("ingredients_text_en")
    )

    original = ingredient_text(
        product.get("ingredients_text")
    )

    selected = get_ingredients(product)

    language = str(
        product.get("lang")
        or product.get("lc")
        or ""
    ).lower()

    if not selected:

        return warnings

    # Warn when the ingredient language
    # cannot be confirmed as English.

    if (
        not english
        and language not in (
            "en",
            "en-us",
            "en-gb",
        )
    ):

        warnings.append(
            "Ingredient language not confirmed as English"
        )

    # Detect differences between ingredient versions.

    if (
        english
        and original
        and english != original
    ):

        if selected == english:

            warnings.append(
                "Ingredient versions differ; "
                "check complete package list"
            )

    # Compare declared allergens with the
    # available ingredient text.
    #
    # An allergen may appear under another name,
    # so a missing keyword is a warning,
    # not proof that the list is incomplete.

    allergens = normalize_allergens(
        product.get("allergens_tags") or []
    )

    if allergens and any(

        not re.search(
            r"(?<!\w)"
            + re.escape(tag)
            + r"(?!\w)",
            selected.lower(),
        )

        for tag in allergens

    ):

        warnings.append(
            "Ingredient list may be incomplete; "
            "reported allergens require review"
        )

    return warnings


# =====================================================
# 6. AUTOMATIC PRODUCT IMAGE
# =====================================================

def get_product_image(product: dict):

    for field in (
        "image_front_url",
        "image_url",
    ):

        url = product.get(field)

        if (
            isinstance(url, str)
            and url.startswith("https://")
        ):

            return url

    selected = (
        product.get("selected_images") or {}
    )

    if isinstance(selected, dict):

        front = selected.get("front") or {}

        if isinstance(front, dict):

            for size in (
                "display",
                "small",
                "thumb",
            ):

                versions = front.get(size) or {}

                if isinstance(versions, dict):

                    # Prefer common language versions.

                    for language in (
                        "en",
                        "fr",
                        "es",
                    ):

                        url = versions.get(language)

                        if (
                            isinstance(url, str)
                            and url.startswith("https://")
                        ):

                            return url

                    # Fall back to other languages.

                    for url in versions.values():

                        if (
                            isinstance(url, str)
                            and url.startswith("https://")
                        ):

                            return url

    return None


# =====================================================
# 7. MISSING PRODUCT INFORMATION
# =====================================================

def get_missing_information(
    product: dict,
) -> list[str]:

    missing = []

    if not get_ingredients(product):

        missing.append("ingredients")

    if not product.get("allergens_tags"):

        missing.append("allergens")

    if not product.get("traces_tags"):

        missing.append(
            "cross-contact information"
        )

    if not product.get("nutriments"):

        missing.append("nutrition")

    # Include ingredient quality warnings.

    missing.extend(
        ingredient_quality_warnings(product)
    )

    # Remove duplicate warnings.

    return list(
        dict.fromkeys(missing)
    )


# =====================================================
# 8. FORMAT PRODUCT INFORMATION
# =====================================================

def format_product(
    product: dict,
    barcode: str,
) -> dict:

    allergens = normalize_allergens(
        product.get("allergens_tags") or []
    )

    traces = normalize_allergens(
        product.get("traces_tags") or []
    )

    return {

        # -------------------------------------------------
        # PRODUCT IDENTITY
        # -------------------------------------------------

        "barcode": barcode,

        "product_name": product.get(
            "product_name"
        ),

        "brands": product.get("brands"),

        "image_url": get_product_image(
            product
        ),

        "quantity": product.get(
            "quantity"
        ),


        # -------------------------------------------------
        # INGREDIENTS
        # -------------------------------------------------

        "ingredients_text": get_ingredients(
            product
        ),


        # -------------------------------------------------
        # DECLARED ALLERGENS
        # -------------------------------------------------

        "allergens": allergens,

        "allergens_text": product.get(
            "allergens"
        ),

        "allergen_information_available": bool(
            allergens
        ),


        # -------------------------------------------------
        # CROSS-CONTACT WARNINGS
        # -------------------------------------------------

        "traces": traces,

        "traces_text": product.get(
            "traces"
        ),

        "cross_contact_information_available": bool(
            traces
        ),


        # -------------------------------------------------
        # NUTRITION INFORMATION
        # -------------------------------------------------

        "nutriments": (
            product.get("nutriments") or {}
        ),

        "serving_size": product.get(
            "serving_size"
        ),

        "serving_quantity": product.get(
            "serving_quantity"
        ),

        "nutrition_data_per": product.get(
            "nutrition_data_per"
        ),


        # -------------------------------------------------
        # PRODUCT CLASSIFICATION
        # -------------------------------------------------

        "categories_tags": (
            product.get("categories_tags") or []
        ),

        "labels_tags": (
            product.get("labels_tags") or []
        ),

        "ingredients_analysis_tags": (
            product.get(
                "ingredients_analysis_tags"
            ) or []
        ),

        "countries_tags": (
            product.get("countries_tags") or []
        ),


        # -------------------------------------------------
        # SOURCE TRANSPARENCY
        # -------------------------------------------------

        "source": "Open Food Facts",

        "source_url": (
            "https://world.openfoodfacts.org/"
            f"product/{barcode}"
        ),

        "last_modified_t": product.get(
            "last_modified_t"
        ),


        # -------------------------------------------------
        # DATA LIMITATIONS
        # -------------------------------------------------

        "missing_information": (
            get_missing_information(product)
        ),

        "disclaimer": (
            "Product information may be incomplete "
            "or outdated. Always verify ingredients, "
            "allergens and nutrition on the actual "
            "package before consuming."
        ),
    }


# =====================================================
# 9. FETCH PRODUCT FROM OPEN FOOD FACTS
# =====================================================

async def fetch_product(barcode: str) -> dict:

    clean_barcode = validate_barcode(barcode)

    url = f"{BASE_URL}/{clean_barcode}.json"

    params = {
        "fields": ",".join(PRODUCT_FIELDS),
    }

    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
    }

    try:

        async with httpx.AsyncClient(
            timeout=REQUEST_TIMEOUT,
            follow_redirects=True,
        ) as client:

            response = await client.get(
                url,
                params=params,
                headers=headers,
            )

    except httpx.TimeoutException:

        raise HTTPException(
            status_code=504,
            detail=(
                "Product lookup timed out. "
                "Please try again."
            ),
        )

    except httpx.RequestError:

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to connect to the "
                "product database."
            ),
        )

    # Product not found.

    if response.status_code == 404:

        raise HTTPException(
            status_code=404,
            detail="Product not found.",
        )

    # Product database rate limit.

    if response.status_code == 429:

        raise HTTPException(
            status_code=503,
            detail=(
                "The product database is busy. "
                "Please wait and try again."
            ),
        )

    # Other external service errors.

    if response.status_code != 200:

        raise HTTPException(
            status_code=502,
            detail="Product service unavailable.",
        )

    # Safely parse JSON response.

    try:

        data = response.json()

    except ValueError:

        raise HTTPException(
            status_code=502,
            detail=(
                "Invalid response from "
                "the product database."
            ),
        )

    if not isinstance(data, dict):

        raise HTTPException(
            status_code=502,
            detail="Invalid product information.",
        )

    if data.get("status") != 1:

        raise HTTPException(
            status_code=404,
            detail=(
                "Product not found. "
                "Check the barcode and try again."
            ),
        )

    product = data.get("product")

    if (
        not isinstance(product, dict)
        or not product
    ):

        raise HTTPException(
            status_code=404,
            detail="Product information is unavailable.",
        )

    # Format the retrieved product using
    # the improved ingredient selection
    # and data-quality checks.

    return format_product(
        product=product,
        barcode=clean_barcode,
    )


# =====================================================
# 10. FETCH PRODUCT IMAGE ONLY
# =====================================================

async def fetch_product_image(barcode: str):

    """
    Retrieve an image for alternative products.

    Returns None when an image is unavailable.
    """

    try:

        clean_barcode = validate_barcode(
            barcode
        )

        url = f"{BASE_URL}/{clean_barcode}.json"

        params = {
            "fields": (
                "image_front_url,"
                "image_url,"
                "selected_images"
            ),
        }

        async with httpx.AsyncClient(
            timeout=8.0,
            follow_redirects=True,
        ) as client:

            response = await client.get(
                url,
                params=params,
                headers={
                    "User-Agent": USER_AGENT,
                    "Accept": "application/json",
                },
            )

        if response.status_code != 200:

            return None

        data = response.json()

        if not isinstance(data, dict):

            return None

        if data.get("status") != 1:

            return None

        product = data.get("product") or {}

        if not isinstance(product, dict):

            return None

        return get_product_image(product)

    except (
        httpx.HTTPError,
        HTTPException,
        ValueError,
        TypeError,
    ) as error:

        logger.warning(
            "Could not retrieve image for %s: %s",
            barcode,
            error,
        )

        return None
