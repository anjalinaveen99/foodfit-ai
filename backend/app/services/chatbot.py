"""FoodFit Buddy: rule-based food-label education, not a generative model."""
import re


def normalize_question(message: str) -> str:
    return re.sub(r'\s+', ' ', message.lower().strip())


def chatbot_reply(message: str, assessment: dict) -> dict:
    question = normalize_question(message)
    product = assessment.get('product') or {}
    name = product.get('product_name') or 'this product'
    result = str(assessment.get('assessment') or '').lower()
    triggers = [t for t in (assessment.get('triggers') or []) if isinstance(t, dict)]
    checks = [t for t in (assessment.get('requirement_results') or []) if isinstance(t, dict)]
    missing = bool(assessment.get('missing_information') or assessment.get('unsupported_requirements')) or any(t.get('status') in ('missing', 'unsupported', 'no_match_unconfirmed') for t in checks)
    allergies = list(dict.fromkeys(str(t['value']) for t in triggers if t.get('type') == 'food_allergy' and t.get('value')))
    names = list(dict.fromkeys(str(t['value']) for t in triggers if t.get('value')))
    allergy_names = ', '.join(allergies)
    suffix = ' Some checks are incomplete.' if missing else ''

    def reply(text):
        return {'reply': text}

    def summary():
        if allergies:
            return f'Avoid {name} if you are allergic to {allergy_names}. Your scan found an allergy concern.' + suffix
        if result == 'potential concern':
            return f'{name} may not match your needs' + (f': {", ".join(names)}.' if names else '.') + ' Check the label before choosing it.' + suffix
        if result == 'consume with caution':
            return f'Be careful with {name}.' + (f' Check your {", ".join(names)} requirements.' if names else ' It may not meet all your saved goals.') + suffix
        if result == 'suitable based on available information' and not missing:
            return f'{name} matches the needs we checked. Always check the package label.'
        return f'We could not check all your needs for {name}. Check the package label.'

    if re.fullmatch(r'(hi|hello|hey|good morning|good evening)[!. ]*', question):
        return reply(f'Hi! I am FoodFit Buddy. Ask me about your latest scan: {name}.')
    if re.search(r'\b(alternatives?|instead|replace|substitute|similar products?)\b', question):
        return reply('Tap Find Better Alternatives on your results page. Compare similar foods and check their labels for your allergens and other needs.')
    if re.search(r'\b(missing|unknown|incomplete|data|information)\b', question):
        return reply('Some label or profile checks are incomplete. Open the scan details to see what is missing.' if missing else 'No missing information was reported in this scan. The package label may still have more details.')
    if 'confidence' in question:
        return reply('Confidence tells you how much we can rely on the information used for this scan. It does not tell you whether a food is safe to eat.')
    if re.search(r'\b(allerg\w*|ingredients?|milk|soy|peanuts?|gluten|wheat|eggs?|sesame|nuts?|fish|shellfish)\b', question):
        if allergies:
            return reply(f'Your latest scan ({name}) found an allergy concern: {allergy_names}. Avoid it if you are allergic to these; check the package for other allergens.' + suffix)
        return reply(f'Your latest scan ({name}) did not report a matching allergy concern. That does not mean it is allergen-free. Check the package label.')
    if re.search(r'\b(sugar|sodium|salt|fat|protein|fiber|calories|carbs|nutrition|goals?)\b', question):
        return reply(f'Open the details for your latest scan ({name}) to compare nutrition with your saved goals. ' + summary())
    if re.search(r'\b(why|reason|flagged|concern|match|assessment|result|mean|eat|safe|choose|explain)\b', question):
        return reply(summary())
    return reply(f'I can explain your latest scan ({name}). Ask why it matches your needs, what allergy concerns were found, or how to find alternatives.')
