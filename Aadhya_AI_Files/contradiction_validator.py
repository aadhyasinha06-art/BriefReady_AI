
def validate_contradiction_dependencies(result, original_request):

    errors = []
    warnings = []

    original_text = " ".join(
        original_request.casefold().split()
    )

    # Validate contradictions
    seen_contradictions = set()

    for index, item in enumerate(result.contradictions, start=1):

        required_fields = {
            "issue": item.issue,
            "evidence_1": item.evidence_1,
            "evidence_2": item.evidence_2,
            "explanation": item.explanation,
            "clarification_question": item.clarification_question
        }

        for field_name, value in required_fields.items():

            if not value or not value.strip():
                errors.append(
                    f"Contradiction {index}: {field_name} cannot be empty."
                )

        # Verify both evidence statements
        for field_name, evidence in [
            ("evidence_1", item.evidence_1),
            ("evidence_2", item.evidence_2)
        ]:

            normalized_evidence = " ".join(
                evidence.casefold().split()
            )

            if normalized_evidence and normalized_evidence not in original_text:
                errors.append(
                    f"Contradiction {index}: {field_name} not found in original request."
                )

        # Check duplicate contradictions
        normalized_issue = " ".join(
            item.issue.casefold().split()
        )

        if normalized_issue in seen_contradictions:
            warnings.append(
                f"Contradiction {index}: Duplicate issue detected."
            )

        seen_contradictions.add(normalized_issue)

    # Validate dependencies
    seen_dependencies = set()

    for index, item in enumerate(result.dependencies, start=1):

        required_fields = {
            "dependency": item.dependency,
            "related_requirement": item.related_requirement,
            "reason": item.reason,
            "impact": item.impact
        }

        for field_name, value in required_fields.items():

            if not value or not value.strip():
                errors.append(
                    f"Dependency {index}: {field_name} cannot be empty."
                )

        # Evidence can be empty for implied dependencies
        if item.evidence:

            normalized_evidence = " ".join(
                item.evidence.casefold().split()
            )

            if normalized_evidence not in original_text:
                errors.append(
                    f"Dependency {index}: Evidence not found in original request."
                )

        # Check duplicate dependencies
        normalized_dependency = " ".join(
            item.dependency.casefold().split()
        )

        if normalized_dependency in seen_dependencies:
            warnings.append(
                f"Dependency {index}: Duplicate dependency detected."
            )

        seen_dependencies.add(normalized_dependency)

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }
