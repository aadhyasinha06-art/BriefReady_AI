from missing_detector import detect_missing_decisions
from missing_validator import validate_missing_decisions


test_cases = {
    "ECOMMERCE_WEBSITE": """
    Build an e-commerce website for my clothing brand.
    It should include a product catalogue and shopping cart.
    The website should have a homepage and contact page.
    """
}


passed = 0
failed = 0


for test_name, client_request in test_cases.items():

    print("\n" + "=" * 60)
    print(f"TEST CASE: {test_name}")
    print("=" * 60)

    try:
        result = detect_missing_decisions(client_request)

        print("\nMISSING DECISIONS:\n")

        if not result.missing_decisions:
            print("No important missing decisions detected.")

        for index, item in enumerate(
            result.missing_decisions, start=1
        ):
            print(f"{index}. Decision: {item.decision}")
            print(f"   Reason: {item.reason}")
            print(f"   Impact: {item.impact}")
            print(
                f"   Client Question: "
                f"{item.clarification_question}"
            )
            print()

        # Run validator
        validation = validate_missing_decisions(result)

        print("\nVALIDATION RESULTS")
        print("-" * 40)

        print("Valid:", validation["valid"])

        for error in validation["errors"]:
            print("ERROR:", error)

        for warning in validation["warnings"]:
            print("WARNING:", warning)

        if validation["valid"]:
            passed += 1
            print("\nTEST PASSED!")
        else:
            failed += 1
            print("\nTEST FAILED!")

    except Exception as error:
        failed += 1
        print(f"TEST EXECUTION ERROR: {error}")


print("\n" + "=" * 60)
print("FINAL TEST SUMMARY")
print("=" * 60)

print("Total Tests:", passed + failed)
print("Passed:", passed)
print("Failed:", failed)