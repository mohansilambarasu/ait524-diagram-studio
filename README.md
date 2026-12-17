# Diagram Studio · AIT 524

**Type or dictate a database design and get the ERD/EERD in course notation.** The LLM draws only what the student states. It never designs, solves or grades.

**[Live demo](https://ait524-diagram-studio.vercel.app)** · Python · FastAPI · Pydantic · Groq LLM · JavaScript · SVG · Vercel

## The problem

Database students spend real time placing boxes and connectors. General AI tools remove that work by **designing the database for them**, which removes the learning. This tool automates the drawing and **leaves every design decision to the student**.

## How it works

```mermaid
flowchart LR
    A[Text or speech] --> B[Intent filter] --> C[LLM: JSON operations] --> D[Grounding guardrails] --> E[SVG diagram]
    D -- "fixable error, one retry" --> C
```

## AI engineering

- **LLM as a translator, not an author:** free-form language becomes **structured JSON output** limited to six drawing operations.
- **Grounding guardrails:** new names must appear in the student's words, and keys, cardinality, line styles and deletions apply **only when the message asks for them**, which limits **hallucinated details**.
- **Prompt-injection and misuse defense:** obvious role-play and "solve my assignment" requests are **blocked before the model call**, and every reply is built from **fixed templates**.
- **Bounded self-correction:** a rule violation is sent back to the model as feedback for **one retry**.
- **Clarification over guessing:** ambiguous requests get a question, and the pending message is **carried into the next turn**.
- **Context engineering:** the model receives a **compact view of the current canvas**, not the chat history.
- **Reliability and cost control:** **model fallback** on rate limits, **daily and per-minute caps**, and output **token budgets** scaled to input length.
- **Evaluation and observability:** offline guardrail tests, a **live-model evaluation suite**, and **structured logs** with no student text.

## Engineering decisions

| Decision | Why | Trade-off |
|---|---|---|
| **LLM-first** over a rule-based parser | The parser passed its known cases but failed on real phrasing | Each drawing message costs a model call |
| **Deterministic checks** after the model | A prompt alone cannot stop invented details | Sometimes skips a correct item |
| **No agent framework or RAG** | One message maps to one set of operations | A broader assistant would need more |
| **Custom SVG renderer** | Exact control of course notation | Simpler auto-layout |
| **No accounts**, saved per browser tab | Little student data to protect | Export is needed to keep work |

## Results

- **Iterated through** a form editor, a command grammar, a rules-first hybrid and the current **LLM-first design**.
- **18/18** offline tests pass.
- **22/26** on the first full live evaluation. The four failures were fixed and passed on rerun. The full suite has not been rerun on the final code.
- **9/9** steps of a course sample diagram drawn correctly on the live site, at about **0.4 to 1.2 s** server time per message.

## My role

**User research** (seven ERD tools compared), **product design**, **LLM pipeline**, backend, frontend, **testing** and **deployment**, as research assistant work at George Mason University.

## Run locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env   # add your Groq API key
.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 5242
```

Open http://127.0.0.1:5242. Tests: `.venv/bin/python -m unittest` (no AI calls) and `.venv/bin/python evaluate.py` (live model).

## Limitations

No self-relationships, repeated relationships, weak entities or multivalued attributes. Guardrails are conservative and cannot guarantee correct interpretation. Messages and diagrams are sent to Groq, and browser dictation may use a separate speech service.
