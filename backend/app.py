"""Recall API. Run from this folder: uvicorn app:app --reload"""
import asyncio
import logging
import os
from contextlib import asynccontextmanager
from datetime import date, timedelta
from datetime import date as Day
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from groq import AsyncGroq
from hindsight_client import Hindsight
from pydantic import BaseModel, Field

from advisor import Advisor
from memory import Memory
from recommend import checked, confidence

load_dotenv(Path(__file__).with_name(".env"))
log = logging.getLogger("recall")


class Invoice(BaseModel):
    id: str = Field(max_length=40)
    amount: float
    paid: float = 0
    due_date: date


class Event(BaseModel):
    date: date
    type: Literal["promise", "broken_promise", "payment", "reply", "message", "feedback"]
    invoice_id: str = Field(max_length=40)
    text: str = Field(min_length=1, max_length=500)
    amount: float | None = None
    promise_date: Day | None = None
    strategy: str | None = Field(default=None, max_length=60)


class Customer(BaseModel):
    id: str = Field(max_length=40)
    name: str = Field(max_length=80)
    business: str = Field(max_length=120)
    invoices: list[Invoice] = Field(default=[], max_length=50)
    events: list[Event] = Field(default=[], max_length=200)


class EventIn(BaseModel):
    customer: Customer
    event: Event


class AdviceIn(BaseModel):
    customer: Customer
    today: date
    use_memory: bool


class AskIn(BaseModel):
    customer: Customer
    question: str = Field(min_length=1, max_length=300)


class SyncIn(BaseModel):
    customers: list[Customer] = Field(max_length=100)


@asynccontextmanager
async def lifespan(app):
    url, key = os.getenv("HINDSIGHT_URL"), os.getenv("HINDSIGHT_API_KEY")
    groq_key = os.getenv("GROQ_API_KEY")
    client = Hindsight(base_url=url, api_key=key) if url and key else None
    app.state.memory = Memory(client, os.getenv("HINDSIGHT_BANK", "recall-desk")) if client else None
    app.state.advisor = (
        Advisor(AsyncGroq(api_key=groq_key), os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"))
        if groq_key
        else None
    )
    yield
    if client:
        await client.aclose()


app = FastAPI(title="Recall", lifespan=lifespan)

# ALLOWED_ORIGINS is a comma-separated list of frontend URLs allowed to call this backend.
# In production set it to your Vercel URL, e.g. https://recall-abc.vercel.app
# Leave unset to allow any origin (useful while deploying for the first time).
origins = [o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


def part(request: Request, name: str):
    value = getattr(request.app.state, name)
    if value is None:
        raise HTTPException(503, f"{name} is not configured. Check backend/.env.")
    return value


async def call(action):
    """Run a Hindsight or Groq call; report failure without leaking details."""
    try:
        return await action
    except Exception:
        log.exception("upstream call failed")
        raise HTTPException(502, "The memory or AI service did not respond.")


async def as_async(function, *args):
    """Lets call() report a bad AI reply the same way as a failed request."""
    return function(*args)


@app.get("/api/health")
def health(request: Request):
    return {"memory": request.app.state.memory is not None, "ai": request.app.state.advisor is not None}


@app.post("/api/events")
async def add_event(body: EventIn, request: Request):
    await call(part(request, "memory").retain(body.customer, body.event))
    return {"saved": 1}


@app.post("/api/sync")
async def sync(body: SyncIn, request: Request):
    memory = part(request, "memory")
    saved = 0
    for customer in body.customers:
        # Every memory carries its own date, so one customer's events can be saved together.
        await asyncio.gather(*(call(memory.retain(customer, event)) for event in customer.events))
        saved += len(customer.events)
    return {"saved": saved}


@app.post("/api/advice")
async def advice(body: AdviceIn, request: Request):
    """With memory: Hindsight reflect analyses, Groq writes. Reflect alone is the backup. Without: Groq."""
    customer, today = body.customer, body.today
    invoice = next((i for i in customer.invoices if i.amount > i.paid), None)
    if invoice is None:
        raise HTTPException(400, "Nothing is owed.")
    balance = invoice.amount - invoice.paid
    bill = f"Bill {invoice.id}: Rs {balance:,.0f} unpaid of Rs {invoice.amount:,.0f}, due {invoice.due_date}."
    level, basis = confidence(customer) if body.use_memory else ("low", "no history used")
    extra = {"confidence": level, "basis": basis}

    def reply(raw, evidence, source):
        result = checked(raw, balance, today)
        result["follow_up_date"] = result["follow_up_date"] or str(today + timedelta(days=3))
        if body.use_memory and not evidence:  # nothing on record for this customer
            extra.update(confidence="low", basis="no memories found, press Sync memory")
        return {**result, "evidence": evidence, "source": source, **extra}

    if not body.use_memory:
        advisor = part(request, "advisor")
        raw = await call(advisor.suggest(customer.name, bill, today, []))
        return await call(as_async(reply, raw, [], "groq"))

    memory = part(request, "memory")
    advisor = request.app.state.advisor
    if advisor:
        try:
            analysis, facts = await memory.analyse(customer, bill, today)
            memories = list(dict.fromkeys(facts + await memory.recall(customer)))[:20]
            raw = await advisor.suggest(customer.name, bill, today, memories, analysis)
            return reply(raw, raw["evidence"] or memories[:6], "reflect+groq")
        except Exception:
            log.exception("reflect with Groq failed, asking reflect alone")
    raw, evidence = await call(memory.recommend(customer, bill, today))
    return await call(as_async(reply, raw, evidence, "reflect"))


@app.post("/api/ask")
async def ask(body: AskIn, request: Request):
    return {"answer": await call(part(request, "memory").reflect(body.customer, body.question))}


# After `npm run build`, this one server also serves the website.
site = Path(__file__).parent.parent / "frontend" / "dist"
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="site")
