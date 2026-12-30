
from complete_pipeline import generate_complete_project_report


client_request = """
I want to build an e-commerce website with a product catalogue,
shopping cart, and customer login.

The website should have a modern and attractive design.
Online payment integration is not required.

The project must be completed within 3 days.
"""


result = generate_complete_project_report(client_request)


print("\n" + "=" * 60)
print("FINAL BRIEFREADY PIPELINE OUTPUT")
print("=" * 60)


print("\n1. AI ANALYSIS")
print("Features completed:", list(result["analysis_results"].keys()))


print("\n2. PROJECT BRIEF")
print(result["project_brief"].model_dump_json(indent=2))


print("\n3. DELIVERABLES CHECKLIST")
print(result["deliverables"].model_dump_json(indent=2))


print("\n4. CLIENT CLARIFICATION QUESTIONS")
print(result["clarifications"].model_dump_json(indent=2))


print("\n5. COPY-READY REPORT")
print(result["copy_ready_report"])


print("\n" + "=" * 60)
print("ALL PIPELINE STAGES EXECUTED SUCCESSFULLY")
print("=" * 60)
