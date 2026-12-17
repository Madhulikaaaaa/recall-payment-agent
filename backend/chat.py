"""Checks what a model found in a chat. The date and the words always come from the chat itself."""
from datetime import date, timedelta

FROM_CUSTOMER = {"promise", "reply"}
LONGEST_PROMISE = timedelta(days=180)


def checked_events(found, lines):
    events, seen = [], set()
    for item in found:
        if not isinstance(item, dict):
            continue
        n, kind = item.get("line"), item.get("type")
        if not isinstance(n, int) or isinstance(n, bool) or not 0 < n <= len(lines) or n in seen:
            continue
        line = lines[n - 1]
        # A promise can only come from the customer, and a request only from the owner.
        expected = "customer" if kind in FROM_CUSTOMER else "owner" if kind == "message" else line.sender
        if kind not in {"promise", "reply", "message", "payment"} or line.sender != expected:
            continue
        event = {"line": n - 1, "date": str(line.date), "type": kind, "text": line.text}
        if kind == "payment":
            amount = item.get("amount")
            if isinstance(amount, bool) or not isinstance(amount, (int, float)) or not 0 < amount < 1e9:
                continue  # a payment with no amount cannot change a bill
            event["amount"] = amount
        if kind == "promise":
            event["promise_date"] = promised(item.get("promise_date"), line.date)
        if kind == "message" and item.get("approach"):
            event["strategy"] = str(item["approach"]).strip()[:60]
        seen.add(n)
        events.append(event)
    return sorted(events, key=lambda e: e["line"])


def promised(value, said_on):
    try:
        day = date.fromisoformat(str(value))
    except ValueError:
        return None
    return str(day) if said_on <= day <= said_on + LONGEST_PROMISE else None
