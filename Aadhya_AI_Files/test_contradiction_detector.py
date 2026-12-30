
from contradiction_detector import analyze_contradictions_and_dependencies
from contradiction_validator import validate_contradiction_dependencies


test_cases = [
    {
        "name": "GENUINE CONTRADICTION",
        "request": """
        I want the website launched within 2 weeks.
        The development process should take 6 weeks.
        """
    },
    {
        "name": "DEPENDENCY ONLY",
        "request": """
        I want an e-commerce website with online payment integration.
        Customers should be able to pay securely.
        """
    },
    {
        "name": "NO CONTRADICTION OR DEPENDENCY",
        "request": """
        I want a personal portfolio website.
        It should have Home, About, Projects and Contact pages.
        The website should be responsive.
        The project should be completed within 4 weeks.
        """
    },
    {
        "name": "MIXED CONTRADICTION AND DEPENDENCY",
        "request": """
        I want the website launched within 10 days.
        The development process should take 5 weeks.
        The website must include Google Maps integration.
        """
    }
]


for test in test_cases:

    print("\n" + "=" * 60)
    print("TEST CASE:", test["name"])
    print("=" * 60)

    try:
        result = analyze_contradictions_and_dependencies(
            test["request"]
        )

        print("\nCONTRADICTIONS:")
        for item in result.contradictions:
            print("\nIssue:", item.issue)
            print("Evidence 1:", item.evidence_1)
            print("Evidence 2:", item.evidence_2)
            print("Explanation:", item.explanation)
            print("Question:", item.clarification_question)

        print("\nDEPENDENCIES:")
        for item in result.dependencies:
            print("\nDependency:", item.dependency)
            print("Related Requirement:", item.related_requirement)
            print("Evidence:", item.evidence)
            print("Reason:", item.reason)
            print("Impact:", item.impact)

        validation = validate_contradiction_dependencies(
            result,
            test["request"]
        )

        print("\nVALIDATION RESULT:")
        print(validation)

    except Exception as error:
        print("\nTEST EXECUTION FAILED:", error)
