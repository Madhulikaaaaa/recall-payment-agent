"""Recall API. Run from this folder: uvicorn app:app --reload"""
import asyncio
import logging
import os
from contextlib import asynccontextmanager
from datetime import date, timedelta
from datetime import date as Day
from pathlib import Path
from typing import Annotated, Literal

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from groq import AsyncGroq
from hindsight_client import Hindsight
from pydantic import BaseModel, Field

from advisor import Advisor
from chat import checked_events, promised
from memory import Memory
from recommend import best_lesson, checked, confidence, signed_by_shop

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
    events: list[Event] = Field(default=[], max_length=1000)


class EventIn(BaseModel):
    customer: Customer
    event: Event


# Ids for a shop and for the person writing, made in the browser, so two shops never learn from each other.
ShopId = Annotated[str, Field(pattern=r"^[a-z0-9-]{8,48}$")]


class AdviceIn(BaseModel):
    customer: Customer
    today: date
    use_memory: bool
    shop: ShopId | None = None
    writer: ShopId | None = None
    shop_name: str = Field(default="", max_length=120)


class AskIn(BaseModel):
    customer: Customer
    question: str = Field(min_length=1, max_length=300)


class DuelIn(BaseModel):
    customer: Customer
    today: date
    text: str = Field(min_length=1, max_length=300)


class SyncIn(BaseModel):
    customers: list[Customer] = Field(max_length=100)


class ChatLine(BaseModel):
    date: date
    sender: Literal["customer", "owner"]
    text: str = Field(min_length=1, max_length=500)


class ChatIn(BaseModel):
    today: date
    lines: list[ChatLine] = Field(min_length=1, max_length=150)


class EditIn(BaseModel):
    writer: ShopId
    date: date
    draft: str = Field(min_length=1, max_length=600)
    sent: str = Field(min_length=1, max_length=600)


class Lesson(BaseModel):
    """How one approach has done so far in one situation, across the shop."""
    date: date
    situation: str = Field(max_length=60)
    approach: str = Field(max_length=60)
    tried: int = Field(ge=1)
    worked: int = Field(ge=0)
    days: int | None = None


class LessonsIn(BaseModel):
    shop: ShopId
    lessons: list[Lesson] = Field(max_length=200)


class LearnedIn(BaseModel):
    id: ShopId
    topic: Literal["style", "lessons"]


@asynccontextmanager
async def lifespan(app):
    url, key = os.getenv("HINDSIGHT_URL"), os.getenv("HINDSIGHT_API_KEY")
    groq_key = os.getenv("GROQ_API_KEY")
    client = Hindsight(base_url=url, api_key=key) if url and key else None
    app.state.memory = Memory(client, os.getenv("HINDSIGHT_BANK", "recall-desk")) if client else None
    app.state.advisor = (
        # No retries in the client: Advisor moves to the next model instead of waiting.
        Advisor(
            AsyncGroq(api_key=groq_key, max_retries=0),
            os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
            *(m.strip() for m in os.getenv("GROQ_BACKUP_MODELS", "qwen/qwen3.8-27b,openai/gpt-oss-20b").split(",") if m.strip()),
        )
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


async def in_batches(actions, size=20):
    """A long chat can hold a hundred memories. Save some at a time, not all at once."""
    actions = list(actions)
    for start in range(0, len(actions), size):
        await asyncio.gather(*(call(action) for action in actions[start:start + size]))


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
        await in_batches(memory.retain(customer, event) for event in customer.events)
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
        result["message"] = signed_by_shop(result["message"], customer.business, body.shop_name)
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
            # Someone who has paid or missed before is judged on that. The shop's lessons are for the rest.
            known = any(e.type in ("payment", "broken_promise") for e in customer.events)
            # Three separate questions to Hindsight, asked together: the owner is waiting.
            (analysis, facts), recalled, shop = await asyncio.gather(
                memory.analyse(customer, bill, today),
                memory.recall(customer),
                shop_knowledge(memory, None if known else body.shop, body.writer),
            )
            memories = brief(facts + recalled)
            shop["lessons"] = best_lesson(shop["lessons"], invoice.due_date, today)
            raw = await advisor.suggest(customer.name, bill, today, memories, analysis, shop_name=body.shop_name, **shop)
            result = reply(raw, raw["evidence"] or memories[:6], "reflect+groq")
            result["shop_evidence"] = raw["shop_evidence"]
            result["style_edits"] = len(shop["style"])
            if not memories and raw["shop_evidence"]:
                result["basis"] = "no history yet, so this uses what worked for similar customers"
            return result
        except Exception:
            log.exception("reflect with Groq failed, asking reflect alone")
    raw, evidence = await call(memory.recommend(customer, bill, today))
    return await call(as_async(reply, raw, evidence, "reflect"))


def brief(memories, most=10):
    """The first few memories, without Hindsight's "Involving" notes: the analysis already covers the rest."""
    short = (" | ".join(p for p in m.split(" | ") if not p.startswith("Involving:")) for m in memories)
    return list(dict.fromkeys(short))[:most]


async def shop_knowledge(memory, shop, writer):
    """What the shop and its owner have taught Recall. Useful, never essential: advice goes ahead without it."""
    async def recall(owner, topic):
        try:
            return await memory.recall_shop(owner, topic) if owner else []
        except Exception:
            log.exception("%s unavailable", topic)
            return []

    lessons, style = await asyncio.gather(recall(shop, "lessons"), recall(writer, "style"))
    return {"lessons": lessons, "style": style}


@app.post("/api/chat")
async def read_chat(body: ChatIn, request: Request):
    """Finds promises, payments and excuses in a WhatsApp chat. Saves nothing: the owner confirms first."""
    lines = [line for line in body.lines if line.date <= body.today]
    if not lines:
        return {"events": []}
    found = await call(part(request, "advisor").read_chat(lines, body.today))
    return {"events": checked_events(found, lines)}


@app.post("/api/duel")
async def duel(body: DuelIn, request: Request):
    """The game: the same model answers the same excuse twice, once with Hindsight's records and once without."""
    memory, advisor = part(request, "memory"), part(request, "advisor")
    owed = sum(i.amount - i.paid for i in body.customer.invoices)
    records = await call(memory.records(body.customer))
    asks = [advisor.answer(body.text, owed, body.today, r) for r in ([[], records] if records else [[]])]
    answers = await call(asyncio.gather(*asks))
    plain, recall = answers[0], answers[-1]  # on the first turn nobody remembers anything: one answer for both
    day = promised(recall["promise_date"], body.today) if recall["type"] == "promise" else None
    return {
        "plain": plain["reply"],
        "recall": recall["reply"],
        "type": "promise" if recall["type"] == "promise" else "reply",
        "promise_date": day,
        "records": len(records),
    }


@app.post("/api/style")
async def style(body: EditIn, request: Request):
    await call(part(request, "memory").retain_edit(body.writer, body.date, body.draft, body.sent))
    return {"saved": 1}


@app.post("/api/lessons")
async def lessons(body: LessonsIn, request: Request):
    memory = part(request, "memory")
    await in_batches(memory.retain_lesson(body.shop, item) for item in body.lessons)
    return {"saved": len(body.lessons)}


@app.post("/api/learned")
async def learned(body: LearnedIn, request: Request):
    return {"answer": await call(part(request, "memory").learned(body.id, body.topic))}


@app.post("/api/ask")
async def ask(body: AskIn, request: Request):
    return {"answer": await call(part(request, "memory").reflect(body.customer, body.question))}


# After `npm run build`, this one server also serves the website.
site = Path(__file__).parent.parent / "frontend" / "dist"
if site.is_dir():
    app.mount("/", StaticFiles(directory=site, html=True), name="site")
