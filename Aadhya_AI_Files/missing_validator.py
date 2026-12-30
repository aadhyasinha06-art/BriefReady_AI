def validate_missing_decisions(result):

    errors = []
    warnings = []
    seen_decisions = set()

    if not result.missing_decisions:
        return {
            "valid": True,
            "errors": [],
            "warnings": []
        }

    for index, item in enumerate(
        result.missing_decisions, start=1
    ):

        # Check required fields
        required_fields = {
            "decision": item.decision,
            "reason": item.reason,
            "impact": item.impact,
            "clarification_question": item.clarification_question
        }

        for field_name, value in required_fields.items():

            if not value or not value.strip():
                errors.append(
                    f"Item {index}: {field_name} is empty."
                )

        # Normalize decision for duplicate checking
        normalized_decision = " ".join(
            item.decision.casefold().split()
        )

        if normalized_decision in seen_decisions:
            warnings.append(
                f"Item {index}: Duplicate decision detected - "
                f"{item.decision}"
            )

        else:
            seen_decisions.add(normalized_decision)

        # Check question format
        if (
            item.clarification_question
            and not item.clarification_question.strip().endswith("?")
        ):
            warnings.append(
                f"Item {index}: Clarification question "
                "does not end with a question mark."
            )

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }