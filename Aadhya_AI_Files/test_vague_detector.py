
from vague_detector import detect_vague_phrases
from vague_validator import validate_vague_phrases


TEST_REQUESTS = {
    "vague_design": """
    I want a modern and attractive website.
    It should look professional and have a beautiful layout.
    """,

    "vague_features": """
    I need an e-commerce website with all important features.
    It should be user-friendly and provide a great experience.
    """,

    "specific_request": """
    I need a portfolio website with a homepage,
    gallery, contact form and dark blue colour scheme.
    The website must support mobile screens.
    """,

    "mixed_request": """
    I need a modern portfolio website for a photographer.
    It should include a gallery, contact form and homepage.
    The website should load fast and have a professional design.
    """
}


def run_tests():

    results = []

    for test_name, client_request in TEST_REQUESTS.items():

        print("\n" + "=" * 60)
        print(f"TEST CASE: {test_name.upper()}")
        print("=" * 60)

        try:

            result = detect_vague_phrases(client_request)

            if not result.vague_phrases:
                print("\nNo relevant vague phrases detected.")

            for index, item in enumerate(
                result.vague_phrases, start=1
            ):

                print(f"\n{index}. Vague Phrase: {item.phrase}")
                print(f"   Evidence: {item.evidence}")
                print(f"   Reason: {item.reason}")
                print(
                    "   Clarification Question:",
                    item.clarification_question
                )

            # Validate AI-generated output
            validation = validate_vague_phrases(
                result,
                client_request
            )

            print("\n===== VALIDATION =====")
            print("Valid:", validation["valid"])

            for error in validation["errors"]:
                print("ERROR:", error)

            for warning in validation["warnings"]:
                print("WARNING:", warning)

            results.append({
                "test": test_name,
                "status": "PASSED" if validation["valid"] else "FAILED"
            })

        except Exception as error:

            print("\nTEST EXECUTION ERROR:", error)

            results.append({
                "test": test_name,
                "status": "ERROR"
            })

    # Final summary
    print("\n" + "=" * 60)
    print("FINAL TEST SUMMARY")
    print("=" * 60)

    for item in results:
        print(f"{item['test']:20} | {item['status']}")

    passed = sum(1 for item in results if item["status"] == "PASSED")
    failed = sum(1 for item in results if item["status"] == "FAILED")
    errors = sum(1 for item in results if item["status"] == "ERROR")

    print("\nTotal:", len(results))
    print("Passed:", passed)
    print("Failed:", failed)
    print("Execution errors:", errors)


if __name__ == "__main__":
    run_tests()
