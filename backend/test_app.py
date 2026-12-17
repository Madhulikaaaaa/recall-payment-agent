"""Checks the API with stand-ins for Hindsight and Groq. Run: python test_app.py"""
import json
from datetime import date
from types import SimpleNamespace as NS

from fastapi.testclient import TestClient

from advisor import Advisor
from app import Customer, app
from memory import Memory, describe
from recommend import best_lesson, checked, problem, signed_by_shop


class FakeHindsight:
    def __init__(self):
        self.saved = {}

    reflect_advice = None  # None: reflect gives no structured answer

    async def aretain(self, bank_id, content, timestamp, document_id, tags, metadata=None, context=None):
        self.saved[document_id] = (content, tags)

    async def arecall(self, bank_id, query, tags, tags_match, include_chunks=False):
        found = [c for c, t in self.saved.values() if set(t) & set(tags)]
        return NS(results=[NS(text=c) for c in found], chunks={n: NS(text=c) for n, c in enumerate(found)})

    async def areflect(self, bank_id, query, tags, tags_match, **_):
        return NS(
            text="Parts have worked before.",
            structured_output=self.reflect_advice,
            based_on=NS(memories=[NS(text="Paid in two parts in September")]),
        )


class FakeGroq:
    reply = {"title": "Offer parts", "message": "Hi", "reason": "Because", "used": [1, 99], "used_shop": [1, 99], "approach": "Instalment plan"}

    def __init__(self):
        self.prompts = []
        self.chat = NS(completions=self)

    async def create(self, messages, **_):
        self.prompts.append(messages[1]["content"])
        return NS(usage=None, choices=[NS(message=NS(content=json.dumps(self.reply)))])


def customer(cid, text):
    return {
        "id": cid,
        "name": cid,
        "business": "Shop",
        "invoices": [{"id": "INV-1", "amount": 100, "paid": 0, "due_date": "2026-12-01"}],
        "events": [{"date": "2026-12-05", "type": "broken_promise", "invoice_id": "INV-1", "text": text}],
    }


with TestClient(app) as api:
    hindsight, groq = FakeHindsight(), FakeGroq()
    app.state.memory, app.state.advisor = Memory(hindsight, "test"), Advisor(groq, "test")
    both = [customer("a", "did not pay"), customer("b", "other history")]

    for _ in range(2):
        assert api.post("/api/sync", json={"customers": both}).json() == {"saved": 2}
    assert len(hindsight.saved) == 2, "syncing twice must not duplicate"

    ask = {"customer": both[0], "today": "2026-12-17", "use_memory": True}
    answer = api.post("/api/advice", json=ask).json()
    assert answer["source"] == "reflect+groq"
    assert "did not pay" in groq.prompts[-1] and "other history" not in groq.prompts[-1]
    assert "Parts have worked before." in groq.prompts[-1], "Groq sees the reflect analysis"
    assert answer["follow_up_date"] == "2026-12-20", "a date is always given"

    new = {"date": "2026-12-17", "type": "reply", "invoice_id": "INV-1", "text": "Monday"}
    assert api.post("/api/events", json={"customer": both[0], "event": new}).json() == {"saved": 1}

    answer = api.post("/api/advice", json={**ask, "use_memory": False}).json()
    assert "did not pay" not in groq.prompts[-1] and answer["evidence"] == []
    assert answer["source"] == "groq"

    # What the shop has learned reaches the writer, and one shop never sees another's.
    shop, other = "shop-aaaa1111", "shop-bbbb2222"
    lesson = {"date": "2026-12-01", "situation": "Late, no promise missed", "approach": "Instalment plan", "tried": 2, "worked": 2, "days": 2}
    for tried in (2, 3):
        lesson["tried"] = tried
        assert api.post("/api/lessons", json={"shop": shop, "lessons": [lesson]}).json() == {"saved": 1}
    edit = {"writer": shop, "date": "2026-12-16", "draft": "Hi Meena, please pay.", "sent": "Namaste Meena ji, kindly pay."}
    assert api.post("/api/style", json=edit).json() == {"saved": 1}
    assert len(hindsight.saved) == 5, "a new result updates the count, it does not add a record"
    newcomer = {**customer("new", "x"), "events": []}
    answer = api.post("/api/advice", json={**ask, "customer": newcomer, "shop": shop, "writer": shop}).json()
    assert "Instalment plan led to payment 2 of 3 times, usually within 2 days." in groq.prompts[-1]
    assert "Namaste Meena ji" in groq.prompts[-1] and answer["style_edits"] == 1
    assert len(answer["shop_evidence"]) == 1 and answer["strategy"] == "Instalment plan"
    api.post("/api/advice", json={**ask, "shop": shop})
    assert "Shop lessons" not in groq.prompts[-1], "a customer with results of their own is judged on those"
    api.post("/api/advice", json={**ask, "customer": newcomer, "shop": other, "writer": other})
    assert "Namaste" not in groq.prompts[-1] and "Shop lessons" not in groq.prompts[-1]
    assert api.post("/api/advice", json={**ask, "shop": "customer:a"}).status_code == 422
    assert api.post("/api/learned", json={"id": shop, "topic": "style"}).json()["answer"]

    # Reading a chat: the words and dates come from the chat, and anything impossible is dropped.
    lines = [
        {"date": "2026-12-01", "sender": "owner", "text": "Bill pending hai"},
        {"date": "2026-12-02", "sender": "customer", "text": "Friday pakka bhai"},
        {"date": "2026-12-05", "sender": "customer", "text": "10k bhej diya"},
    ]
    FakeGroq.reply = {"events": [
        {"line": 2, "type": "promise", "promise_date": "2026-12-04"},
        {"line": 2, "type": "reply"},
        {"line": 1, "type": "promise", "promise_date": "2026-12-04"},
        {"line": 3, "type": "payment", "amount": 10000},
        {"line": 9, "type": "reply"},
        "nonsense",
    ]}
    events = api.post("/api/chat", json={"today": "2026-12-17", "lines": lines}).json()["events"]
    assert [(e["line"], e["type"]) for e in events] == [(1, "promise"), (2, "payment")]
    assert events[0]["promise_date"] == "2026-12-04" and events[0]["text"] == "Friday pakka bhai"
    FakeGroq.reply = {"events": [{"line": 2, "type": "promise", "promise_date": "2020-01-01"}, {"line": 3, "type": "payment"}]}
    events = api.post("/api/chat", json={"today": "2026-12-17", "lines": lines}).json()["events"]
    assert len(events) == 1 and events[0]["promise_date"] is None

    # A message that must not be sent is asked for again, with the reason.
    FakeGroq.reply = {"title": "t", "reason": "r", "message": "Pay by 5 December"}
    before = len(groq.prompts)
    api.post("/api/advice", json=ask)
    assert len(groq.prompts) == before + 2 and "has passed (by 5 December)" in groq.prompts[-1]

    app.state.advisor = None
    hindsight.reflect_advice = {
        "title": "Two parts", "message": "Hi", "reason": "It worked",
        "amount": 5000, "follow_up_date": "2020-01-01",
    }
    answer = api.post("/api/advice", json=ask).json()
    assert answer["source"] == "reflect" and answer["amount"] is None, "impossible amounts are dropped"
    assert answer["evidence"] == ["Paid in two parts in September"]
    assert api.post("/api/advice", json={**ask, "use_memory": False}).status_code == 503

    reply = api.post("/api/ask", json={"customer": both[0], "question": "What works?"})
    assert reply.json()["answer"]


paid = customer("c", "x")
paid["events"] = [
    {"date": "2026-12-01", "type": "message", "invoice_id": "INV-1", "text": "offer", "strategy": "Two instalments"},
    {"date": "2026-12-02", "type": "payment", "invoice_id": "INV-1", "text": "paid", "amount": 50},
]
c = Customer(**paid)
record = describe(c, c.events[1])
assert "approach: Two instalments" in record, "the outcome is remembered"
assert "part paid, Rs 50 still owed" in record

signed = {"title": "t", "reason": "r", "message": "Hi Asha, please pay Rs 500. Regards, [Your Name]"}
assert checked(signed, 500, date(2026, 12, 17))["message"] == "Hi Asha, please pay Rs 500."

assert signed_by_shop("Pay kar dijiye. Dhanyavaad, Agarwal Cloth House", "Agarwal Cloth House", "Mauli Textiles") == "Pay kar dijiye. Dhanyavaad, Mauli Textiles"
assert signed_by_shop("Thanks, Agarwal Cloth House.", "Agarwal Cloth House", "") == "Thanks"
assert signed_by_shop("Hi, please pay.", "Agarwal Cloth House", "Mauli Textiles") == "Hi, please pay."

day = date(2026, 12, 17)
for bad in ("31,000 aaj aur baaki 5 December tak kar dijiye", "Please pay by 5th December.", "Please find the GST invoice attached.", "I have just emailed the invoice.", "WhatsApp par bheja gaya UPI link se pay karein", "Pay by 31 February"):
    assert problem(bad, day), bad
for good in ("baaki 5 January tak kar dijiye", "Your bill was due 10 December.", "Please pay by 24 December 2026.", "Shall I send the GST invoice copy?", "GST invoice hum bhej denge"):
    assert problem(good, day) is None, good

notes = [
    "Before the bill is due: UPI link led to payment 3 of 3 times.",
    "Late, no promise missed: WhatsApp reminder led to payment 2 of 9 times.",
    "Late, no promise missed: Phone call led to payment 4 of 4 times.",
    "Late, no promise missed: Instalment plan led to payment 2 of 2 times.",
    "Late, no promise missed: Evening visit led to payment 1 of 1 times.",
]
assert best_lesson(notes, date(2026, 12, 16), day) == [notes[3]]
assert best_lesson(notes, date(2026, 12, 20), day) == [notes[0]]
assert best_lesson([], day, day) == []

print("All API checks passed.")
