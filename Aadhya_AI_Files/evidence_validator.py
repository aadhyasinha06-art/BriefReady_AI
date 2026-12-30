
import re


def normalize_text(text):
    """
    Normalize text for evidence comparison.
    Handles uppercase/lowercase and extra whitespace.
    """
    text = text.casefold().strip()
    text = re.sub(r"\s+", " ", text)
    return text


def validate_evidence(analysis, original_request):

    errors = []
    warnings = []

    original_text = normalize_text(original_request)

    categories = {
        "confirmed": analysis.requirement_classification.confirmed,
        "unclear": analysis.requirement_classification.unclear,
        "missing": analysis.requirement_classification.missing
    }

    seen_requirements = set()

    for category, requirements in categories.items():

        for item in requirements:

            requirement_name = normalize_text(item.requirement)
            evidence = normalize_text(item.evidence)

            # 1. Empty requirement check
            if not requirement_name:
                errors.append(
                    f"{category}: Empty requirement found."
                )
                continue

            # 2. Duplicate requirement check
            if requirement_name in seen_requirements:
                warnings.append(
                    f"Duplicate requirement: {item.requirement}"
                )

            seen_requirements.add(requirement_name)

            # 3. Confirmed and unclear evidence check
            if category in ["confirmed", "unclear"]:

                if not evidence:
                    errors.append(
                        f"{category}: Evidence missing for "
                        f"'{item.requirement}'"
                    )

                elif evidence not in original_text:
                    errors.append(
                        f"{category}: Evidence does not match "
                        f"original request for '{item.requirement}'. "
                        f"Received: {item.evidence!r}"
                    )

            # 4. Missing evidence check
            elif category == "missing":

                if evidence and evidence not in original_text:
                    errors.append(
                        f"missing: Evidence does not match "
                        f"original request for '{item.requirement}'. "
                        f"Received: {item.evidence!r}"
                    )

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }
