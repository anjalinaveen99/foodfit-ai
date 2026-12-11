
"""
FoodFit AI - Personalized Food Assessment Engine

Supports:
- Common and custom food allergies
- Health condition screening
- Dietary preferences
- Personal nutrition goals
- Doctor restrictions
- Ingredient completeness warnings
- Individual and family assessments
- Alternative product comparisons

Educational screening, not medical diagnosis.
"""

import json
import math
import re
from pathlib import Path


# =====================================================
# 1. LOAD RULES
# =====================================================

RULES_PATH = (
    Path(__file__).resolve().parent.parent
    / "data"
    / "rules.json"
)

RULES = json.loads(
    RULES_PATH.read_text(encoding="utf-8")
)


# =====================================================
# 2. ASSESSMENT CATEGORIES
# =====================================================

GOOD = "Suitable based on available information"
CAUTION = "Consume with caution"
CONFLICT = "Potential concern"
UNKNOWN = "Insufficient information"

ORDER = {
    GOOD: 0,
    CAUTION: 1,
    UNKNOWN: 2,
    CONFLICT: 3,
}

DISCLAIMER = (
    "Educational guidance, not medical advice. "
    "Always check the actual package label."
)


# =====================================================
# 3. NORMALIZATION
# =====================================================

ALIASES = {
    "peanuts": "peanut",
    "eggs": "egg",
    "tree nut": "tree nuts",
    "tree-nuts": "tree nuts",
    "soybean": "soy",
    "soybeans": "soy",
    "soya": "soy",
    "celiac": "celiac disease",
    "coeliac": "celiac disease",
    "coeliac disease": "celiac disease",
    "celiac disease / gluten restriction": "celiac disease",
    "hypertension": "high blood pressure",
    "high bp": "high blood pressure",
    "ibs": "irritable bowel syndrome",
    "gerd": "acid reflux",
    "type 1 diabetes": "diabetes",
    "type 2 diabetes": "diabetes",
    "crustaceans": "shellfish",
    "crustacean shellfish": "shellfish",
    "gluten free": "gluten-free",
    "dairy free": "dairy-free",
    "low-sugar": "low sugar",
    "low-sodium": "low sodium",
    "low-fat": "low fat",
    "high-protein": "high protein",
    "sugars": "sugar",
    "proteins": "protein",
    "total fat": "fat",
    "saturated-fat": "saturated fat",
    "trans-fat": "trans fat",
    "energy-kcal": "calories",
}


def normalize(value):

    text = str(value or "").strip().lower()

    text = re.sub(r"\s+", " ", text)

    text = re.sub(
        r"\s+allerg(?:y|ies)$",
        "",
        text,
    )

    return ALIASES.get(text, text)


def profile_values(profile, field):

    if isinstance(profile, dict):
        return profile.get(field, [])

    return getattr(profile, field, [])


def normalized_values(profile, field):

    return {
        normalize(value)
        for value in (
            profile_values(profile, field) or []
        )
        if isinstance(value, str)
        and value.strip()
    }


def unique(values):

    return list(dict.fromkeys(values))


def join_values(values):

    if isinstance(values, str):
        return values.lower()

    return " ".join(
        str(value)
        for value in (values or [])
    ).lower()


# =====================================================
# 4. INGREDIENT MATCHING
# =====================================================

def contains_term(text, term):

    term = str(term or "").strip().lower()

    if not term:
        return False

    pattern = (
        r"(?<!\w)"
        + re.escape(term)
        + r"(?!\w)"
    )

    return bool(
        re.search(
            pattern,
            str(text or "").lower(),
        )
    )


def matched_terms(text, terms):

    return unique([
        term
        for term in terms
        if contains_term(text, term)
    ])


def custom_terms(value):

    value = normalize(value)

    if not value:
        return []

    terms = [value]

    if value.endswith("s") and len(value) > 3:
        terms.append(value[:-1])
    else:
        terms.append(value + "s")

    return unique(terms)


def declared_allergen_text(product):

    return " ".join([
        join_values(product.get("allergens")),
        str(product.get("allergens_text") or ""),
    ]).lower()


def cross_contact_text(product):

    return " ".join([
        join_values(product.get("traces")),
        str(product.get("traces_text") or ""),
    ]).lower()


def product_text(product):

    return " ".join([
        str(product.get("ingredients_text") or ""),
        declared_allergen_text(product),
        cross_contact_text(product),
    ]).lower()


# =====================================================
# 5. PRODUCT INFORMATION QUALITY
# =====================================================

def ingredient_information_available(product):

    ingredients = str(
        product.get("ingredients_text") or ""
    ).strip()

    if not ingredients:
        return False

    name = str(
        product.get("product_name") or ""
    ).strip().lower()

    text = ingredients.lower()

    if name and text == name:
        return False

    description_markers = [
        "refreshingly long lasting",
        "great tasting",
        "delicious taste",
        "perfect for snacking",
        "long lasting flavor",
    ]

    if any(
        marker in text
        for marker in description_markers
    ):
        return False

    return True


def ingredient_quality_uncertain(product):

    if not ingredient_information_available(product):
        return True

    warnings = " ".join(
        str(item).lower()
        for item in (
            product.get("missing_information") or []
        )
    )

    markers = [
        "ingredient list may be incomplete",
        "ingredient versions differ",
        "ingredient language not confirmed",
        "complete ingredient list",
    ]

    return any(
        marker in warnings
        for marker in markers
    )


def get_missing_information(product):

    missing = []

    aliases = {
        "allergens": "Allergen information",
        "allergen information": "Allergen information",
        "cross-contact information": "Cross-contact information",
        "ingredients": "Complete ingredient list",
        "nutrition": "Nutrition information",
    }

    for item in (
        product.get("missing_information") or []
    ):

        missing.append(
            aliases.get(
                str(item).lower(),
                str(item),
            )
        )

    if not ingredient_information_available(product):
        missing.append("Complete ingredient list")

    if not declared_allergen_text(product).strip():
        missing.append("Allergen information")

    if not cross_contact_text(product).strip():
        missing.append("Cross-contact information")

    return unique(missing)


# =====================================================
# 6. RULE LOOKUP
# =====================================================

def find_rule(category, value):

    value = normalize(value)

    for rule in RULES:

        if (
            rule.get("category") == category
            and normalize(
                rule.get("profile_value")
            ) == value
        ):
            return rule

    return None


def supported_values(category):

    return {
        normalize(rule.get("profile_value"))
        for rule in RULES
        if rule.get("category") == category
        and rule.get("status") == "verified"
    }


def product_labels(product):

    return {
        str(label).strip().lower()
        for label in (
            product.get("labels_tags") or []
        )
    }


def analysis_labels(product):

    return {
        str(label).strip().lower()
        for label in (
            product.get(
                "ingredients_analysis_tags"
            ) or []
        )
    }


# =====================================================
# 7. STANDARD REQUIREMENT RESULT
# =====================================================

def requirement_result(
    category,
    value,
    status,
    reason,
    recommendation,
    matches=None,
    rule=None,
    match_type=None,
):

    return {
        "type": category,
        "value": value,
        "status": status,
        "reason": reason,
        "recommendation": recommendation,
        "matched_terms": matches or [],
        "match_type": match_type,

        "rule_id": (
            rule.get("id")
            if rule else None
        ),

        "rule_status": (
            rule.get("status", "draft")
            if rule else "preliminary"
        ),

        "source_title": (
            rule.get("source_title")
            if rule else None
        ),

        "source_url": (
            rule.get("source_url")
            if rule else None
        ),
    }


# =====================================================
# 8. REDUCE KEYWORD FALSE POSITIVES
# =====================================================

def clean_ingredient_text(text, requirement):

    text = str(text or "").lower()

    requirement = normalize(requirement)

    if requirement in (
        "milk",
        "dairy-free",
        "vegan",
        "lactose intolerance",
    ):

        replacements = [
            "cocoa butter",
            "cacao butter",
            "shea butter",
            "peanut butter",
            "almond butter",
            "cashew butter",
            "sunflower seed butter",
            "coconut milk",
            "almond milk",
            "oat milk",
            "soy milk",
            "soya milk",
            "rice milk",
            "coconut cream",
        ]

        for phrase in replacements:

            text = re.sub(
                r"(?<!\w)"
                + re.escape(phrase)
                + r"(?!\w)",
                " ",
                text,
            )

    return text


# =====================================================
# 9. FOOD ALLERGY AND GLUTEN SCREENING
# =====================================================

def check_ingredient_requirement(
    category,
    value,
    product,
):

    requirement = normalize(value)

    rule = find_rule(
        category,
        requirement,
    )

    terms = (
        list(rule.get("product_terms", []))
        if rule
        else custom_terms(value)
    )

    ingredients = clean_ingredient_text(
        product.get("ingredients_text"),
        requirement,
    )

    allergens = declared_allergen_text(
        product
    )

    traces = cross_contact_text(
        product
    )

    declared = matched_terms(
        allergens,
        terms,
    )

    ingredient_matches = matched_terms(
        ingredients,
        terms,
    )

    trace_matches = matched_terms(
        traces,
        terms,
    )

    if category == "food_allergy":

        description = f"{requirement} allergy"

    elif category == "celiac":

        description = "gluten restriction"

    else:

        description = str(value)

    # Declared allergen conflict.

    if declared:

        return requirement_result(
            category,
            value,
            "conflict",
            (
                "The product's allergen information "
                "lists "
                + ", ".join(declared)
                + f", which conflicts with your "
                  f"{description}."
            ),
            "Choose another product and check the package.",
            declared,
            rule,
            "declared_allergen",
        )

    # Ingredient keyword conflict.

    if ingredient_matches:

        return requirement_result(
            category,
            value,
            "possible_conflict",
            (
                "This product's ingredient information "
                "mentions "
                + ", ".join(ingredient_matches)
                + f", which may conflict with your "
                  f"{description}."
            ),
            (
                "Choose another product if your "
                "restricted ingredient is confirmed."
            ),
            ingredient_matches,
            rule,
            "ingredient_match",
        )

    # Cross-contact warning.

    if trace_matches:

        return requirement_result(
            category,
            value,
            "possible_conflict",
            (
                "The product may contain "
                + ", ".join(trace_matches)
                + f", which is a concern for your "
                  f"{description}."
            ),
            (
                "Choose another product and "
                "check the package allergy warnings."
            ),
            trace_matches,
            rule,
            "cross_contact",
        )

    # Generic nut declarations are not proof of
    # a specific nut, but they warrant caution.

    if (
        category == "food_allergy"
        and requirement == "tree nuts"
    ):

        generic_nuts = matched_terms(
            allergens,
            ["nut", "nuts"],
        )

        generic_traces = matched_terms(
            traces,
            ["nut", "nuts"],
        )

        if generic_nuts or generic_traces:

            return requirement_result(
                category,
                value,
                "possible_conflict",
                (
                    "The product reports nuts, but "
                    "the specific nut type is unclear."
                ),
                (
                    "Choose another product until "
                    "the specific nut ingredients "
                    "are identified."
                ),
                unique(
                    generic_nuts + generic_traces
                ),
                rule,
                "generic_allergen",
            )

    # Known conflicts above must remain visible
    # even when ingredient information is incomplete.

    if ingredient_quality_uncertain(product):

        return requirement_result(
            category,
            value,
            "missing",
            (
                "Sorry! The available ingredient "
                "information may be incomplete."
            ),
            (
                "Check the complete package label "
                "or explore another product."
            ),
            rule=rule,
        )

    # Absence of a keyword is not proof of
    # allergen absence.

    return requirement_result(
        category,
        value,
        "no_match_unconfirmed",
        (
            f"No matching ingredient for your "
            f"{description} was found in the "
            "available product information."
        ),
        (
            "Check the package ingredients "
            "and allergy warnings."
        ),
        rule=rule,
    )


# =====================================================
# 10. NUTRIENT DEFINITIONS
# =====================================================

NUTRIENTS = {
    "sugar": ("sugars", "g"),
    "sodium": ("sodium", "mg"),
    "carbohydrates": ("carbohydrates", "g"),
    "fat": ("fat", "g"),
    "saturated fat": ("saturated-fat", "g"),
    "trans fat": ("trans-fat", "g"),
    "protein": ("proteins", "g"),
    "calories": ("energy-kcal", "kcal"),
    "fiber": ("fiber", "g"),
    "potassium": ("potassium", "mg"),
    "phosphorus": ("phosphorus", "mg"),
}


def valid_number(raw):

    if raw is None or isinstance(raw, bool):
        return None

    if not isinstance(raw, (int, float, str)):
        return None

    try:

        number = float(raw)

        if not math.isfinite(number) or number < 0:
            return None

        return number

    except (
        TypeError,
        ValueError,
        OverflowError,
    ):

        return None


def get_nutrient_amount(
    product,
    nutrient,
    basis,
):

    definition = NUTRIENTS.get(
        normalize(nutrient)
    )

    if not definition:
        return None

    key, unit = definition

    nutrition = product.get("nutriments") or {}

    if not isinstance(nutrition, dict):
        return None

    raw = nutrition.get(
        f"{key}_{basis}"
    )

    actual = valid_number(raw)

    if actual is None:
        return None

    # Open Food Facts normalized mass values
    # are reported in grams.

    if unit == "mg":
        actual *= 1000

    if not math.isfinite(actual):
        return None

    return actual


# =====================================================
# 11. PERSONAL NUTRIENT LIMITS
# =====================================================

def check_custom_limit(limit, product):

    if not isinstance(limit, dict):

        return requirement_result(
            "custom_limit",
            str(limit),
            "unsupported",
            "This nutrition limit has an unsupported format.",
            "Review your saved nutrition limit.",
        )

    nutrient = normalize(
        limit.get("nutrient")
    )

    label = nutrient or "Personal nutrient limit"

    definition = NUTRIENTS.get(nutrient)

    basis = normalize(limit.get("basis"))

    if not definition or basis not in (
        "serving",
        "100g",
    ):

        return requirement_result(
            "custom_limit",
            label,
            "unsupported",
            "This nutrient or measurement is unsupported.",
            "Review your nutrition target.",
        )

    _, expected_unit = definition

    if normalize(limit.get("unit")) != expected_unit:

        return requirement_result(
            "custom_limit",
            label,
            "unsupported",
            "The saved measurement unit is unsupported.",
            "Review your nutrition target.",
        )

    minimum_mode = (
        "min" in limit
        and "max" not in limit
    )

    if "min" in limit and "max" in limit:

        return requirement_result(
            "custom_limit",
            label,
            "unsupported",
            "Enter a separate minimum or maximum target.",
            "Review your nutrition target.",
        )

    target = valid_number(
        limit.get(
            "min" if minimum_mode else "max"
        )
    )

    if target is None:

        return requirement_result(
            "custom_limit",
            label,
            "unsupported",
            "A valid nutrition target is required.",
            "Review your saved nutrition target.",
        )

    actual = get_nutrient_amount(
        product,
        nutrient,
        basis,
    )

    if actual is None:

        return requirement_result(
            "custom_limit",
            label,
            "missing",
            f"Sorry! {label} information is unavailable.",
            "Explore another product.",
        )

    basis_text = (
        "per serving"
        if basis == "serving"
        else "per 100 g or 100 ml"
    )

    # Minimum target.

    if minimum_mode:

        if actual < target:

            return requirement_result(
                "custom_limit",
                label,
                "no_match_unconfirmed",
                (
                    f"This product contains {actual:g} "
                    f"{expected_unit} of {label} "
                    f"{basis_text}. Your minimum target "
                    f"is {target:g} {expected_unit}."
                ),
                (
                    "Consider a product with "
                    "a higher amount."
                ),
                match_type="minimum_not_met",
            )

        return requirement_result(
            "custom_limit",
            label,
            "match",
            (
                f"Good news! This product contains "
                f"{actual:g} {expected_unit} of "
                f"{label} {basis_text}, meeting "
                f"your minimum target of "
                f"{target:g} {expected_unit}."
            ),
            "Check the package nutrition label.",
        )

    # Maximum target.

    if actual > target:

        recommendation = (
            f"Consider a product with less {label}."
        )

        if (
            basis == "serving"
            and target > 0
            and actual > 0
        ):

            percentage = math.floor(
                target / actual * 100
            )

            if percentage >= 1:

                recommendation = (
                    f"About {percentage}% of the "
                    "reported serving corresponds "
                    "to your saved nutrient limit. "
                    "Other dietary restrictions "
                    "still apply."
                )

        return requirement_result(
            "custom_limit",
            label,
            "limit_exceeded",
            (
                f"This product contains {actual:g} "
                f"{expected_unit} of {label} "
                f"{basis_text}. Your saved maximum "
                f"is {target:g} {expected_unit}."
            ),
            recommendation,
            match_type="nutrient_limit",
        )

    return requirement_result(
        "custom_limit",
        label,
        "match",
        (
            f"Good news! This product contains "
            f"{actual:g} {expected_unit} of {label} "
            f"{basis_text}, within your saved "
            f"limit of {target:g} {expected_unit}."
        ),
        "Check the package nutrition label.",
    )


# =====================================================
# 12. NUTRITION SUMMARY
# =====================================================

def nutrition_summary(product, nutrients):

    summaries = []

    for item in nutrients:

        nutrient = normalize(item)

        definition = NUTRIENTS.get(nutrient)

        if not definition:
            continue

        _, unit = definition

        amount = get_nutrient_amount(
            product,
            nutrient,
            "serving",
        )

        basis = "per serving"

        if amount is None:

            amount = get_nutrient_amount(
                product,
                nutrient,
                "100g",
            )

            basis = "per 100 g or 100 ml"

        if amount is not None:

            summaries.append(
                f"{nutrient}: {amount:g} {unit} {basis}"
            )

    return "; ".join(summaries)


# =====================================================
# 13. CONDITION-SPECIFIC NUTRITION CHECK
# =====================================================

def check_nutrition_rule(
    profile,
    category,
    value,
    rule,
    product,
):

    nutrients = {
        normalize(item)
        for item in rule.get("nutrients", [])
    }

    minimum_mode = (
        rule.get("evaluation_type")
        == "personal_nutrient_minimum"
    )

    limits = []

    for limit in (
        profile_values(
            profile,
            "custom_limits",
        ) or []
    ):

        if not isinstance(limit, dict):
            continue

        if normalize(
            limit.get("nutrient")
        ) not in nutrients:
            continue

        if minimum_mode:

            if "min" not in limit:
                continue

        elif "max" not in limit:

            continue

        limits.append(limit)

    summary = nutrition_summary(
        product,
        rule.get("nutrients", []),
    )

    if not summary:

        return requirement_result(
            category,
            value,
            "missing",
            (
                "Sorry! Relevant nutrition "
                "information is unavailable."
            ),
            "Explore another product.",
            rule=rule,
        )

    if not limits:

        return requirement_result(
            category,
            value,
            "no_match_unconfirmed",
            (
                f"For your {value} profile, the "
                f"reported nutrition values are: "
                f"{summary}. No personal target "
                "has been entered."
            ),
            (
                "Compare these amounts with "
                "your personal dietary plan."
            ),
            rule=rule,
            match_type="nutrition_guidance",
        )

    checks = [
        check_custom_limit(limit, product)
        for limit in limits
    ]

    reasons = " ".join(
        item["reason"]
        for item in checks
    )

    if any(
        item["status"] == "limit_exceeded"
        for item in checks
    ):

        return requirement_result(
            category,
            value,
            "limit_exceeded",
            reasons,
            (
                "Consider a lower-amount product "
                "or follow your personal portion limits."
            ),
            rule=rule,
            match_type="nutrient_limit",
        )

    if any(
        item["match_type"] == "minimum_not_met"
        for item in checks
    ):

        return requirement_result(
            category,
            value,
            "no_match_unconfirmed",
            reasons,
            (
                "Compare a product with "
                "a higher nutrient amount."
            ),
            rule=rule,
            match_type="minimum_not_met",
        )

    if any(
        item["status"] == "missing"
        for item in checks
    ):

        return requirement_result(
            category,
            value,
            "missing",
            reasons,
            "Explore another product.",
            rule=rule,
        )

    if any(
        item["status"] != "match"
        for item in checks
    ):

        return requirement_result(
            category,
            value,
            "no_match_unconfirmed",
            reasons,
            "Review your saved nutrition targets.",
            rule=rule,
        )

    # Meeting a personal nutrient target does not
    # establish overall medical suitability.

    if category == "health_condition":

        return requirement_result(
            category,
            value,
            "no_match_unconfirmed",
            (
                reasons
                + " Your entered nutrient targets "
                  "are met. Other condition-specific "
                  "requirements may still apply."
            ),
            "Follow your personal dietary plan.",
            rule=rule,
            match_type="nutrition_guidance",
        )

    return requirement_result(
        category,
        value,
        "match",
        reasons,
        "Check the package nutrition label.",
        rule=rule,
    )


# =====================================================
# 14. LACTOSE INTOLERANCE SCREENING
# =====================================================

def check_lactose_intolerance(
    value,
    rule,
    product,
):

    ingredients = clean_ingredient_text(
        product.get("ingredients_text"),
        "lactose intolerance",
    )

    allergens = declared_allergen_text(
        product
    )

    labels = product_labels(product)

    positive_labels = set(
        rule.get("positive_labels", [])
    )

    positive_labels.add(
        "en:lactose-free"
    )

    terms = rule.get(
        "product_terms", []
    )

    ingredient_matches = matched_terms(
        ingredients,
        terms,
    )

    milk_matches = matched_terms(
        allergens,
        [
            "milk",
            "dairy",
            "lactose",
            "whey",
        ],
    )

    # Milk allergens can be present in lactose-free
    # dairy products. Do not confuse lactose
    # intolerance with milk protein allergy.

    if positive_labels & labels:

        return requirement_result(
            "health_condition",
            value,
            "no_match_unconfirmed",
            (
                "The product database reports a "
                "lactose-free label. Check this claim "
                "on the actual package. Lactose-free "
                "does not mean milk-allergen-free."
            ),
            "Verify the lactose-free package label.",
            rule=rule,
            match_type="reported_lactose_free",
        )

    # Check actual ingredient evidence first.

    if ingredient_matches:

        return requirement_result(
            "health_condition",
            value,
            "possible_conflict",
            (
                "This product lists "
                + ", ".join(ingredient_matches)
                + ", which may contain lactose. "
                  "The exact lactose amount is unavailable."
            ),
            (
                "Consider a lactose-free alternative "
                "that also meets your other dietary "
                "requirements."
            ),
            ingredient_matches,
            rule,
            "condition_caution",
        )

    # NEW:
    # Check reported milk allergens even when
    # the ingredient list is incomplete.

    if milk_matches:

        return requirement_result(
            "health_condition",
            value,
            "possible_conflict",
            (
                "The product's allergen information "
                "lists "
                + ", ".join(milk_matches)
                + ". This suggests possible dairy "
                  "content, but does not establish "
                  "the amount of lactose."
            ),
            (
                "Check the lactose content or compare "
                "a lactose-free product that meets "
                "your other dietary requirements."
            ),
            milk_matches,
            rule,
            "condition_caution",
        )

    if ingredient_quality_uncertain(product):

        return requirement_result(
            "health_condition",
            value,
            "missing",
            (
                "Sorry! Complete ingredient "
                "information is unavailable."
            ),
            "Check the package or explore another product.",
            rule=rule,
        )

    return requirement_result(
        "health_condition",
        value,
        "no_match_unconfirmed",
        (
            "No obvious lactose-containing ingredient "
            "was found in the available information."
        ),
        (
            "Check the package lactose information "
            "and your personal tolerance."
        ),
        rule=rule,
    )


# =====================================================
# 15. OTHER CONDITION INGREDIENT CHECKS
# =====================================================

def check_condition_ingredients(
    value,
    rule,
    product,
):

    condition = normalize(value)

    if condition == "lactose intolerance":

        return check_lactose_intolerance(
            value,
            rule,
            product,
        )

    ingredients = clean_ingredient_text(
        product.get("ingredients_text"),
        value,
    )

    matches = matched_terms(
        ingredients,
        rule.get("product_terms", []),
    )

    # Preserve known cautions even when the
    # remaining ingredient information is incomplete.

    if matches:

        if condition == "hyperthyroidism":

            reason = (
                "This product lists "
                + ", ".join(matches)
                + ", which may contribute iodine."
            )

            recommendation = (
                "Check your individual iodine restrictions."
            )

        elif condition == "acid reflux":

            reason = (
                "This product lists "
                + ", ".join(matches)
                + ", which may trigger reflux symptoms "
                  "in some people."
            )

            recommendation = (
                "Consider another product if these "
                "are your personal triggers."
            )

        else:

            reason = (
                "This product lists "
                + ", ".join(matches)
                + ", which may cause digestive symptoms "
                  "in some people."
            )

            recommendation = (
                "Consider your known personal triggers."
            )

        return requirement_result(
            "health_condition",
            value,
            "possible_conflict",
            reason,
            recommendation,
            matches,
            rule,
            "condition_caution",
        )

    if ingredient_quality_uncertain(product):

        return requirement_result(
            "health_condition",
            value,
            "missing",
            (
                "Sorry! Complete ingredient "
                "information is unavailable."
            ),
            "Explore another product.",
            rule=rule,
        )

    return requirement_result(
        "health_condition",
        value,
        "no_match_unconfirmed",
        (
            f"No listed ingredient matched the "
            f"current screening terms for {value}."
        ),
        "Follow your individual dietary plan.",
        rule=rule,
    )


# =====================================================
# 16. HEALTH CONDITION ROUTER
# =====================================================

def check_condition(
    value,
    product,
    profile=None,
):

    condition = normalize(value)

    if condition == "celiac disease":

        return check_ingredient_requirement(
            "celiac",
            condition,
            product,
        )

    rule = find_rule(
        "health_condition",
        condition,
    )

    if not rule:

        return requirement_result(
            "health_condition",
            value,
            "unsupported",
            f"Sorry! A check for {value} is unavailable.",
            "Follow your personal dietary restrictions.",
        )

    evaluation_type = rule.get(
        "evaluation_type"
    )

    if evaluation_type == "ingredient_caution":

        return check_condition_ingredients(
            value,
            rule,
            product,
        )

    if evaluation_type == "personal_nutrient_limits":

        return check_nutrition_rule(
            profile or {},
            "health_condition",
            value,
            rule,
            product,
        )

    return requirement_result(
        "health_condition",
        value,
        "no_match_unconfirmed",
        rule.get(
            "explanation",
            "Individual dietary guidance is required.",
        ),
        rule.get(
            "recommendation",
            "Follow your personal dietary plan.",
        ),
        rule=rule,
    )


# =====================================================
# 17. DIETARY PREFERENCE SCREENING
# =====================================================

AMBIGUOUS_INGREDIENTS = [
    "natural flavor",
    "natural flavors",
    "enzymes",
    "rennet",
    "glycerin",
    "glycerol",
    "mono and diglycerides",
]


def check_dietary_preference(
    value,
    product,
    profile=None,
):

    preference = normalize(value)

    rule = find_rule(
        "dietary_preference",
        preference,
    )

    if not rule:

        return requirement_result(
            "dietary_preference",
            value,
            "unsupported",
            f"Sorry! A check for {value} is unavailable.",
            "Review the package ingredients.",
        )

    evaluation_type = rule.get(
        "evaluation_type"
    )

    if evaluation_type in (
        "personal_nutrient_limits",
        "personal_nutrient_minimum",
    ):

        return check_nutrition_rule(
            profile or {},
            "dietary_preference",
            value,
            rule,
            product,
        )

    ingredients = clean_ingredient_text(
        product.get("ingredients_text"),
        preference,
    )

    allergens = declared_allergen_text(
        product
    )

    labels = product_labels(product)

    analysis = analysis_labels(product)

    positive_labels = set(
        rule.get("positive_labels", [])
    )

    negative_labels = set(
        rule.get("negative_labels", [])
    )

    negative_labels.update({
        f"en:non-{preference}",
        f"en:not-{preference}",
    })

    terms = rule.get(
        "product_terms", []
    )

    matches = matched_terms(
        ingredients,
        terms,
    )

    # Declared allergens can also provide relevant
    # evidence for dietary preferences.

    if preference in (
        "vegan",
        "vegetarian",
        "dairy-free",
        "gluten-free",
    ):

        matches = unique(
            matches
            + matched_terms(
                allergens,
                terms,
            )
        )

    if negative_labels & (labels | analysis):

        return requirement_result(
            "dietary_preference",
            value,
            "conflict",
            (
                f"The product database identifies "
                f"this product as not {preference}."
            ),
            "Choose another product.",
            rule=rule,
            match_type="dietary_label",
        )

    if matches:

        return requirement_result(
            "dietary_preference",
            value,
            "possible_conflict",
            (
                "The product information lists "
                + ", ".join(matches)
                + f", which may not match your "
                  f"{preference} preference."
            ),
            "Consider another product.",
            matches,
            rule,
            "ingredient_match",
        )

    # A reported dietary label can be displayed
    # separately from ingredient completeness.
    # It is not independent certification.

    if positive_labels & labels:

        reason = (
            f"Good news! The product database "
            f"reports a {preference}-compatible label."
        )

        if ingredient_quality_uncertain(product):

            reason += (
                " The ingredient list may be incomplete."
            )

        return requirement_result(
            "dietary_preference",
            value,
            "match",
            reason,
            "Check the reported label on the package.",
            rule=rule,
            match_type="reported_dietary_label",
        )

    if ingredient_quality_uncertain(product):

        return requirement_result(
            "dietary_preference",
            value,
            "missing",
            (
                "Sorry! Complete ingredient "
                "information is unavailable."
            ),
            "Explore another product.",
            rule=rule,
        )

    if preference in (
        "halal",
        "kosher",
    ):

        return requirement_result(
            "dietary_preference",
            value,
            "no_match_unconfirmed",
            (
                f"Sorry! {value} certification "
                "information is unavailable."
            ),
            "Check the package certification.",
            rule=rule,
        )

    ambiguous = matched_terms(
        ingredients,
        AMBIGUOUS_INGREDIENTS,
    )

    if ambiguous and preference in (
        "vegetarian",
        "vegan",
    ):

        return requirement_result(
            "dietary_preference",
            value,
            "no_match_unconfirmed",
            (
                "The source of these ingredients "
                "is unclear: "
                + ", ".join(ambiguous)
                + "."
            ),
            "Check the manufacturer's dietary label.",
            rule=rule,
        )

    return requirement_result(
        "dietary_preference",
        value,
        "no_match_unconfirmed",
        (
            f"No obvious ingredient conflict with "
            f"your {preference} preference was found."
        ),
        "Check the package dietary label.",
        rule=rule,
    )


# =====================================================
# 18. DOCTOR RESTRICTIONS
# =====================================================

def check_doctor_restriction(
    value,
    product,
):

    text = str(value or "").strip()

    match = re.fullmatch(
        r"(?:avoid|no)\s+([a-zA-Z -]+)",
        text,
        flags=re.IGNORECASE,
    )

    if match:

        ingredient = match.group(1).strip()

        return check_ingredient_requirement(
            "doctor_restriction",
            ingredient,
            product,
        )

    return requirement_result(
        "doctor_restriction",
        value,
        "unsupported",
        (
            "This restriction requires a specific "
            "ingredient or numerical nutrient limit."
        ),
        "Follow your doctor's dietary instructions.",
    )


# =====================================================
# 19. EVALUATE EVERY PROFILE REQUIREMENT
# =====================================================

def evaluate_requirements(
    profile,
    product,
):

    results = []

    for allergy in (
        profile_values(profile, "allergies") or []
    ):

        results.append(
            check_ingredient_requirement(
                "food_allergy",
                allergy,
                product,
            )
        )

    for condition in (
        profile_values(profile, "conditions") or []
    ):

        results.append(
            check_condition(
                condition,
                product,
                profile,
            )
        )

    for preference in (
        profile_values(
            profile,
            "dietary_preferences",
        ) or []
    ):

        results.append(
            check_dietary_preference(
                preference,
                product,
                profile,
            )
        )

    for restriction in (
        profile_values(
            profile,
            "doctor_restrictions",
        ) or []
    ):

        results.append(
            check_doctor_restriction(
                restriction,
                product,
            )
        )

    for limit in (
        profile_values(
            profile,
            "custom_limits",
        ) or []
    ):

        results.append(
            check_custom_limit(
                limit,
                product,
            )
        )

    for medication in (
        profile_values(
            profile,
            "medications",
        ) or []
    ):

        results.append(
            requirement_result(
                "medication",
                medication,
                "unsupported",
                (
                    "Sorry! Food interaction checks "
                    f"for {medication} are unavailable."
                ),
                "Follow your pharmacist's guidance.",
            )
        )

    return results


# =====================================================
# 20. COMPATIBILITY HELPERS
# =====================================================

def count_requirements(profile):

    return sum(
        len(
            profile_values(profile, field) or []
        )
        for field in (
            "allergies",
            "conditions",
            "medications",
            "dietary_preferences",
            "doctor_restrictions",
            "custom_limits",
        )
    )


def get_unsupported_requirements(profile):

    results = evaluate_requirements(
        profile,
        {},
    )

    return [
        {
            "type": item["type"],
            "value": item["value"],
            "reason": item["reason"],
        }
        for item in results
        if item["status"] == "unsupported"
    ]


def is_condition_caution(item):

    return (
        item.get("match_type")
        == "condition_caution"
    )


def is_incomplete(item):

    return (
        item.get("status") in (
            "missing",
            "unsupported",
            "no_match_unconfirmed",
        )
        and item.get("match_type")
        != "minimum_not_met"
    )


# =====================================================
# 21. MAIN PERSONALIZED ASSESSMENT
# =====================================================

def assess(profile, product):

    checks = evaluate_requirements(
        profile,
        product,
    )

    missing = get_missing_information(
        product
    )

    conflicts = [
        item
        for item in checks
        if item["status"] in (
            "conflict",
            "possible_conflict",
        )
        and not is_condition_caution(item)
    ]

    condition_cautions = [
        item
        for item in checks
        if is_condition_caution(item)
    ]

    limits_exceeded = [
        item
        for item in checks
        if item["status"] == "limit_exceeded"
    ]

    minimum_not_met = [
        item
        for item in checks
        if item.get("match_type")
        == "minimum_not_met"
    ]

    incomplete = [
        item
        for item in checks
        if is_incomplete(item)
    ]

    unsupported = [
        {
            "type": item["type"],
            "value": item["value"],
            "reason": item["reason"],
        }
        for item in checks
        if item["status"] == "unsupported"
    ]

    strong_conflicts = [
        item
        for item in conflicts
        if item["status"] == "conflict"
    ]

    ingredient_checks_required = any(
        item["type"] in (
            "food_allergy",
            "celiac",
            "doctor_restriction",
        )
        or (
            item["type"] == "dietary_preference"
            and normalize(item["value"]) not in (
                "low sugar",
                "low sodium",
                "low fat",
                "high protein",
            )
        )
        for item in checks
    )

    uncertain_ingredients = (
        ingredient_checks_required
        and ingredient_quality_uncertain(product)
    )

    triggers = []

    for item in conflicts:

        triggers.append({
            "type": item["type"],
            "value": item["value"],
            "rule_id": item["rule_id"],
            "matched_terms": item["matched_terms"],
            "match_type": item["match_type"],

            "severity": (
                "strong"
                if item["status"] == "conflict"
                else "possible"
            ),

            "display_title": "Profile conflict",
            "reason": item["reason"],
            "recommendation": item["recommendation"],
            "source_title": item["source_title"],
            "source_url": item["source_url"],
            "rule_status": item["rule_status"],
        })

    # -------------------------------------------------
    # A. REPORTED ALLERGY OR DIETARY CONFLICT
    # -------------------------------------------------

    if strong_conflicts:

        assessment = CONFLICT

        display_title = (
            "Sorry! This product doesn't match your profile."
        )

        confidence = "Medium"

        recommendation = (
            "Choose another product and check the package."
        )

    # -------------------------------------------------
    # B. POSSIBLE INGREDIENT CONFLICT
    # -------------------------------------------------

    elif conflicts:

        assessment = CONFLICT

        display_title = (
            "Sorry! This product may not match your profile."
        )

        confidence = "Low"

        recommendation = (
            "Choose another product or verify "
            "the detected ingredient."
        )

    # -------------------------------------------------
    # C. NO PROFILE REQUIREMENTS
    # -------------------------------------------------

    elif not checks:

        assessment = UNKNOWN

        display_title = (
            "Add your food requirements first."
        )

        confidence = "Low"

        recommendation = (
            "Add your allergies or dietary preferences."
        )

    # -------------------------------------------------
    # D. CONDITION-SPECIFIC CAUTION
    # -------------------------------------------------

    elif condition_cautions:

        assessment = CAUTION

        first = condition_cautions[0]

        rule = find_rule(
            "health_condition",
            first["value"],
        )

        display_title = (
            rule.get("display_title")
            if rule
            else "Be careful with this product."
        )

        confidence = "Low"

        recommendation = first["recommendation"]

        if incomplete or uncertain_ingredients:

            recommendation += (
                " Other profile checks remain incomplete."
            )

    # -------------------------------------------------
    # G. NUTRIENT MAXIMUM EXCEEDED
    # -------------------------------------------------

    elif limits_exceeded:

        assessment = CAUTION

        display_title = (
            "Too much " + normalize(limits_exceeded[0]["value"]) + " for your goal." if len(limits_exceeded) == 1 and limits_exceeded[0]["type"] == "custom_limit" else "Your nutrition limits are exceeded."
        )

        confidence = "Medium"

        recommendation = (
            "Review the individual nutrient comparisons "
            "or choose another product."
        )

        if len(limits_exceeded) == 1:

            recommendation = (
                limits_exceeded[0]["recommendation"]
            )

    # -------------------------------------------------
    # H. MINIMUM TARGET NOT MET
    # -------------------------------------------------

    elif minimum_not_met:

        assessment = CAUTION

        display_title = (
            "This product doesn't meet your nutrition target."
        )

        confidence = "Medium"

        recommendation = (
            minimum_not_met[0]["recommendation"]
        )

    # -------------------------------------------------
    # E. MISSING OR INCOMPLETE INFORMATION
    # -------------------------------------------------

    elif (
        uncertain_ingredients
        or any(
            item["status"] == "missing"
            for item in checks
        )
    ):

        assessment = UNKNOWN

        display_title = (
            "Sorry! Not enough product information is available."
        )

        confidence = "Low"

        recommendation = (
            "Check the package or explore another product."
        )

    # -------------------------------------------------
    # F. UNRESOLVED PROFILE REQUIREMENTS
    # -------------------------------------------------

    elif incomplete:

        assessment = UNKNOWN

        display_title = (
            "Sorry! Some profile checks are incomplete."
        )

        confidence = "Low"

        recommendation = (
            "Review the individual results below."
        )

    # -------------------------------------------------
    # I. COMPLETED CHECKS MATCH
    # -------------------------------------------------

    else:

        assessment = GOOD

        display_title = (
            "Good news! This product matches "
            "your checked requirements."
        )

        confidence = "Medium"

        recommendation = (
            "Check the information on the package."
        )

    # -------------------------------------------------
    # PERSONALIZED EXPLANATION
    # -------------------------------------------------

    relevant = conflicts + condition_cautions + limits_exceeded + minimum_not_met
    has_incomplete = bool(incomplete or uncertain_ingredients)
    if relevant:
        explanation = relevant[0]["reason"]
        if len(relevant) > 1:
            explanation += " Other dietary concerns also apply."
        if has_incomplete:
            explanation += " Other checks remain incomplete."
    elif has_incomplete:
        explanation = "Some requirements could not be fully checked."
    elif checks:
        explanation = "Your checked requirements match the reported product information."
    else:
        explanation = "No personal food requirements were entered."

    reviewed_count = sum(
        item["rule_status"] == "verified"
        for item in checks
    )

    return {
        "assessment": assessment,
        "display_title": display_title,
        "confidence": confidence,
        "explanation": explanation,
        "recommendation": recommendation,
        "triggers": triggers,
        "missing_information": missing,
        "unsupported_requirements": unsupported,
        "requirement_results": checks,
        "has_incomplete_checks": has_incomplete,

        "rules_applied": unique([
            item["rule_id"]
            for item in (
                conflicts
                + condition_cautions
                + limits_exceeded
            )
            if item["rule_id"]
        ]),

        "rules_evaluated": unique([
            item["rule_id"]
            for item in checks
            if item["rule_id"]
            and item["rule_status"] == "verified"
        ]),

        "assessment_coverage": {
            "total_requirements": len(checks),

            "requirements_with_reviewed_rules": (
                reviewed_count
            ),

            "unsupported_requirements": (
                len(unsupported)
            ),

            "detected_conflicts": len(conflicts),
        },

        "disclaimer": DISCLAIMER,
    }


# =====================================================
# 22. FAMILY ASSESSMENT
# =====================================================

def assess_family(members, product):

    if not members:

        raise ValueError(
            "Select at least one family member."
        )

    if len(members) > 10:

        raise ValueError(
            "Select no more than 10 family members."
        )

    results = []

    for member in members:

        if profile_values(
            member,
            "consent_accepted",
        ) is not True:

            raise ValueError(
                "Consent is required for every profile."
            )

        outcome = assess(
            member,
            product,
        )

        results.append({
            "member_id": profile_values(
                member,
                "id",
            ),

            "member_name": profile_values(
                member,
                "name",
            ),

            "relationship": profile_values(
                member,
                "relationship",
            ),

            **outcome,
        })

    overall = max(
        (
            result["assessment"]
            for result in results
        ),
        key=lambda value: ORDER[value],
    )

    concern_count = sum(
        result["assessment"] == CONFLICT
        for result in results
    )

    incomplete_count = sum(
        result["assessment"] == UNKNOWN
        or result.get("has_incomplete_checks", False)
        or any(
            is_incomplete(item)
            for item in result["requirement_results"]
        )
        for result in results
    )

    caution_count = sum(
        any(item["status"] == "limit_exceeded" or item.get("match_type") in ("condition_caution", "minimum_not_met") for item in result["requirement_results"])
        for result in results
    )
    sugar_count = sum(
        any(item["type"] == "custom_limit" and normalize(item["value"]) == "sugar" and item["status"] == "limit_exceeded" for item in result["requirement_results"])
        for result in results
    )

    # Single person.

    if len(results) == 1:

        display_title = results[0]["display_title"]

        explanation = results[0]["explanation"]

        recommendation = results[0]["recommendation"]

    # Family conflict.

    elif concern_count:

        overall = CONFLICT

        display_title = (
            "Sorry! This product doesn't match "
            "everyone's profile."
        )

        explanation = (
            f"Ingredient or dietary conflicts were "
            f"detected for {concern_count} of "
            f"{len(results)} selected family members."
        )

        recommendation = (
            "Compare other products for your family."
        )

    elif caution_count:
        overall = CAUTION
        display_title = "Consider another product for your family."
        if sugar_count == len(results):
            explanation = f"All {len(results)} members exceed their saved sugar limits."
        else:
            explanation = f"{caution_count} of {len(results)} members have dietary or nutrition cautions."
        recommendation = "Compare better-matching products."

    elif incomplete_count:
        overall = UNKNOWN
        display_title = "Sorry! Some family checks are incomplete."
        explanation = f"{incomplete_count} of {len(results)} members have unresolved requirements."
        recommendation = "Review individual results."

    # Completed family checks.

    else:

        overall = GOOD

        display_title = (
            "Good news! This product matches "
            "your family's checked requirements."
        )

        explanation = (
            "No conflicts were found among "
            "the completed profile checks."
        )

        recommendation = (
            "Check the information on the package."
        )

    if len(results) > 1 and overall in (CONFLICT, CAUTION):
        if concern_count and caution_count:
            explanation += f" {caution_count} member(s) also have dietary or nutrition cautions."
        if incomplete_count:
            explanation += f" {incomplete_count} member(s) also have incomplete checks."

    return {
        "product": product,
        "overall_assessment": overall,
        "display_title": display_title,
        "family_results": results,
        "selected_count": len(results),
        "concern_count": concern_count,
        "incomplete_count": incomplete_count,
        "caution_count": caution_count,
        "explanation": explanation,
        "recommendation": recommendation,
        "disclaimer": DISCLAIMER,
    }
