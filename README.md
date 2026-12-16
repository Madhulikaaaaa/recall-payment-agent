# Recall

An AI payment follow-up agent for small businesses that sell on credit. It remembers each customer's promises using [Hindsight](https://hindsight.vectorize.io/) memory and suggests the next message with a reason.

## What it does

- Dashboard: money outstanding and overdue, collected this month, promised payments coming up and repeat missers
- Customer list with days overdue, and a profile with bills, payment terms, promise and payment history
- Timeline from invoice to payment, showing whether each approach worked
- A suggested follow-up with its reason, with memory on or off
- Ask Recall: questions about one customer, answered from their record

## How Recall uses Hindsight

| Step | When | Code |
| --- | --- | --- |
| retain | A promise, reply, payment or sent message is recorded | `Memory.retain` |
| reflect | A suggestion is needed with memory on: Hindsight analyses the history | `Memory.analyse` |
| recall | The matching memories go to Groq with that analysis, and Groq writes the suggestion | `Memory.recall` |
| reflect | Backup if Groq fails: Hindsight writes the suggestion itself | `Memory.recommend` |
| reflect | The owner asks a question about a customer | `Memory.reflect` |

All of these are in `backend/memory.py`. One bank holds the business, and each memory is tagged
`customer:<id>` so histories never mix. A payment is saved with the approach that led to it,
so later suggestions can learn from what worked. Each memory is tagged by customer, invoice and event type, and carries the amount, promised date and
outcome where there is one. Evidence under a suggestion is the facts Hindsight returns; it words them itself, so check them
against the timeline.
Amounts above the unpaid balance and past follow-up dates are discarded. Confidence (low, medium,
high) counts recorded payments and missed promises; it is not a model's self-rating. Switching memory
off sends the model only the unpaid bill. Nothing is sent and no bill changes on its own.

If the server or a key is missing, the app falls back to fixed rules and says so on screen.

## Run it

Backend (keys go in `backend/.env`, never in Git):

    cd backend
    python3 -m venv venv && source venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env   # then add your keys
    uvicorn app:app --reload

Website, in a second terminal:

    cd frontend
    npm install
    npm run dev

Open the address it prints, open the desk, and press **Sync memory** once.

Tests (no keys needed): `pip install httpx`, then `python test_app.py` in `backend`, and
`node src/history.test.mjs` in `frontend`.

## Limits

- All customers are made up.
- Bills are stored in the browser; only the history is stored in Hindsight.
- There is no login, so do not put real customer data on a public copy.
- Resetting the sample data does not clear the Hindsight bank.
