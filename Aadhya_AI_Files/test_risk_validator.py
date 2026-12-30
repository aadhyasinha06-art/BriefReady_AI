
from schemas import ScopeRisk, ScopeRiskResult
from risk_validator import validate_scope_risks


# TEST 1: Valid risk
print("\nTEST 1: VALID RISK")

valid_result = ScopeRiskResult(
    risks=[
        ScopeRisk(
            risk="Unrealistic project timeline",
            evidence="in just 3 days",
            severity="High",
            impact="The project may not be completed properly.",
            recommended_action="Discuss a more realistic deadline."
        )
    ]
)

original_request = (
    "Build a complete e-commerce website in just 3 days."
)

output = validate_scope_risks(valid_result, original_request)

print(output)
assert output["valid"] is True


# TEST 2: Duplicate risks
print("\nTEST 2: DUPLICATE RISKS")

duplicate_result = ScopeRiskResult(
    risks=[
        ScopeRisk(
            risk="Unrealistic timeline",
            evidence="in just 3 days",
            severity="High",
            impact="Project delays may occur.",
            recommended_action="Extend the deadline."
        ),
        ScopeRisk(
            risk="  UNREALISTIC TIMELINE  ",
            evidence="in just 3 days",
            severity="Medium",
            impact="Delivery may be delayed.",
            recommended_action="Discuss a realistic schedule."
        )
    ]
)

output = validate_scope_risks(
    duplicate_result,
    original_request
)

print(output)
assert output["valid"] is True
assert len(output["warnings"]) == 1


# TEST 3: Invalid severity
print("\nTEST 3: INVALID SEVERITY")

invalid_result = ScopeRiskResult(
    risks=[
        ScopeRisk(
            risk="Missing budget",
            evidence="",
            severity="Critical",
            impact="Financial planning may become difficult.",
            recommended_action="Ask the client for a budget."
        )
    ]
)

output = validate_scope_risks(
    invalid_result,
    "Build a website."
)

print(output)
assert output["valid"] is False


# TEST 4: Incorrect evidence
print("\nTEST 4: INCORRECT EVIDENCE")

evidence_result = ScopeRiskResult(
    risks=[
        ScopeRisk(
            risk="Unrealistic timeline",
            evidence="complete it in one day",
            severity="High",
            impact="The project may be delayed.",
            recommended_action="Confirm a realistic deadline."
        )
    ]
)

output = validate_scope_risks(
    evidence_result,
    "Build a website in one week."
)

print(output)
assert output["valid"] is False


# TEST 5: Empty risk list
print("\nTEST 5: EMPTY RISK LIST")

empty_result = ScopeRiskResult(risks=[])

output = validate_scope_risks(
    empty_result,
    "Build a simple portfolio website."
)

print(output)
assert output["valid"] is True


print("\nALL VALIDATOR TESTS PASSED!")
