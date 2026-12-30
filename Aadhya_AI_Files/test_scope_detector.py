
from scope_detector import detect_scope_boundaries
from scope_validator import validate_scope_boundaries


test_cases = [
    {
        "name": "CLEAR SCOPE BOUNDARY",
        "request": """
        Build an e-commerce website with product catalogue
        and shopping cart.
        Do not include online payment.
        """
    },
    {
        "name": "PARTIALLY DEFINED SCOPE",
        "request": """
        Build a personal portfolio website with Home,
        About, Projects and Contact pages.
        The website should be responsive.
        """
    },
    {
        "name": "MULTIPLE EXCLUSIONS",
        "request": """
        Build a blog website with user registration
        and article publishing.
        Do not include comments, advertisements
        or social media login.
        """
    },
    {
        "name": "NO EXPLICIT EXCLUSIONS",
        "request": """
        Build a student management system.
        It should allow student registration,
        attendance tracking and result management.
        """
    }
]


for test in test_cases:

    print("\n" + "=" * 60)
    print("TEST CASE:", test["name"])
    print("=" * 60)

    try:

        result = detect_scope_boundaries(test["request"])

        print("\nIN SCOPE:")
        for item in result.in_scope:
            print("-", item.item)
            print("  Evidence:", item.evidence)
            print("  Reason:", item.reason)

        print("\nOUT OF SCOPE:")
        for item in result.out_of_scope:
            print("-", item.item)
            print("  Evidence:", item.evidence)
            print("  Reason:", item.reason)

        print("\nNOT YET DEFINED:")
        for item in result.not_yet_defined:
            print("-", item.item)
            print("  Evidence:", item.evidence)
            print("  Reason:", item.reason)

        validation = validate_scope_boundaries(
            result,
            test["request"]
        )

        print("\nVALIDATION RESULT:")
        print(validation)

    except Exception as error:
        print("\nTEST EXECUTION FAILED:", error)


print("\nALL SCOPE DETECTOR TESTS COMPLETED!")
