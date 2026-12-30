from clarity_scorer import analyze_clarity


test_cases = {
    "SPECIFIC_REQUEST": """
    Build an e-commerce website for my clothing brand.

    Include a product catalogue, shopping cart,
    customer login and online payment integration.

    The website must have a homepage, product page
    and contact page.

    The project budget is Rs. 50,000.
    The deadline is 4 weeks.
    The website should be mobile responsive.
    """,

    "VAGUE_REQUEST": """
    I want a modern, attractive and professional
    website with all important features.

    It should look beautiful and provide a great
    user experience.
    """,

    "PARTIAL_REQUEST": """
    Build a photographer portfolio website.

    Include a homepage, image gallery and contact form.

    The website should be mobile-friendly.
    """
}


passed = 0
failed = 0


for test_name, client_request in test_cases.items():

    print("\n" + "=" * 60)
    print(f"TEST CASE: {test_name}")
    print("=" * 60)

    try:

        result = analyze_clarity(client_request)

        print("\nOVERALL CLARITY SCORE:")
        print(f"{result.overall_score}/100")

        print("RATING:", result.rating)

        print("\nDIMENSION SCORES:")

        for dimension in result.dimensions:

            print(
                f"\n{dimension.dimension}: "
                f"{dimension.score}/20"
            )

            print("Reason:", dimension.reason)

        print("\nSTRENGTHS:")

        for strength in result.strengths:
            print("-", strength)

        print("\nIMPROVEMENTS:")

        for improvement in result.improvements:
            print("-", improvement)

        # Validate dimension count and total
        assert len(result.dimensions) == 5
        assert all(
            0 <= item.score <= 20
            for item in result.dimensions
        )

        assert result.overall_score == sum(
            item.score for item in result.dimensions
        )

        passed += 1
        print("\nTEST PASSED!")

    except Exception as error:

        failed += 1
        print("\nTEST FAILED:", error)


print("\n" + "=" * 60)
print("FINAL TEST SUMMARY")
print("=" * 60)

print("Total Tests:", passed + failed)
print("Passed:", passed)
print("Failed:", failed)