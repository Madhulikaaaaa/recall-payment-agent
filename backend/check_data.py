"""Load the sample data, check it and print a summary."""
import json
from pathlib import Path

data = json.loads((Path(__file__).parent / "data" / "sample_data.json").read_text())

for customer in data["customers"]:
    invoice_ids = {invoice["id"] for invoice in customer["invoices"]}
    for event in customer["events"]:
        assert event["invoice_id"] in invoice_ids, f"{customer['name']}: unknown invoice"
    due = sum(i["amount"] - i["paid"] for i in customer["invoices"])
    broken = sum(e["type"] == "broken_promise" for e in customer["events"])
    print(f"{customer['name']:8} unpaid Rs {due:>6}  events {len(customer['events']):>2}  broken promises {broken}")

# Payment records must add up to what each bill says was paid.
for customer in data["customers"]:
    for invoice in customer["invoices"]:
        received = sum(
            e["amount"] for e in customer["events"]
            if e["type"] == "payment" and e["invoice_id"] == invoice["id"]
        )
        assert received == invoice["paid"], f"{customer['name']} {invoice['id']}: {received} != {invoice['paid']}"
print("Payments match the bills.")
