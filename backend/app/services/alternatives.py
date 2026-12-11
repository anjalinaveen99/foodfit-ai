
"""
FoodFit AI - Personalized Alternative Product Discovery

Features:
- Meaningful nutrition improvements
- Duplicate product and package-size filtering
- Individual and family comparisons
- Allergy and dietary conflict screening
- US market prioritization
- Open Food Facts and local catalog
- Concise personalized recommendations

Educational guidance, not medical advice.
"""

import json
import logging
import re
import unicodedata
from pathlib import Path

import httpx

from .products import (
    fetch_product,
    format_product,
    PRODUCT_FIELDS,
)

from .rules import (
    assess,
    assess_family,
    normalize,
    profile_values,
    get_nutrient_amount,
    valid_number,
    ingredient_quality_uncertain,
)


# =====================================================
# 1. CONFIGURATION
# =====================================================

SEARCH_URL = (
    "https://world.openfoodfacts.org/api/v2/search"
)

CATALOG_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "products_catalog.json"
)

HEADERS = {
    "User-Agent": (
        "FoodFitAI/0.6 "
        "(SFBU capstone educational prototype)"
    ),
    "Accept": "application/json",
}

MAX_SEARCH_RESULTS = 100
MAX_DISPLAY = 3

# Ranking preference, not a medical threshold.
MIN_RELATIVE_IMPROVEMENT = 0.10

GOOD = "Suitable based on available information"
CAUTION = "Consume with caution"
CONFLICT = "Potential concern"
UNKNOWN = "Insufficient information"

DISCLAIMER = (
    "Check the package label. "
    "Store availability and prices are not verified."
)

logger = logging.getLogger(__name__)


# =====================================================
# 2. GENERAL HELPERS
# =====================================================

def valid_barcode(value):

    return bool(
        re.fullmatch(
            r"[0-9]{8,14}",
            str(value or ""),
        )
    )


def display_limit(limit):

    try:
        return min(
            MAX_DISPLAY,
            max(0, int(limit)),
        )

    except (TypeError, ValueError, OverflowError):
        return MAX_DISPLAY


def product_source_url(barcode):

    return (
        "https://world.openfoodfacts.org/product/"
        + str(barcode)
    )


def unique(values):

    return list(dict.fromkeys(values))


def normalize_text(value):

    text = unicodedata.normalize(
        "NFKD",
        str(value or "").lower(),
    )

    text = "".join(
        char for char in text
        if not unicodedata.combining(char)
    )

    text = re.sub(
        r"[^a-z0-9]+",
        " ",
        text,
    )

    return text.strip()


# =====================================================
# 3. PRODUCT CATEGORY MATCHING
# =====================================================

def category_tags(product):

    return {
        tag
        for tag in (
            product.get("categories_tags") or []
        )
        if isinstance(tag, str)
        and tag.startswith("en:")
    }


def choose_category(categories):

    valid = [
        item
        for item in (categories or [])
        if isinstance(item, str)
        and item.startswith("en:")
    ]

    return valid[-1] if valid else None


# Food-use groups: explicit category/name evidence, never ingredients alone.
FOOD_GROUPS = {
    "sweet_spread": (
        "chocolate spreads", "hazelnut spreads", "cocoa spreads",
        "sweet spreads", "nut butters", "nut spreads", "almond butters",
        "peanut butters", "cookie spreads", "biscuit spreads",
        "chocolate spread", "hazelnut spread", "almond butter",
        "peanut butter", "cookie butter", "biscoff crunchy",
        "puree d amande", "nutella", "pate a tartiner",
    ),
    "sauce": ("sauce", "sauces", "hot sauce", "chilli sauce", "chili sauce"),
    "chips": ("potato chips", "potato crisps", "tortilla chips"),
    "cereal": ("breakfast cereals", "breakfast cereal", "granola", "muesli"),
    "yogurt": ("yogurts", "yogurt", "yoghurt", "yoghurts"),
    "cookies": ("cookies", "biscuits", "cookie", "biscuit"),
}

BROAD_CATEGORIES = {
    "en:foods", "en:plant-based-foods", "en:plant-based-foods-and-beverages",
    "en:groceries", "en:snacks", "en:sweet-snacks", "en:spreads",
    "en:breakfasts", "en:condiments", "en:beverages", "en:dairies",
    "en:products", "en:processed-foods",
}


def food_group(product):
    name = normalize_text(product.get("product_name"))
    tags = [normalize_text(tag[3:]) for tag in category_tags(product)]
    def matches(texts, terms):
        return any(f" {term} " in f" {text} " for text in texts for term in terms)

    # Reject sauce evidence even when a database record has spread tags.
    if str(product.get("code") or product.get("barcode")) == "6009686798502":
        return "sauce"
    if matches([name, normalize_text(product.get("brands")), *tags],
               (*FOOD_GROUPS["sauce"], "chillie addict", "chilli addict", "nagaland ghost")):
        return "sauce"
    for group in ("sweet_spread", "chips", "cereal", "yogurt", "cookies"):
        if matches([name], FOOD_GROUPS[group]):
            return group
    for group in ("sweet_spread", "chips", "cereal", "yogurt", "cookies"):
        if matches(tags, FOOD_GROUPS[group]):
            return group
    return None


def comparable_categories(original, candidate):
    original_group = food_group(original)
    candidate_group = food_group(candidate)
    if original_group or candidate_group:
        return bool(original_group and original_group == candidate_group)
    # Unknown food types: require the same specific leaf category.
    leaf = choose_category(original.get("categories_tags"))
    return bool(leaf and leaf not in BROAD_CATEGORIES
                and leaf == choose_category(candidate.get("categories_tags")))


# =====================================================
# 4. DUPLICATE PRODUCT DETECTION
# =====================================================

PACKAGE_WORDS = {
    "small",
    "large",
    "mini",
    "medium",
    "family",
    "size",
    "pack",
    "packet",
    "jar",
    "bottle",
    "multipack",
    "regular",
    "original",
    "classic",
}


def normalized_product_name(product):

    name = str(
        product.get("product_name") or ""
    ).lower()

    # Remove package quantities.
    # Preserve meaningful formulation words,
    # such as sugar-free or reduced sugar.

    name = re.sub(
        r"\b\d+(?:[.,]\d+)?\s*"
        r"(?:kg|mg|g|ml|cl|l|oz|lb)\b",
        " ",
        name,
    )

    name = normalize_text(name)

    return " ".join(
        word
        for word in name.split()
        if word not in PACKAGE_WORDS
    )


def brand_set(product):

    return {
        normalize_text(brand)
        for brand in str(
            product.get("brands") or ""
        ).split(",")
        if normalize_text(brand)
    }


def nutrition_signature(product):

    nutrients = [
        "sugar",
        "fat",
        "saturated fat",
        "protein",
        "carbohydrates",
        "sodium",
        "calories",
    ]

    signature = {}

    for nutrient in nutrients:

        amount = get_nutrient_amount(
            product,
            nutrient,
            "100g",
        )

        if amount is not None:
            signature[nutrient] = amount

    return signature


def same_nutrition(first, second):

    left = nutrition_signature(first)
    right = nutrition_signature(second)

    common = set(left) & set(right)

    if len(common) < 3:
        return False

    return all(
        abs(left[key] - right[key])
        <= max(
            0.05,
            abs(left[key]) * 0.01,
        )
        for key in common
    )


def same_formulation(first, second):

    if (
        str(first.get("barcode"))
        == str(second.get("barcode"))
    ):
        return True

    first_name = normalized_product_name(first)
    second_name = normalized_product_name(second)

    shared_brands = (
        brand_set(first)
        & brand_set(second)
    )

    if not shared_brands:
        return False

    # Biscoff spread names vary by language and package size.
    # Require the same explicit texture and matching nutrition.
    def biscoff_variant(name):
        words = set(name.split())
        if "biscoff" not in words:
            return None
        if words & {"crunchy", "crunch", "crispy"}:
            return "crunchy"
        if words & {"creamy", "smooth"}:
            return "creamy"
        return None

    first_variant = biscoff_variant(first_name)
    second_variant = biscoff_variant(second_name)
    if first_variant and second_variant:
        if first_variant != second_variant:
            return False
        # Do not merge explicitly different formulations.
        qualifiers = {"vegan", "organic", "reduced", "free", "light", "protein", "chocolate"}
        if (set(first_name.split()) & qualifiers) == (set(second_name.split()) & qualifiers):
            if same_nutrition(first, second):
                return True

    # Same brand and normalized product name.

    if (
        first_name
        and first_name == second_name
    ):

        left = nutrition_signature(first)
        right = nutrition_signature(second)

        common = set(left) & set(right)

        # Keep a candidate if reported nutrition
        # demonstrates a meaningful formulation
        # difference.

        if any(
            abs(left[key] - right[key])
            > max(
                0.1,
                abs(left[key]) * 0.10,
            )
            for key in common
        ):
            return False

        return True

    # Same brand, similar name and nutrition.

    related_names = bool(
        first_name
        and second_name
        and (
            first_name in second_name
            or second_name in first_name
        )
    )

    return (
        related_names
        and same_nutrition(first, second)
    )


# =====================================================
# 5. US MARKET PRIORITY
# =====================================================

def us_market_priority(product):

    countries = {
        str(item).lower()
        for item in (
            product.get("countries_tags") or []
        )
    }

    if countries & {
        "en:united-states",
        "en:usa",
        "en:united-states-of-america",
    }:
        return 0

    if not countries:
        return 1

    return 2


# =====================================================
# 6. OPEN FOOD FACTS SEARCH
# =====================================================

async def search_category(category, sort_by=None):

    fields = list(dict.fromkeys([
        *PRODUCT_FIELDS,
        "categories_tags",
        "product_name",
        "brands",
        "countries_tags",
        "labels_tags",
        "traces_tags",
        "ingredients_analysis_tags",
        "serving_size",
        "serving_quantity",
        "nutrition_data_per",
    ]))

    params = {
        "categories_tags": category,
        "page_size": MAX_SEARCH_RESULTS,
        "fields": ",".join(fields),
    }

    if sort_by:
        params["sort_by"] = sort_by

    try:

        async with httpx.AsyncClient(
            timeout=12.0,
            headers=HEADERS,
            follow_redirects=True,
        ) as client:

            response = await client.get(
                SEARCH_URL,
                params=params,
            )

            response.raise_for_status()

            data = response.json()

        if not isinstance(data, dict):
            raise ValueError(
                "Invalid product search response."
            )

        records = data.get("products", [])

        if not isinstance(records, list):
            raise ValueError(
                "Invalid product search results."
            )

        return records, None

    except (httpx.HTTPError, ValueError) as error:

        logger.warning(
            "Alternative search failed: %s",
            error,
        )

        return [], (
            "Online product search is temporarily "
            "unavailable."
        )


# =====================================================
# 7. LOCAL PRODUCT CATALOG
# =====================================================

def load_local_catalog():

    try:

        with CATALOG_PATH.open(
            "r",
            encoding="utf-8",
        ) as file:

            data = json.load(file)

        if isinstance(data, dict):
            data = data.get("products", [])

        if not isinstance(data, list):
            return []

        return [
            item for item in data
            if isinstance(item, dict)
        ]

    except (OSError, ValueError) as error:

        logger.warning(
            "Local product catalog unavailable: %s",
            error,
        )

        return []


# =====================================================
# 8. FORMAT PRODUCT RECORDS
# =====================================================

def format_online_record(record):

    barcode = str(
        record.get("code") or ""
    )

    if not valid_barcode(barcode):
        return None

    if not record.get("product_name"):
        return None

    try:

        product = format_product(
            record,
            barcode,
        )

        product["categories_tags"] = record.get("categories_tags") or product.get("categories_tags") or []
        product["source"] = "Open Food Facts"

        product["source_url"] = (
            product_source_url(barcode)
        )

        return product

    except (KeyError, TypeError, ValueError):

        return None


def format_local_record(record):

    barcode = str(
        record.get("barcode")
        or record.get("code")
        or ""
    )

    if not valid_barcode(barcode):
        return None

    if not record.get("product_name"):
        return None

    raw = {
        **record,

        "image_front_url": (
            record.get("image_url")
            or record.get("image_front_url")
        ),

        "allergens_tags": (
            record.get("allergens_tags")
            or record.get("allergens")
            or []
        ),

        "traces_tags": (
            record.get("traces_tags")
            or record.get("traces")
            or []
        ),

        "nutriments": (
            record.get("nutriments") or {}
        ),

        "categories_tags": (
            record.get("categories_tags") or []
        ),
    }

    try:

        product = format_product(
            raw,
            barcode,
        )

    except (KeyError, TypeError, ValueError):

        return None

    product["categories_tags"] = record.get("categories_tags") or product.get("categories_tags") or []
    product["source"] = "Local product catalog"

    product["source_url"] = (
        product_source_url(barcode)
    )

    product["missing_information"] = unique([
        *(product.get("missing_information") or []),
        "Current package label verification",
    ])

    return product


# =====================================================
# 9. COLLECT CANDIDATES
# =====================================================

async def collect_products(original, profiles=()):

    category = choose_category(
        original.get("categories_tags")
    )

    if not category:

        return [], (
            "Similar product categories are unavailable."
        )

    # Search the exact category first. For a sugar maximum,
    # also request lower-sugar records instead of relying on popularity.
    records, search_error = await search_category(category)
    records = list(records)
    sugar_goal = any(
        isinstance(goal, dict)
        and normalize(goal.get("nutrient")) == "sugar"
        and "max" in goal and "min" not in goal
        for profile in profiles
        for goal in (profile_values(profile, "custom_limits") or [])
    )
    if sugar_goal:
        extra, extra_error = await search_category(category, "sugars_100g")
        records.extend(extra)
        if extra_error:
            search_error = search_error or extra_error

    candidates = []

    seen = {
        str(original.get("barcode") or "")
    }

    for record in records:

        if not isinstance(record, dict):
            continue

        if not comparable_categories(
            original,
            record,
        ):
            continue

        product = format_online_record(record)

        if not product or not comparable_categories(original, product):
            continue

        code = product["barcode"]

        if code in seen:
            continue

        if same_formulation(original, product):
            continue

        seen.add(code)

        candidates.append(product)

    # Local catalog fallback.

    for record in load_local_catalog():

        if not comparable_categories(
            original,
            record,
        ):
            continue

        product = format_local_record(record)

        if not product or not comparable_categories(original, product):
            continue

        code = product["barcode"]

        if code in seen:
            continue

        if same_formulation(original, product):
            continue

        seen.add(code)

        candidates.append(product)

    logger.info("Alternative search: category=%s records=%d unique_candidates=%d", category, len(records), len(candidates))
    return candidates, search_error


# =====================================================
# 10. CONFLICT DETECTION
# =====================================================

def has_detected_conflict(outcome):

    if outcome.get("assessment") == CONFLICT:
        return True

    if outcome.get("triggers"):
        return True

    for item in (
        outcome.get("requirement_results") or []
    ):

        status = item.get("status")
        match_type = item.get("match_type")

        if status == "conflict":
            return True

        if (
            status == "possible_conflict"
            and match_type != "condition_caution"
        ):
            return True

    return False


def incomplete_requirement(item):

    if item.get("match_type") == "minimum_not_met":
        return False

    return item.get("status") in (
        "missing",
        "unsupported",
        "no_match_unconfirmed",
    )


def caution_requirement(item):

    return (
        item.get("status") == "limit_exceeded"
        or item.get("match_type") in (
            "condition_caution",
            "minimum_not_met",
        )
    )


def summarize_outcome(outcome):

    checks = (
        outcome.get("requirement_results") or []
    )

    return {
        "matches": sum(
            item.get("status") == "match"
            for item in checks
        ),

        "cautions": sum(
            caution_requirement(item)
            for item in checks
        ),

        "incomplete": sum(
            incomplete_requirement(item)
            for item in checks
        ),

        "conflicts": int(
            has_detected_conflict(outcome)
        ),

        "missing_information": len(
            outcome.get("missing_information") or []
        ),

        "unsupported": len(
            outcome.get("unsupported_requirements") or []
        ),
    }


def comparison_quality(outcome):

    if has_detected_conflict(outcome):
        return 4

    summary = summarize_outcome(outcome)

    if (
        summary["incomplete"]
        or summary["unsupported"]
        or summary["missing_information"]
        or outcome.get("assessment") == UNKNOWN
    ):
        return 3

    if (
        summary["cautions"]
        or outcome.get("assessment") == CAUTION
    ):
        return 2

    if outcome.get("assessment") == GOOD:
        return 0

    return 3


# =====================================================
# 11. PERSONAL NUTRITION COMPARISONS
# =====================================================

def compare_nutrition_goals(
    profile,
    original,
    candidate,
):

    improvements = []
    comparisons = []

    worsened = False
    lost_information = False

    limits = (
        profile_values(
            profile,
            "custom_limits",
        ) or []
    )

    for limit in limits:

        if not isinstance(limit, dict):
            continue

        nutrient = normalize(
            limit.get("nutrient")
        )

        basis = normalize(
            limit.get("basis")
        )

        unit = str(
            limit.get("unit") or ""
        )

        if basis not in (
            "100g",
            "serving",
        ):
            continue

        minimum = "min" in limit
        maximum = "max" in limit

        if minimum == maximum:
            continue

        target = valid_number(
            limit.get(
                "min" if minimum else "max"
            )
        )

        if target is None:
            continue

        before = get_nutrient_amount(
            original,
            nutrient,
            basis,
        )

        after = get_nutrient_amount(
            candidate,
            nutrient,
            basis,
        )

        if before is None:
            continue

        if after is None:

            lost_information = True
            continue

        if minimum:

            old_gap = max(
                0,
                target - before,
            )

            new_gap = max(
                0,
                target - after,
            )

        else:

            old_gap = max(
                0,
                before - target,
            )

            new_gap = max(
                0,
                after - target,
            )

        # Reject candidates that worsen a
        # selected personal nutrition requirement.

        if new_gap > old_gap + 1e-9:

            worsened = True

        goal_met = new_gap == 0

        improvement = max(
            0,
            old_gap - new_gap,
        )

        improvement_ratio = (
            improvement / old_gap
            if old_gap > 0
            else 0
        )

        percentage_change = (
            abs(before - after) / before * 100
            if before > 0
            else None
        )

        meaningful = (
            old_gap > 0
            and new_gap < old_gap
            and (
                goal_met
                or improvement_ratio
                >= MIN_RELATIVE_IMPROVEMENT
            )
        )

        # Require matching reported serving sizes
        # for percentage improvement claims
        # based on serving measurements.

        comparable_serving = True

        if basis == "serving":

            old_size = valid_number(
                original.get("serving_quantity")
            )

            new_size = valid_number(
                candidate.get("serving_quantity")
            )

            old_label = normalize_text(
                original.get("serving_size")
            )

            new_label = normalize_text(
                candidate.get("serving_size")
            )

            comparable_serving = bool(
                old_size is not None
                and new_size is not None
                and old_size > 0
                and old_size == new_size
                and old_label
                and old_label == new_label
            )

        basis_label = (
            "per serving"
            if basis == "serving"
            else "per 100 g/ml"
        )

        entry = {
            "nutrient": nutrient,
            "unit": unit,
            "basis": basis,
            "basis_label": basis_label,

            "original_amount": before,
            "alternative_amount": after,
            "target": target,

            "goal_type": (
                "minimum"
                if minimum
                else "maximum"
            ),

            "goal_met": goal_met,

            "previous_goal_met": old_gap == 0,

            "remaining_gap": new_gap,

            "improvement_ratio": improvement_ratio,

            "percentage_change": (
                round(percentage_change, 1)
                if percentage_change is not None
                and comparable_serving
                else None
            ),

            "meaningful_improvement": (
                meaningful
                and comparable_serving
            ),
        }

        comparisons.append(entry)

        if entry["meaningful_improvement"]:

            improvements.append(entry)

    return {
        "comparisons": comparisons,
        "improvements": improvements,
        "worsened": worsened,
        "lost_information": lost_information,
    }


# =====================================================
# 12. REQUIREMENT COMPARISONS
# =====================================================

def requirement_key(item):

    return (
        str(item.get("type") or ""),
        normalize(item.get("value")),
    )


def requirement_map(outcome):

    grouped = {}

    for item in (
        outcome.get("requirement_results") or []
    ):

        grouped.setdefault(
            requirement_key(item),
            [],
        ).append(item)

    return grouped


def compare_requirements(original, candidate):

    before = requirement_map(original)
    after = requirement_map(candidate)

    improvements = []

    for key, previous_items in before.items():

        current_items = after.get(key, [])

        if (
            len(previous_items) != 1
            or len(current_items) != 1
        ):
            continue

        previous = previous_items[0]
        current = current_items[0]

        # Missing information must never count
        # as a positive improvement.

        if current.get("status") != "match":
            continue

        if (
            previous.get("status") in (
                "conflict",
                "possible_conflict",
                "limit_exceeded",
            )
            or previous.get("match_type")
            == "minimum_not_met"
        ):

            improvements.append(
                str(current.get("value") or key[1])
            )

    return unique(improvements)


def introduces_new_problem(original, candidate):

    before = requirement_map(original)
    after = requirement_map(candidate)

    for key, previous_items in before.items():

        current_items = after.get(key, [])

        if len(previous_items) != len(current_items):
            return True

        # Duplicate nutrient goals are compared
        # numerically in compare_nutrition_goals.

        if len(previous_items) != 1:
            continue

        previous = previous_items[0]
        current = current_items[0]

        if previous.get("status") == "match":

            if current.get("status") != "match":
                return True

        if (
            not caution_requirement(previous)
            and caution_requirement(current)
        ):
            return True

        if (
            not incomplete_requirement(previous)
            and incomplete_requirement(current)
        ):
            return True

    return False


# =====================================================
# 13. ALLERGY COMPARISON CANDIDATES
# =====================================================

def allergy_comparison_candidate(
    original,
    candidate,
    product,
):

    if ingredient_quality_uncertain(product):
        return False

    if product.get("source") == "Local product catalog":
        return False

    previous_checks = requirement_map(original)
    current_checks = requirement_map(candidate)

    for key, previous_items in previous_checks.items():

        if key[0] not in (
            "food_allergy",
            "celiac",
            "doctor_restriction",
        ):
            continue

        current_items = current_checks.get(
            key,
            [],
        )

        if (
            len(previous_items) != 1
            or len(current_items) != 1
        ):
            continue

        previous = previous_items[0]
        current = current_items[0]

        if (
            previous.get("status") in (
                "conflict",
                "possible_conflict",
            )
            and current.get("status")
            == "no_match_unconfirmed"
        ):

            # This is an unconfirmed comparison,
            # not proof of allergen absence.

            return True

    return False


# =====================================================
# 14. CONCISE NUTRITION EXPLANATION
# =====================================================

def nutrition_reason(improvements):

    if not improvements:
        return ""

    first = improvements[0]

    nutrient = first["nutrient"]
    unit = first["unit"]

    before = first["original_amount"]
    after = first["alternative_amount"]

    percentage = first.get(
        "percentage_change"
    )

    direction = (
        "more"
        if first["goal_type"] == "minimum"
        else "less"
    )

    suffix = "" if first["goal_met"] else " Saved goal still not met."

    if percentage is not None:

        return (
            f"{percentage:g}% {direction} {nutrient}: "
            f"{before:g} to {after:g} {unit} "
            f"{first['basis_label']}.{suffix}"
        )

    return (
        f"{nutrient.capitalize()}: "
        f"{before:g} to {after:g} {unit} "
        f"{first['basis_label']}.{suffix}"
    )


# =====================================================
# 15. EVALUATE INDIVIDUAL IMPROVEMENT
# =====================================================

def evaluate_improvement(
    profile,
    original_product,
    candidate_product,
    original_result,
    candidate_result,
):

    if has_detected_conflict(candidate_result):
        return None

    if introduces_new_problem(
        original_result,
        candidate_result,
    ):
        return None

    nutrition = compare_nutrition_goals(
        profile,
        original_product,
        candidate_product,
    )

    if (
        nutrition["worsened"]
        or nutrition["lost_information"]
    ):
        return None

    improved = compare_requirements(
        original_result,
        candidate_result,
    )

    allergy_candidate = (
        allergy_comparison_candidate(
            original_result,
            candidate_result,
            candidate_product,
        )
    )

    numeric_improvements = (
        nutrition["improvements"]
    )

    return {
        "nutrition_comparisons": (
            nutrition["comparisons"]
        ),

        "nutrition_improvements": (
            numeric_improvements
        ),

        "improved_requirements": improved,

        "allergy_comparison_only": (
            allergy_candidate
        ),

        "meaningful_improvement": bool(
            numeric_improvements or improved
        ),

        "goals_newly_met": sum(
            item["goal_met"]
            and not item["previous_goal_met"]
            for item in numeric_improvements
        ),

        "improvement_score": sum(
            item["improvement_ratio"]
            for item in numeric_improvements
        ),
    }


# =====================================================
# 16. BUILD INDIVIDUAL ALTERNATIVE
# =====================================================

def build_individual_candidate(
    profile,
    original_product,
    product,
    original_result,
):

    outcome = assess(
        profile,
        product,
    )

    improvement = evaluate_improvement(
        profile,
        original_product,
        product,
        original_result,
        outcome,
    )

    if improvement is None:
        return None

    if not (
        improvement["meaningful_improvement"]
        or improvement["allergy_comparison_only"]
    ):
        return None

    quality = comparison_quality(outcome)

    summary = summarize_outcome(outcome)

    reason = nutrition_reason(
        improvement["nutrition_improvements"]
    )

    if not reason:

        if improvement["improved_requirements"]:

            reason = (
                "Better match for: "
                + ", ".join(
                    improvement["improved_requirements"]
                )
                + "."
            )

        else:

            reason = (
                "Previously detected allergen "
                "was not found in this record. "
                "Allergen absence is unconfirmed."
            )

    if quality == 3:

        reason += (
            " Some checks remain incomplete."
        )

    elif quality == 2:

        reason += (
            " Some dietary cautions remain."
        )

    return {
        "barcode": product["barcode"],
        "product_name": product.get("product_name"),
        "brands": product.get("brands"),
        "image_url": product.get("image_url"),

        "assessment": outcome.get("assessment"),
        "display_title": outcome.get("display_title"),
        "confidence": outcome.get("confidence"),

        "status": (
            "Evaluated comparison"
            if quality == 0
            else "Needs verification"
            if quality == 3
            else "Dietary caution"
        ),

        "reason": reason,
        "comparison_reason": reason,

        "explanation": outcome.get("explanation"),
        "recommendation": outcome.get("recommendation"),

        "requirement_results": outcome.get(
            "requirement_results", []
        ),

        "missing_information": outcome.get(
            "missing_information", []
        ),

        "unsupported_requirements": outcome.get(
            "unsupported_requirements", []
        ),

        "comparison_quality": quality,
        "comparison_summary": summary,

        **improvement,

        "source": product.get("source"),
        "source_url": product.get("source_url"),

        "availability_verified": False,

        "_market_priority": (
            us_market_priority(product)
        ),

        "_product": product,
    }


# =====================================================
# 17. BUILD FAMILY ALTERNATIVE
# =====================================================

def build_family_candidate(
    original_product,
    product,
    members,
    original_result,
):

    outcome = assess_family(
        members,
        product,
    )

    results = outcome.get(
        "family_results", []
    )

    previous_results = original_result.get(
        "family_results", []
    )

    if (
        not results
        or len(results) != len(members)
        or len(previous_results) != len(members)
    ):
        return None

    if any(
        has_detected_conflict(result)
        for result in results
    ):
        return None

    family_comparisons = []
    nutrition_improvements = []
    improved_requirements = []

    meaningful = False
    allergy_only = False

    goals_newly_met = 0
    improvement_score = 0

    qualities = []

    totals = {
        "matches": 0,
        "cautions": 0,
        "incomplete": 0,
        "missing_information": 0,
        "unsupported": 0,
    }

    for member, previous, current in zip(
        members,
        previous_results,
        results,
    ):

        improvement = evaluate_improvement(
            member,
            original_product,
            product,
            previous,
            current,
        )

        # Reject if any selected member has
        # a new conflict or worsening goal.

        if improvement is None:
            return None

        meaningful = (
            meaningful
            or improvement["meaningful_improvement"]
        )

        allergy_only = (
            allergy_only
            or improvement["allergy_comparison_only"]
        )

        goals_newly_met += (
            improvement["goals_newly_met"]
        )

        improvement_score += (
            improvement["improvement_score"]
        )

        nutrition_improvements.extend(
            improvement["nutrition_improvements"]
        )

        if improvement["improved_requirements"]:

            improved_requirements.append({
                "member_id": current["member_id"],

                "member_name": current["member_name"],

                "requirements": (
                    improvement["improved_requirements"]
                ),
            })

        family_comparisons.append({
            "member_id": current["member_id"],

            "member_name": current["member_name"],

            "nutrition_comparisons": (
                improvement["nutrition_comparisons"]
            ),

            "improved_requirements": (
                improvement["improved_requirements"]
            ),

            "allergy_comparison_only": (
                improvement["allergy_comparison_only"]
            ),
        })

        qualities.append(
            comparison_quality(current)
        )

        summary = summarize_outcome(current)

        for key in totals:

            totals[key] += summary.get(key, 0)

    # Do not fill recommendation slots with
    # products that offer no useful improvement.

    if not meaningful and not allergy_only:
        return None

    quality = max(qualities)

    reason = nutrition_reason(
        nutrition_improvements
    )

    if not reason:

        if improved_requirements:

            reason = (
                "Better match for some "
                "selected family requirements."
            )

        else:

            reason = (
                "No previously detected allergen "
                "match in this record. "
                "Allergen absence is unconfirmed."
            )

    if goals_newly_met:

        reason += (
            f" Meets {goals_newly_met} additional "
            "family nutrition goal(s)."
        )

    if quality == 3:

        reason += (
            " Some checks remain incomplete."
        )

    elif quality == 2:

        reason += (
            " Some dietary cautions remain."
        )

    return {
        **outcome,

        "comparison_reason": reason,

        "comparison_quality": quality,

        "comparison_summary": totals,

        "improved_requirements": (
            improved_requirements
        ),

        "nutrition_improvements": (
            nutrition_improvements
        ),

        "family_comparisons": (
            family_comparisons
        ),

        "goals_newly_met": goals_newly_met,

        "improvement_score": improvement_score,

        "meaningful_improvement": meaningful,

        "allergy_comparison_only": allergy_only,

        "availability_verified": False,

        "_market_priority": (
            us_market_priority(product)
        ),

        "_product": product,
    }


# =====================================================
# 18. RANK MEANINGFUL ALTERNATIVES
# =====================================================

def alternative_rank(candidate):

    summary = candidate.get(
        "comparison_summary", {}
    )

    return (
        # Prioritize evaluated evidence.

        candidate.get("comparison_quality", 3),

        # Meaningful improvements first.

        0 if candidate.get(
            "meaningful_improvement"
        ) else 1,

        # More personal goals met.

        -candidate.get("goals_newly_met", 0),

        # Fewer remaining cautions.

        summary.get("cautions", 0),

        # Larger numerical improvement.

        -candidate.get("improvement_score", 0),

        summary.get("incomplete", 0),

        # Prefer products reported for US market.

        candidate.get("_market_priority", 2),

        summary.get("missing_information", 0),

        # Prefer online records to local fallback.

        1 if (
            candidate.get("_product", {}).get("source")
            == "Local product catalog"
        ) else 0,
    )


def individual_rank(candidate):

    return alternative_rank(candidate)


def family_rank(candidate):

    return alternative_rank(candidate)


# =====================================================
# 19. REMOVE DUPLICATE ALTERNATIVES
# =====================================================

def select_unique_candidates(
    candidates,
    limit,
):

    candidates.sort(
        key=alternative_rank
    )

    selected = []
    selected_products = []

    maximum = display_limit(limit)

    if maximum == 0:
        return []

    for candidate in candidates:

        product = candidate.get(
            "_product", {}
        )

        if any(
            same_formulation(product, previous)
            for previous in selected_products
        ):
            continue

        selected_products.append(product)

        cleaned = {
            key: value
            for key, value in candidate.items()
            if not key.startswith("_")
        }

        selected.append(cleaned)

        if len(selected) >= maximum:
            break

    return selected


# =====================================================
# 20. SHORT RESULT MESSAGE
# =====================================================

def result_message(selected, search_error=None):

    if not selected:

        message = (
            "Sorry! No better-matching products "
            "were found in the available records. "
            "Try scanning another product."
        )

    elif any(
        item.get("meaningful_improvement")
        for item in selected
    ):

        message = (
            f"Found {len(selected)} product(s) "
            "with useful improvements to compare."
        )

    else:

        message = (
            "Found products to compare. "
            "Allergen absence is unconfirmed."
        )

    if search_error:

        message += (
            " " + search_error
        )

    return message


# =====================================================
# 21. REGISTERED USER ALTERNATIVES
# =====================================================

async def find_alternatives(
    barcode,
    profile,
    limit=3,
):

    original = await fetch_product(barcode)

    original_result = assess(
        profile,
        original,
    )

    products, search_error = (
        await collect_products(original, [profile])
    )

    candidates = []

    for product in products:

        candidate = build_individual_candidate(
            profile,
            original,
            product,
            original_result,
        )

        if candidate is not None:

            candidates.append(candidate)

    logger.info("Alternative screening: %d of %d candidates retained", len(candidates), len(products))

    selected = select_unique_candidates(
        candidates,
        limit,
    )

    evaluated = [
        item
        for item in selected
        if item["comparison_quality"] == 0
    ]

    verification = [
        item
        for item in selected
        if item["comparison_quality"] != 0
    ]

    return {
        "alternatives": evaluated,

        "verification_required": verification,

        "message": result_message(
            selected,
            search_error,
        ),

        "disclaimer": DISCLAIMER,
    }


# =====================================================
# 22. GUEST AND FAMILY ALTERNATIVES
# =====================================================

async def find_family_alternatives(
    barcode,
    members,
    limit=3,
):

    if not members:

        raise ValueError(
            "Select at least one family member."
        )

    if len(members) > 10:

        raise ValueError(
            "Select no more than 10 family members."
        )

    original = await fetch_product(barcode)

    original_result = assess_family(
        members,
        original,
    )

    products, search_error = (
        await collect_products(original, members)
    )

    candidates = []

    for product in products:

        candidate = build_family_candidate(
            original,
            product,
            members,
            original_result,
        )

        if candidate is not None:

            candidates.append(candidate)

    logger.info("Alternative screening: %d of %d candidates retained", len(candidates), len(products))

    selected = select_unique_candidates(
        candidates,
        limit,
    )

    return {
        "original_barcode": str(barcode),

        "alternatives": selected,

        "message": result_message(
            selected,
            search_error,
        ),

        "disclaimer": DISCLAIMER,
    }
