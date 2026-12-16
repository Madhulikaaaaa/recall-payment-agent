"""Checks the API with stand-ins for Hindsight and Groq. Run: python test_app.py"""
import json
from types import SimpleNamespace as NS

from fastapi.testclient import TestClient

from advisor import Advisor
from app import Customer, app
from memory import Memory, describe


class FakeHindsight:
    def __init__(self):
        self.saved = {}

    async def aretain(self, bank_id, content, timestamp, document_id, tags):
        self.saved[document_id] = (content, tags)

    async def arecall(self, bank_id, query, tags, tags_match):
        return NS(results=[NS(text=c) for c, t in self.saved.values() if set(t) & set(tags)])

    async def areflect(self, bank_id, query, tags, tags_match):
        return NS(text="Parts have worked before.")


class FakeGroq:
    def __init__(self):
        self.prompts = []
        self.chat = NS(completions=self)

    async def create(self, messages, **_):
        self.prompts.append(messages[1]["content"])
        reply = {"title": "Offer parts", "message": "Hi", "reason": "Because", "used": [1, 99]}
        return NS(choices=[NS(message=NS(content=json.dumps(reply)))])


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
    assert "did not pay" in groq.prompts[-1] and "other history" not in groq.prompts[-1]
    assert len(answer["evidence"]) == 1, "unknown memory numbers are dropped"

    answer = api.post("/api/advice", json={**ask, "use_memory": False}).json()
    assert "did not pay" not in groq.prompts[-1] and answer["evidence"] == []

    reply = api.post("/api/ask", json={"customer": both[0], "question": "What works?"})
    assert reply.json()["answer"]

    app.state.advisor = None
    assert api.post("/api/advice", json=ask).status_code == 503

paid = customer("c", "x")
paid["events"] = [
    {"date": "2026-12-01", "type": "message", "invoice_id": "INV-1", "text": "offer", "strategy": "Two instalments"},
    {"date": "2026-12-02", "type": "payment", "invoice_id": "INV-1", "text": "paid", "amount": 50},
]
c = Customer(**paid)
assert "approach: Two instalments" in describe(c, c.events[1]), "the outcome is remembered"

print("All API checks passed.")
