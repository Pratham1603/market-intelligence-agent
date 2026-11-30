"""Decision engine wrapper (aliased to Laya AI).

Maintains backward compatibility with any components importing from app.tools.jev.
"""
from app.tools.laya import (  # noqa: F401
    CORE_CHANGE_TYPES,
    IMPACT_SCALE,
    run_decision,
    _build_core_questions,
    _build_dynamic_questions,
    _recommend,
    _questions_to_json,
)

__all__ = [
    "CORE_CHANGE_TYPES",
    "IMPACT_SCALE",
    "run_decision",
]
