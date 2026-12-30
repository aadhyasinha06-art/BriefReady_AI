from schemas import MissingDecision, MissingDecisionResult
from missing_validator import validate_missing_decisions


# TEST 1: Duplicate decisions
duplicate_test = MissingDecisionResult(
    missing_decisions=[
        MissingDecision(
            decision="Payment Gateway",
            reason="Payment provider needs selection.",
            impact="Checkout may be delayed.",
            clarification_question="Which payment gateway do you prefer?"
        ),
        MissingDecision(
            decision=" payment gateway ",
            reason="Another payment provider decision.",
            impact="Payment setup may be delayed.",
            clarification_question="Which provider should be selected?"
        )
    ]
)


# TEST 2: Empty fields
empty_test = MissingDecisionResult(
    missing_decisions=[
        MissingDecision(
            decision="",
            reason="",
            impact="",
            clarification_question=""
        )
    ]
)


tests = [
    ("DUPLICATE DECISION TEST", duplicate_test),
    ("EMPTY FIELD TEST", empty_test)
]


for test_name, test_data in tests:

    print("\n" + "=" * 50)
    print(test_name)
    print("=" * 50)

    result = validate_missing_decisions(test_data)

    print("Valid:", result["valid"])
    print("Errors:", result["errors"])
    print("Warnings:", result["warnings"])