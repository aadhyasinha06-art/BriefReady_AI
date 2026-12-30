
from analyzer import analyze_request
from test_requests import TEST_CASES
from evidence_validator import validate_evidence


def print_section(title):
    print("\n" + "=" * 60)
    print(title)
    print("=" * 60)


def print_requirements(title, requirements):
    print(f"\n{title} ({len(requirements)}):")

    if not requirements:
        print("  No requirements found.")
        return

    for index, item in enumerate(requirements, start=1):
        print(f"\n  {index}. {item.requirement}")
        print(f"     Evidence: {item.evidence or 'Not mentioned'}")
        print(f"     Reason: {item.reason}")


def run_all_tests():

    results = []

    for test_name, client_request in TEST_CASES.items():

        print_section(f"TEST CASE: {test_name.upper()}")

        try:
            # Step 1: Analyze client request
            result = analyze_request(client_request)

            # Step 2: Display classification
            classification = result.requirement_classification

            print_requirements(
                "CONFIRMED",
                classification.confirmed
            )

            print_requirements(
                "UNCLEAR",
                classification.unclear
            )

            print_requirements(
                "MISSING",
                classification.missing
            )

            # Step 3: Validate evidence
            validation = validate_evidence(
                result,
                client_request
            )

            print_section("EVIDENCE VALIDATION")

            print("Valid:", validation["valid"])

            if validation["errors"]:
                print("\nERRORS:")
                for error in validation["errors"]:
                    print("-", error)

            if validation["warnings"]:
                print("\nWARNINGS:")
                for warning in validation["warnings"]:
                    print("-", warning)

            if not validation["errors"] and not validation["warnings"]:
                print("All evidence checks passed!")

            results.append({
                "test": test_name,
                "status": "PASSED" if validation["valid"] else "FAILED",
                "errors": len(validation["errors"]),
                "warnings": len(validation["warnings"])
            })

        except Exception as error:

            print("\nTEST EXECUTION ERROR:")
            print(error)

            results.append({
                "test": test_name,
                "status": "ERROR",
                "errors": 0,
                "warnings": 0
            })

    # Step 4: Final summary
    print_section("FINAL TEST SUMMARY")

    for result in results:
        print(
            f"{result['test'].upper():20} | "
            f"{result['status']:8} | "
            f"Errors: {result['errors']} | "
            f"Warnings: {result['warnings']}"
        )

    passed = sum(
        1 for result in results
        if result["status"] == "PASSED"
    )

    failed = sum(
        1 for result in results
        if result["status"] == "FAILED"
    )

    errors = sum(
        1 for result in results
        if result["status"] == "ERROR"
    )

    print("\nTotal tests:", len(results))
    print("Passed:", passed)
    print("Failed:", failed)
    print("Execution errors:", errors)

    print("\nALL TEST CASES PROCESSED!")


if __name__ == "__main__":
    run_all_tests()
