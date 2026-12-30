
def validate_scope_boundaries(result, original_request):

    errors = []
    warnings = []

    original_text = " ".join(
        original_request.casefold().split()
    )

    categories = {
        "In Scope": result.in_scope,
        "Out of Scope": result.out_of_scope,
        "Not Yet Defined": result.not_yet_defined
    }

    seen_items = {}

    for category, items in categories.items():

        for index, item in enumerate(items, start=1):

            item_name = item.item.strip()
            evidence = item.evidence.strip()
            reason = item.reason.strip()

            # Check required fields
            if not item_name:
                errors.append(
                    f"{category} item {index}: Item cannot be empty."
                )

            if not reason:
                errors.append(
                    f"{category} item {index}: Reason cannot be empty."
                )

            # Evidence validation
            if evidence:

                normalized_evidence = " ".join(
                    evidence.casefold().split()
                )

                if normalized_evidence not in original_text:
                    errors.append(
                        f"{category} item {index}: "
                        "Evidence not found in original request."
                    )

            # Duplicate item validation
            normalized_item = " ".join(
                item_name.casefold().split()
            )

            if normalized_item:

                if normalized_item in seen_items:

                    previous_category = seen_items[normalized_item]

                    if previous_category == category:
                        warnings.append(
                            f"{category} item {index}: "
                            "Duplicate scope item detected."
                        )

                    else:
                        errors.append(
                            f"{category} item {index}: "
                            f"Item also appears in {previous_category}."
                        )

                else:
                    seen_items[normalized_item] = category

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "warnings": warnings
    }
