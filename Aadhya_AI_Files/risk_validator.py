
def validate_scope_risks(result, original_request):

    errors = []
    warnings = []

    valid_severities = {"low", "medium", "high"}
    seen_risks = set()

    original_text = " ".join(
        original_request.casefold().split()
    )

    for index, risk in enumerate(result.risks, start=1):

        # Check required fields
        required_fields = {
            "risk": risk.risk,
            "severity": risk.severity,
            "impact": risk.impact,
            "recommended_action": risk.recommended_action
        }

        for field_name, value in required_fields.items():

            if not value or not value.strip():
                errors.append(
                    f"Risk {index}: {field_name} cannot be empty."
                )

        # Validate severity
        if risk.severity.casefold() not in valid_severities:
            errors.append(
                f"Risk {index}: Invalid severity '{risk.severity}'."
            )

        # Validate evidence
        if risk.evidence:
            normalized_evidence = " ".join(
                risk.evidence.casefold().split()
            )

            if normalized_evidence not in original_text:
                errors.append(
                    f"Risk {index}: Evidence not found in original request."
                )

        # Check duplicate risks
        normalized_risk = " ".join(
            risk.risk.casefold().split()
        )

        if normalized_risk in seen_risks:
            warnings.append(
                f"Risk {index}: Duplicate risk detected."
            )

        seen_risks.add(normalized_risk)

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }
