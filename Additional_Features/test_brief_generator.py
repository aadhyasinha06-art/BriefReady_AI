
from combined_analyzer import run_complete_analysis
from brief_generator import generate_project_brief


client_request = """
I want to build an e-commerce website with a product catalogue,
shopping cart, and customer login.

The website should have a modern and attractive design.
Online payment integration is not required.

The project must be completed within 3 days.
"""


print("\nSTEP 1: Running complete AI analysis...")

analysis_results = run_complete_analysis(client_request)


print("\nSTEP 2: Generating editable project brief...")

brief = generate_project_brief(
    client_request=client_request,
    analysis_results=analysis_results
)


print("\n" + "=" * 60)
print("GENERATED PROJECT BRIEF")
print("=" * 60)

print(brief.model_dump_json(indent=2))
