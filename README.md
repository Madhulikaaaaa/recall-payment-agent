# Recall

A payment follow-up agent for small shops that sell on credit. It remembers every promise, excuse and payment
using [Hindsight](https://hindsight.vectorize.io/) memory, then decides who to message, who to call, who to visit,
and who to leave alone today.

**The problem.** A cloth shop in Pune has lakhs of rupees out with its regular customers. Reminder apps send everyone
the same text. The owner knows that one customer only picks up the phone, another pays in two parts, and a third has cash
after the Saturday bazaar, but that knowledge lives in one person's head. Recall keeps it, and uses it.

## See it in 60 seconds

0. **Fool Recall**: you owe the shop Rs 50,000. Make excuses to two copies of the same AI. Both get the same
   instructions; only one gets what Hindsight remembers about you.
1. **Add customer, WhatsApp chat**: press *Try a sample chat*, then *Read this chat*. Recall finds the promises,
   payments and reasons in a Hinglish chat, works out which promised days went by, and saves only what you tick.
2. **Daily round**: press *Start today's round*. 15 identical reminders become 6 messages, 2 calls, 2 visits and 7
   customers left alone, each with the past event behind the decision. Nothing is sent until you approve it.
3. **Watch it learn**: press *Play*. With no history Recall suggests a standard reminder. After Ramesh misses a
   date and asks to pay in parts, it offers two instalments, and it opens with that on his next bill.
4. **Run live** (needs the backend): teaches a brand-new Hindsight memory the same history, one interaction at a time,
   and asks it again along the way. These answers are not scripted.
5. **Compare memory off and memory on** (at the end of Watch it learn): the same customer and bill, side by side.

## What it does

- Daily round: a decision and a draft for every open bill, approved one by one
- Pakka Meter: what a customer's promise has been worth so far, and what to expect from the next one
- WhatsApp import: an exported chat becomes a ledger history, so nobody types in years of promises
- Your style: change a draft before sending it, and the next drafts follow your greeting, language and length
- Your shop: which approach gets paid in which situation, used for new customers who have no history yet
- Watch it learn: rewind any customer and see the advice change with each interaction
- Dashboard, customer profiles, promise tracking and analytics worked out from recorded events
- Ask Recall: questions about one customer, answered from their record
- Voice entry and CSV import
- Two ledgers: a demo shop, and **My shop**, which starts empty and uses today's date

## Who decides what

Whether to message, call, visit or wait is decided by plain rules over the recorded events (`frontend/src/round.js`), so the
agent can never chase someone before the day they promised. What to say, and why, comes from Hindsight and Groq.

## How Recall uses Hindsight

| Step | When | Code |
| --- | --- | --- |
| retain | A promise, reply, payment or sent message is recorded | `Memory.retain` |
| reflect | A suggestion is needed with memory on: Hindsight analyses the history | `Memory.analyse` |
| recall | The matching memories go to Groq with that analysis, and Groq writes the suggestion | `Memory.recall` |
| reflect | Backup if Groq fails: Hindsight writes the suggestion itself | `Memory.recommend` |
| reflect | The owner asks a question about a customer | `Memory.reflect` |
| retain | The owner changes a draft before sending it | `Memory.retain_edit` |
| retain | A result is known: the running count for that approach is updated in place | `Memory.retain_lesson` |
| recall | A suggestion is needed: the owner's own wording, and the shop's counts for a new customer | `Memory.recall_shop` |
| recall | The game: this player's earlier excuses, in their own words | `Memory.records` |
| reflect | "What Hindsight learned about you" and about the shop | `Memory.learned` |

All of these are in `backend/memory.py`. One bank holds the business, and each memory is tagged
`customer:<id>` so histories never mix. A payment is saved with the approach that led to it,
so later suggestions can learn from what worked. Each memory is tagged by customer, invoice and event type, and carries the amount, promised date and
outcome where there is one. Evidence under a suggestion is the facts Hindsight returns; it words them itself, so check them
against the timeline.
Shop counts are tagged `lessons:<shop>` and edits `style:<writer>`, apart from any customer. Shop counts hold only a
situation, an approach and a result, never a customer's name. Edits keep the message as written, names included, and
are recalled only for the person who wrote them.

The Pakka Meter (`frontend/src/pakka.js`) is counted, not predicted: the share of the money owed that came within 7 days
of each promised day, before a new promise was needed, averaged over all promises whose day has passed.

A draft is rejected and written again if it offers a discount, asks for money by a day that has passed or claims something was sent or
attached (`backend/recommend.py`). In a chat, the words and dates always come from the chat itself, never from the model.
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

Open the address it prints, open the desk, click the shop name at the bottom left, and press **Sync memory** once (about two minutes for the demo ledger).
If the demo data changes, set a new `HINDSIGHT_BANK` name in `.env` before syncing, so old memories do not mix in.
On Groq's free tier a live round takes about a minute, and so does *Run live*.

Tests (no keys needed): `pip install httpx`, then `python test_app.py` in `backend`, and
`npm test` in `frontend`.

## Limits

- The demo ledger is synthetic: the shop, customers and amounts are invented.
- Groq's free plan allows about 100 requests a day for each model. When one is used up, Recall moves to the next in
  `GROQ_BACKUP_MODELS`. After that it falls back to fixed rules and says so.
- With one or two promises on record, the Pakka Meter is a hint, not a verdict.
- The chat reader takes the newest 120 messages, and sends them to Groq. Without Groq it uses a short phrase list.
- "Came in after your messages" means a payment followed a message. It does not prove the message caused it.
- The learning replay uses the fixed rules. Only *Run live* and suggestions marked Hindsight come from memory.
- Each live run and each game adds a new test customer's memories to the Hindsight bank.
- Bills are stored in the browser; only the history is stored in Hindsight.
- There is no login, so do not put real customer data on a public copy.
- Resetting the sample data does not clear the Hindsight bank.
