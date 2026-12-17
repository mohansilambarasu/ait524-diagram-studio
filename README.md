<div align="center">

# Diagram Studio

**Describe your database design. Get the ERD.**<br>
The AI draws what you say. It never designs for you.

### [Try the live demo →](https://ait524-diagram-studio.vercel.app)

![Python](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![Pydantic](https://img.shields.io/badge/Pydantic-E92063?logo=pydantic&logoColor=white)
![Groq](https://img.shields.io/badge/LLM-Groq-F55036)
![Vercel](https://img.shields.io/badge/Vercel-000000?logo=vercel&logoColor=white)

<img src="docs/screenshot.png" alt="Diagram Studio drawing a hospital EERD from chat instructions" width="900">

</div>

## Why

Database students lose time placing boxes and connectors. General AI tools save that time by **doing the design**, which removes the learning. This automates **only the drawing**.

## How it works

```mermaid
flowchart TD
    A([Type or dictate]) --> B{Asking for answers<br/>or role-play?}
    B -->|Yes| R[Fixed refusal<br/>no model call]
    B -->|No| C[LLM turns words into<br/>JSON drawing operations]
    C --> D{Guardrails:<br/>did the student say it?}
    D -->|Yes| E([Diagram updates])
    D -->|Unclear| F[Asks a question]
    D -->|No| G[Left out, with the reason]
    D -.->|Fixable mistake: one retry| C

    classDef ai fill:#e0f2ef,stroke:#137869,color:#0b3b34
    classDef check fill:#fff4d6,stroke:#b7791f,color:#4a2f05
    classDef stop fill:#fde8e8,stroke:#c53030,color:#5b1111
    class C ai
    class B,D check
    class R,G stop
```

## Making the LLM reliable

| Technique | What it does |
|---|---|
| **Structured output** | The model can only return six drawing operations as JSON |
| **Grounding guardrails** | New names must be in the student's words. Keys, cardinality and deletions apply only when asked for |
| **Misuse defense** | Obvious role-play and "solve my assignment" requests never reach the model |
| **Fixed replies** | The student never reads free-form model text |
| **Bounded self-correction** | A rule violation goes back to the model for one retry |
| **Context engineering** | The model sees a compact view of the canvas, not the chat history |
| **Fallback and cost control** | Backup model on rate limits, request caps, token budgets |
| **Evaluation and observability** | Offline tests, live-model evals, logs without student text |

## Engineering decisions

| Chose | Over | Because | Cost |
|---|---|---|---|
| **LLM first** | Rule-based parser | The parser failed on real phrasing | A model call per drawing message |
| **Checks in code** | Prompt instructions alone | Prompts cannot stop invented details | Sometimes skips a correct item |
| **Single model call** | Agent framework or RAG | One message maps to one set of operations | Narrow scope |
| **Own SVG renderer** | Diagram library | Exact course notation | Simpler auto-layout |

## Results

| Check | Result |
|---|---|
| Offline guardrail tests | **18 / 18** pass |
| First full live-model evaluation | **22 / 26**. The four failures passed on rerun; no full rerun on the final code |
| Course sample on the live site | **9 / 9** steps drawn correctly |
| Server time per message | **0.4 – 1.2 s** |

## Run it

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env   # add your Groq API key
.venv/bin/python -m uvicorn main:app --port 5242
```

Open http://127.0.0.1:5242. Test with `.venv/bin/python -m unittest` (no AI calls) or `.venv/bin/python evaluate.py` (live model).

## Scope

**My role:** user research (seven ERD tools compared), product design, LLM pipeline, full-stack build, testing and deployment, as research assistant work at George Mason University.

**Not supported yet:** self-relationships, repeated relationships, weak entities, multivalued attributes. Messages and diagrams are sent to Groq, and dictation may use your browser's speech service.
