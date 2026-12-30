
from schemas import ScopeItem, ScopeBoundaryResult
from scope_validator import validate_scope_boundaries


# TEST 1: VALID OUTPUT

print("\nTEST 1: VALID OUTPUT")

request = """
Build an e-commerce website with product catalogue.
Do not include online payment.
"""

result = ScopeBoundaryResult(
    in_scope=[
        ScopeItem(
            item="Product catalogue",
            evidence="Build an e-commerce website with product catalogue.",
            reason="Explicitly requested by the client."
        )
    ],
    out_of_scope=[
        ScopeItem(
            item="Online payment",
            evidence="Do not include online payment.",
            reason="Explicitly excluded by the client."
        )
    ],
    not_yet_defined=[
        ScopeItem(
            item="Product reviews",
            evidence="",
            reason="The client has not specified whether reviews are required."
        )
    ]
)

print(validate_scope_boundaries(result, request))


# TEST 2: INCORRECT EVIDENCE

print("\nTEST 2: INCORRECT EVIDENCE")

result = ScopeBoundaryResult(
    in_scope=[
        ScopeItem(
            item="User login",
            evidence="Include user login and authentication.",
            reason="Authentication requirement."
        )
    ],
    out_of_scope=[],
    not_yet_defined=[]
)

print(validate_scope_boundaries(result, request))


# TEST 3: DUPLICATE ITEMS

print("\nTEST 3: DUPLICATE ITEMS")

result = ScopeBoundaryResult(
    in_scope=[
        ScopeItem(
            item="Product catalogue",
            evidence="Build an e-commerce website with product catalogue.",
            reason="Requested feature."
        ),
        ScopeItem(
            item="  PRODUCT CATALOGUE ",
            evidence="Build an e-commerce website with product catalogue.",
            reason="Same requested feature."
        )
    ],
    out_of_scope=[],
    not_yet_defined=[]
)

print(validate_scope_boundaries(result, request))


# TEST 4: ITEM IN MULTIPLE CATEGORIES

print("\nTEST 4: CATEGORY CONFLICT")

result = ScopeBoundaryResult(
    in_scope=[
        ScopeItem(
            item="Online payment",
            evidence="Do not include online payment.",
            reason="Payment feature."
        )
    ],
    out_of_scope=[
        ScopeItem(
            item="Online payment",
            evidence="Do not include online payment.",
            reason="Explicitly excluded."
        )
    ],
    not_yet_defined=[]
)

print(validate_scope_boundaries(result, request))


# TEST 5: EMPTY OUTPUT

print("\nTEST 5: EMPTY OUTPUT")

result = ScopeBoundaryResult(
    in_scope=[],
    out_of_scope=[],
    not_yet_defined=[]
)

print(validate_scope_boundaries(result, request))


print("\nALL VALIDATOR TESTS COMPLETED!")
