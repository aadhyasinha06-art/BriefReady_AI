
from schemas import (
    Contradiction,
    Dependency,
    ContradictionDependencyResult
)

from contradiction_validator import (
    validate_contradiction_dependencies
)


original_request = """
I want the website launched within 2 weeks.
The development process should take 6 weeks.
I also want online payment integration.
"""


# TEST 1: Valid contradiction and dependency
print("\nTEST 1: VALID OUTPUT")

valid_result = ContradictionDependencyResult(
    contradictions=[
        Contradiction(
            issue="Conflicting project deadlines",
            evidence_1="launched within 2 weeks",
            evidence_2="development process should take 6 weeks",
            explanation="The launch deadline is shorter than the stated development duration.",
            clarification_question="Should the launch deadline or development duration be revised?"
        )
    ],
    dependencies=[
        Dependency(
            dependency="Payment gateway account and API access",
            related_requirement="Online payment integration",
            evidence="online payment integration",
            reason="A payment provider is needed to process online transactions.",
            impact="Payment integration cannot be completed without provider access."
        )
    ]
)

output = validate_contradiction_dependencies(
    valid_result,
    original_request
)

print(output)
assert output["valid"] is True


# TEST 2: Incorrect contradiction evidence
print("\nTEST 2: INCORRECT CONTRADICTION EVIDENCE")

invalid_contradiction = ContradictionDependencyResult(
    contradictions=[
        Contradiction(
            issue="Conflicting deadlines",
            evidence_1="launch within 1 week",
            evidence_2="development process should take 6 weeks",
            explanation="The deadlines conflict.",
            clarification_question="Which deadline should be followed?"
        )
    ],
    dependencies=[]
)

output = validate_contradiction_dependencies(
    invalid_contradiction,
    original_request
)

print(output)
assert output["valid"] is False


# TEST 3: Missing dependency evidence is allowed
print("\nTEST 3: EMPTY DEPENDENCY EVIDENCE")

implied_dependency = ContradictionDependencyResult(
    contradictions=[],
    dependencies=[
        Dependency(
            dependency="Hosting account access",
            related_requirement="Website deployment",
            evidence="",
            reason="An account with a hosting provider is needed to deploy the website.",
            impact="The website cannot be deployed without hosting access."
        )
    ]
)

output = validate_contradiction_dependencies(
    implied_dependency,
    original_request
)

print(output)
assert output["valid"] is True


# TEST 4: Duplicate dependencies
print("\nTEST 4: DUPLICATE DEPENDENCIES")

duplicate_dependency = ContradictionDependencyResult(
    contradictions=[],
    dependencies=[
        Dependency(
            dependency="Payment gateway access",
            related_requirement="Online payment integration",
            evidence="online payment integration",
            reason="Payment provider access is required.",
            impact="Payments cannot be processed."
        ),
        Dependency(
            dependency="  PAYMENT GATEWAY ACCESS  ",
            related_requirement="Online payment integration",
            evidence="online payment integration",
            reason="The payment provider is needed.",
            impact="Payment processing cannot be completed."
        )
    ]
)

output = validate_contradiction_dependencies(
    duplicate_dependency,
    original_request
)

print(output)
assert output["valid"] is True
assert len(output["warnings"]) == 1


# TEST 5: Empty output
print("\nTEST 5: EMPTY OUTPUT")

empty_result = ContradictionDependencyResult(
    contradictions=[],
    dependencies=[]
)

output = validate_contradiction_dependencies(
    empty_result,
    "Build a simple personal portfolio website."
)

print(output)
assert output["valid"] is True


print("\nALL VALIDATOR TESTS PASSED!")
