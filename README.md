<div align="center">

# Diagram Studio

**Turn typed or spoken database decisions into course-ready ER diagrams.**

[**Live demo**](https://ait524-diagram-studio.vercel.app) · [Quickstart](#quickstart) · [Architecture](#architecture) · [Evaluation](#evaluation) · [API](#api)

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic-E92063?logo=pydantic&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq-F55036)
![Vercel](https://img.shields.io/badge/Deployed_on-Vercel-000000?logo=vercel&logoColor=white)

<img src="docs/screenshot.png" alt="Diagram Studio drawing a hospital EERD from chat instructions" width="900">

</div>

## Overview

Database students spend time placing boxes and connectors. General AI tools remove that work by designing the database for them, which also removes the learning.

Diagram Studio automates **only the drawing**. The student makes every design decision; the model translates it into Crow's Foot notation.

## Features

- **Natural input.** Type or dictate, one change or a whole design at once.
- **Course notation.** PK/FK and composite keys, cardinality, identifying and non-identifying relationships, supertypes and subtypes.
- **Asks, never guesses.** Unclear requests get a short question, and the answer completes the original request.
- **Stays in its lane.** It draws; it does not design, grade or explain.
- **No sign-up.** Undo, redo, drag, auto arrange, and export to SVG, PNG or editable JSON.

| You say | Diagram Studio |
|---|---|
| `Create STUDENT with STUDENT_ID as primary key` | Draws the table and marks the key |
| `Connect STUDENT to COURSE, one to many` | Adds a Crow's Foot relationship |
| `Add email to that table` | Asks which table you mean |
| `Which key should I use?` | Declines: the design is yours |

## Quickstart

Requires Python 3.12 and a [Groq](https://console.groq.com) API key.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env        # add your MODEL_API_KEY
.venv/bin/python -m uvicorn main:app --port 5242
```

Open http://127.0.0.1:5242. The built-in sample diagram works without a key.

## Architecture

```mermaid
sequenceDiagram
    autonumber
    actor S as Student
    participant A as App
    participant M as LLM
    participant G as Guardrails
    S->>A: Types or dictates a decision
    A->>A: Blocks advice and role-play
    A->>M: Message and current canvas
    M->>G: JSON drawing operations
    opt Fixable mistake (one retry)
        G->>M: What was wrong
        M->>G: Corrected JSON
    end
    G->>A: Only what passes the checks
    A->>S: Updated diagram or a question
```

### Design principles

| Principle | In practice | Trade-off |
|---|---|---|
| **The model proposes, code decides** | Every operation is checked against the student's words | A correct item is sometimes skipped |
| **No free-form model output** | Replies are built from fixed templates | Less conversational |
| **Language first** | The LLM replaced a rule-based parser that failed on real phrasing | A model call per drawing message |
| **As simple as the task allows** | Single model call; no agent framework or RAG | Deliberately narrow scope |
| **Own the rendering** | Custom SVG renderer for exact notation | Simpler auto-layout |

### Project structure

```text
agent.py          Prompt, data models, guardrails, replies
main.py           API, model calls, retry, fallback, limits
quota.py          Shared request caps on Vercel
web/              Chat, dictation, layout and SVG rendering
api/index.py      Vercel entry point
test_agent.py     Offline guardrail tests
evaluate.py       Live-model evaluation
browser.cjs       Browser test with stand-in model replies
```

## Reliability and safety

- **Structured output:** the model can return only six drawing operations, as JSON.
- **Grounding:** new names must appear in the student's words; keys, cardinality and deletions apply only when asked for.
- **Schema validation:** Pydantic validates each operation, so one bad item cannot corrupt the diagram.
- **Misuse defense:** obvious role-play and "solve my assignment" requests never reach the model.
- **Resilience:** one self-correction retry and a backup model on rate limits.
- **Cost control:** daily and per-minute caps, and output token budgets scaled to input size.
- **Privacy:** no accounts, and logs contain no message text or diagrams.

## Evaluation

| Check | Command | Latest result |
|---|---|---|
| Guardrail tests, no model calls | `.venv/bin/python -m unittest` | 18 / 18 pass |
| Live-model evaluation | `.venv/bin/python evaluate.py` | 22 / 26 on the first full run; the four failures passed on rerun |
| Course sample on the live site | Manual walkthrough | 9 / 9 steps drawn correctly |
| Server time per message | Production logs | 0.4 – 1.2 s |

The full live evaluation has not been rerun on the final code. `node browser.cjs` checks the interface and needs Playwright, Chrome and a running server.

## API

| Endpoint | Body | Returns |
|---|---|---|
| `POST /api/chat` | `{ text, diagram, waiting? }` | `message`, plus `diagram`, `question` and `waiting` when relevant, or `error` |
| `POST /api/import` | A diagram | The validated diagram |

Messages are limited to 1,600 characters, and diagrams to 40 tables and 100 connections.

## Configuration

| Variable | Purpose | Default |
|---|---|---|
| `MODEL_API_KEY` | Groq key, server side only | none |
| `MODEL_NAME` | Models in order of preference | `openai/gpt-oss-120b,openai/gpt-oss-20b` |
| `MAX_DAILY_CALLS` | Model requests per UTC day | `70` |
| `MAX_PER_MINUTE` | Model requests per minute | `20` |
| `DATABASE_URL` | Optional PostgreSQL for counters | SQLite |
| `BLOB_READ_WRITE_TOKEN` | Request counters on Vercel | none |

## Limitations

- Self-relationships, repeated relationships, weak entities and multivalued attributes are not supported.
- Guardrails are conservative and cannot guarantee correct interpretation. Review the diagram.
- Messages and diagrams are sent to Groq. Dictation may use your browser's speech service.

## Roadmap

- Recursive and repeated relationships
- Dictation testing with students
- A full rerun of the live evaluation and new, unseen assignments
- Faculty review of the notation

## About

Built as research assistant work at George Mason University: research on seven ERD tools, product design, LLM pipeline, full-stack development, testing and deployment.
