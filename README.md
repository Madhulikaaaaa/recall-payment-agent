# Recall

An AI payment follow-up agent for small businesses that sell on credit. It remembers each customer's promises using [Hindsight](https://hindsight.vectorize.io/) memory and suggests the next message with a reason.

## Status

Project setup only. Working now: a test that saves a memory and reads it back.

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

## Stack

FastAPI, React, Hindsight, Groq
