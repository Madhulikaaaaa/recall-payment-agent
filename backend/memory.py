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


def tag(customer_id):
    return f"customer:{customer_id}"


class Memory:
    def __init__(self, client, bank_id):
        self.client = client
        self.bank_id = bank_id

    async def retain(self, customer, event):
        content = (
            f"{event.date}: {customer.name} ({customer.business}), bill {event.invoice_id}. "
            f"{LABELS[event.type]}: {event.text}"
        )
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
