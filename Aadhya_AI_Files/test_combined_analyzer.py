
from combined_analyzer import run_complete_analysis


client_request = """
Build an e-commerce website with product catalogue,
shopping cart and customer login.

Do not include online payment.

The website must be completed within 3 days.
The website should have a modern and attractive design.
"""


print("=" * 60)
print("BRIEFREADY COMPLETE AI ANALYSIS TEST")
print("=" * 60)

try:

    result = run_complete_analysis(client_request)

    print("\n" + "=" * 60)
    print("FINAL COMBINED ANALYSIS")
    print("=" * 60)

    for feature, output in result.items():

        print(f"\n{'=' * 50}")
        print(feature.upper())
        print("=" * 50)

        if hasattr(output, "model_dump"):
            print(output.model_dump())

        else:
            print(output)

    print("\n" + "=" * 60)
    print("COMBINED ANALYSIS EXECUTED SUCCESSFULLY")
    print("=" * 60)

except Exception as error:

    print("\nCOMBINED ANALYSIS FAILED!")
    print("Error:", error)
