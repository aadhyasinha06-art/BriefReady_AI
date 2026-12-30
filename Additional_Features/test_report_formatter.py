
from combined_analyzer import run_complete_analysis
from brief_generator import generate_project_brief
from deliverables_generator import generate_deliverables_checklist
from clarification_generator import generate_clarification_questions
from report_formatter import format_project_report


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


print("\nSTEP 3: Generating deliverables checklist...")
deliverables = generate_deliverables_checklist(
    client_request,
    project_brief
)


print("\nSTEP 4: Generating clarification questions...")
clarifications = generate_clarification_questions(
    client_request,
    project_brief,
    analysis_results
)


print("\nSTEP 5: Formatting copy-ready report...")
report = format_project_report(
    project_brief,
    deliverables,
    clarifications
)


print("\n" + "=" * 60)
print("COPY-READY PROJECT REPORT")
print("=" * 60)

print(report)


print("\n" + "=" * 60)
print("REPORT FORMATTER TEST COMPLETED")
print("=" * 60)
