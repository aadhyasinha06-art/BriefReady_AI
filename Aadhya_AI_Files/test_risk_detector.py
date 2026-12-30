
from risk_detector import generate_scope_risks
from risk_validator import validate_scope_risks


test_cases = {

    "HIGH_RISK_REQUEST": """
    Build a complete e-commerce website with product catalogue,
    shopping cart, customer login, payment integration and admin
    dashboard. The entire project must be completed in just 3 days.
    Budget is not decided yet.
    """,

    "MODERATE_RISK_REQUEST": """
    Build a photographer portfolio website with homepage,
    image gallery and contact form. The website should be mobile-friendly.
    The deadline is 4 weeks.
    """,

    "LOW_RISK_REQUEST": """
    Build a simple personal portfolio website with:
    1. Home page
    2. About page
    3. Projects section
    4. Contact page

    Budget is Rs. 15,000.
    Deadline is 3 weeks.
    The website must be responsive.
    """
}


for test_name, client_request in test_cases.items():

    print("\n" + "=" * 60)
    print(f"TEST CASE: {test_name}")
    print("=" * 60)

    try:

        result = generate_scope_risks(client_request)

        print("\nIDENTIFIED RISKS:")

        for index, risk in enumerate(result.risks, start=1):

            print(f"\nRisk {index}: {risk.risk}")
            print(f"Evidence: {risk.evidence}")
            print(f"Severity: {risk.severity}")
            print(f"Impact: {risk.impact}")
            print(f"Recommended Action: {risk.recommended_action}")

        validation = validate_scope_risks(
            result,
            client_request
        )

        print("\nVALIDATION RESULT:")
        print(validation)

        if not validation["valid"]:
            print("TEST FAILED: Validation errors found.")

        else:
            print("TEST PASSED!")

    except Exception as error:
        print(f"TEST EXECUTION ERROR: {error}")


print("\n" + "=" * 60)
print("SCOPE RISK RADAR TESTING COMPLETED")
print("=" * 60)
