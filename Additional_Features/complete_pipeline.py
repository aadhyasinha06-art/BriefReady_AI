
from combined_analyzer import run_complete_analysis
from brief_generator import generate_project_brief
from deliverables_generator import generate_deliverables_checklist
from clarification_generator import generate_clarification_questions
from report_formatter import format_project_report


def generate_complete_project_report(client_request: str):

    if not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    print("\n" + "=" * 60)
    print("BRIEFREADY - COMPLETE PROJECT ANALYSIS")
    print("=" * 60)

    # STEP 1: Run all seven AI analysis modules
    print("\nSTEP 1: Running AI analysis...")
    analysis_results = run_complete_analysis(client_request)

    # STEP 2: Generate editable project brief
    print("\nSTEP 2: Generating project brief...")
    project_brief = generate_project_brief(
        client_request,
        analysis_results
    )

    # STEP 3: Generate deliverables checklist
    print("\nSTEP 3: Generating deliverables...")
    deliverables = generate_deliverables_checklist(
        client_request,
        project_brief
    )

    # STEP 4: Generate clarification questions
    print("\nSTEP 4: Generating clarification questions...")
    clarifications = generate_clarification_questions(
        client_request,
        project_brief,
        analysis_results
    )

    # STEP 5: Generate copy-ready report
    print("\nSTEP 5: Formatting final report...")
    report = format_project_report(
        project_brief,
        deliverables,
        clarifications
    )

    print("\nBRIEFREADY COMPLETE PIPELINE FINISHED!")

    return {
        "analysis_results": analysis_results,
        "project_brief": project_brief,
        "deliverables": deliverables,
        "clarifications": clarifications,
        "copy_ready_report": report
    }
