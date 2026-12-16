"""Turns a model's answer into advice the owner can trust."""
from datetime import date


def confidence(customer):
    """Based on how much has actually happened, not on how sure a model sounds."""
    outcomes = sum(e.type in ("payment", "broken_promise") for e in customer.events)
    level = "low" if outcomes < 2 else "medium" if outcomes < 5 else "high"
    return level, f"{outcomes} payment or missed-promise record{'' if outcomes == 1 else 's'}"


def checked(advice, balance, today):
    """Keep the text; drop any number or date that cannot be right."""
    result = {key: str(advice[key]).strip() for key in ("title", "message", "reason")}
    if not all(result.values()):
        raise ValueError("empty advice")
    amount = advice.get("amount")
    result["amount"] = amount if isinstance(amount, (int, float)) and 0 < amount <= balance else None
    try:
        follow_up = date.fromisoformat(str(advice.get("follow_up_date")))
        result["follow_up_date"] = str(follow_up) if follow_up > today else None
    except ValueError:
        result["follow_up_date"] = None
    return result
