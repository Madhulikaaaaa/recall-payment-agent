"""Customer memory, stored in Hindsight.

One bank holds the whole business. Every memory is tagged with its customer,
so recall and reflect never mix one customer's history into another's.
"""
import hashlib

LABELS = {
    "promise": "Promised to pay",
    "broken_promise": "Missed a promise",
    "payment": "Payment received",
    "reply": "Customer replied",
    "message": "We sent a message",
}


def approach_before(events, payment):
    """The last approach we tried on this bill before the money came in."""
    for e in reversed(events):
        if e.invoice_id != payment.invoice_id or e.date > payment.date:
            continue
        if e.type == "broken_promise":
            return None  # that approach had already failed
        if e.type == "message" and e.strategy:
            return e.strategy
    return None


def describe(customer, event):
    """One event as a sentence. Payments also record which approach they followed."""
    text = (
        f"{event.date}: {customer.name} ({customer.business}), bill {event.invoice_id}. "
        f"{LABELS[event.type]}: {event.text}"
    )
    if event.type == "promise" and event.promise_date:
        text += f" Promised date: {event.promise_date}."
    if event.type == "message" and event.strategy:
        text += f" Approach: {event.strategy}."
    if event.type == "payment":
        approach = approach_before(customer.events, event)
        if approach:
            text += f" This payment came after our approach: {approach}."
    return text


def tag(customer_id):
    return f"customer:{customer_id}"


class Memory:
    def __init__(self, client, bank_id):
        self.client = client
        self.bank_id = bank_id

    async def retain(self, customer, event):
        content = describe(customer, event)
        # Same event, same id: syncing twice does not create duplicates.
        document_id = hashlib.sha1(f"{customer.id}|{content}".encode()).hexdigest()
        await self.client.aretain(
            bank_id=self.bank_id,
            content=content,
            timestamp=f"{event.date}T12:00:00+05:30",
            document_id=document_id,
            tags=[tag(customer.id)],
        )

    async def recall(self, customer):
        response = await self.client.arecall(
            bank_id=self.bank_id,
            query=(
                f"What has {customer.name} promised, paid, replied or missed, "
                "and which kind of follow-up worked?"
            ),
            tags=[tag(customer.id)],
            tags_match="any_strict",
        )
        return [result.text for result in response.results][:12]

    async def reflect(self, customer, question):
        response = await self.client.areflect(
            bank_id=self.bank_id,
            query=f"About the customer {customer.name} ({customer.business}): {question}",
            tags=[tag(customer.id)],
            tags_match="any_strict",
        )
        return response.text
