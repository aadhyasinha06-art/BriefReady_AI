
from analyzer import analyze_request
from vague_detector import detect_vague_phrases
from missing_detector import detect_missing_decisions
from clarity_scorer import analyze_clarity
from risk_detector import generate_scope_risks
from contradiction_detector import analyze_contradictions_and_dependencies
from scope_detector import detect_scope_boundaries


def run_complete_analysis(client_request: str):

    if not client_request or not client_request.strip():
        raise ValueError("Client request cannot be empty.")

    print("\nStarting complete BriefReady analysis...")

    results = {}

    print("\n1. Running requirement classification...")
    results["classification"] = analyze_request(client_request)

    print("\n2. Running vague phrase detection...")
    results["vague_detection"] = detect_vague_phrases(client_request)

    print("\n3. Running missing decision detection...")
    results["missing_decisions"] = detect_missing_decisions(client_request)

    print("\n4. Running clarity assessment...")
    results["clarity_score"] = analyze_clarity(client_request)

    print("\n5. Running scope risk detection...")
    results["scope_risks"] = generate_scope_risks(client_request)

    print("\n6. Running contradiction and dependency detection...")
    results["contradictions_dependencies"] = (
        analyze_contradictions_and_dependencies(client_request)
    )

    print("\n7. Running scope boundary detection...")
    results["scope_boundaries"] = detect_scope_boundaries(client_request)

    print("\nComplete BriefReady analysis finished!")

    return results
