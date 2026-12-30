
from combined_analyzer import run_complete_analysis
from brief_generator import generate_project_brief
from clarification_generator import generate_clarification_questions


client_request = """
I want to build an e-commerce website with a product catalogue,
shopping cart, and customer login.

The website should have a modern and attractive design.
Online payment integration is not required.

The project must be completed within 3 days.
"""


print("\nSTEP 1: Running complete AI analysis...")
analysis_results = run_complete_analysis(client_request)


print("\nSTEP 2: Generating project brief...")
project_brief = generate_project_brief(
    client_request,
    analysis_results
)


print("\nSTEP 3: Generating clarification questions...")
clarification_result = generate_clarification_questions(
    client_request=client_request,
    project_brief=project_brief,
    analysis_results=analysis_results
)


print("\n" + "=" * 60)
print("CLIENT CLARIFICATION QUESTIONS")
print("=" * 60)

print(clarification_result.model_dump_json(indent=2))
