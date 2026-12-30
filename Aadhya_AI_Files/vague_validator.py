
import re


def normalize_text(text):
    text = text.casefold().strip()
    text = re.sub(r"\s+", " ", text)
    return text


def validate_vague_phrases(result, original_request):

    errors = []
    warnings = []

    original_text = normalize_text(original_request)
    seen_phrases = set()

    for item in result.vague_phrases:

        phrase = normalize_text(item.phrase)
        evidence = normalize_text(item.evidence)

        # Check empty phrase
        if not phrase:
            errors.append("Empty vague phrase detected.")
            continue

        # Check empty evidence
        if not evidence:
            errors.append(
                f"Evidence missing for phrase: {item.phrase}"
            )

        # Check phrase exists in original request
        elif phrase not in original_text:
            errors.append(
                f"Phrase does not match original request: {item.phrase}"
            )

        # Check evidence exists in original request
        if evidence and evidence not in original_text:
            errors.append(
                f"Evidence does not match original request: {item.phrase}"
            )

        # Check duplicates
        if phrase in seen_phrases:
            warnings.append(
                f"Duplicate vague phrase: {item.phrase}"
            )

        seen_phrases.add(phrase)

        # Check clarification question
        if not item.clarification_question.strip():
            warnings.append(
                f"Clarification question missing: {item.phrase}"
            )

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }
