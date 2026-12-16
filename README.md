# Recall

An AI payment follow-up agent for small businesses that sell on credit. It remembers each customer's promises using [Hindsight](https://hindsight.vectorize.io/) memory and suggests the next message with a reason.

## Status

Working now: the memory test, sample data and the interface. Suggestions in the interface are rule-based previews; Hindsight and Groq are not connected to it yet. Changes made on screen are saved only in the browser.

## Planned

- Customer list with unpaid bills
- Record each reply and payment
- Suggested follow-up message, with the reason
- Memory on/off switch to compare advice

All sample customer data is made up.

## Run the memory test

```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate    Mac/Linux: source venv/bin/activate
pip install -r requirements.txt
```

Copy `.env.example` to `.env` inside `backend`, add your keys, then:

```bash
python test_memory.py
```

## Run the interface

```bash
cd frontend
npm install
npm run dev
```

Then open the address it prints.

## Stack

FastAPI, React, Hindsight, Groq
