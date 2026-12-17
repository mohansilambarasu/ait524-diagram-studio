# Diagram Studio · AIT 524

Python 3.12, FastAPI, Pydantic and browser-native SVG. One service serves the UI and API. No student accounts. The browser saves one project per tab. JSON export includes the conversation and allows reopening. SVG and PNG are presentation exports. Loading a saved project sends the diagram to the local API for validation. Only drawing requests go to Groq. Browser dictation may use a separate speech service.

## Local setup

Use a project virtual environment. The current Mac workspace already has one installed. On a new machine create .venv with python3 -m venv .venv and run .venv/bin/pip install -r requirements.txt. Copy .env.example to .env and configure the key privately. Never publish .env or database files.

Run the app with `.venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port 5242` and open http://127.0.0.1:5242. Explore a sample diagram works without a key.

## How it works

The AI reads every drawing message (`agent.PROMPT`). It can only answer with drawing operations and fixed reply codes, so it never writes its own sentences to the student. `agent.py` then checks each operation against the student's words: names, keys, cardinality, line style, labels and removals that were not typed are not drawn. Obvious role-play and "solve my assignment" messages are refused before reaching the model. If an answer breaks a check that a second try can fix, the model is asked once more.

The client owns layout, display and undo. API endpoints are POST /api/chat and POST /api/import. A chat request carries the message, the diagram and any message still waiting for an answer. These checks are conservative and cannot guarantee fidelity or prevent all prompt manipulation.

## Limits

MODEL_NAME lists models in order of preference; the next one is used when the first is rate limited. MAX_DAILY_CALLS (70) and MAX_PER_MINUTE (20) cap AI requests for the whole app; a retry counts as a request. SQLite keeps the counters in studio.db (set DATABASE_URL for PostgreSQL; on Vercel, private Blob slots are used). Logs record model, timing and outcome, never student text or diagrams.

## Testing

- `.venv/bin/python -m unittest` checks the guard rules. No AI calls.
- `node browser.cjs` checks the page with stand-in AI replies, against a server on port 5242. No AI calls.
- `.venv/bin/python evaluate.py` sends 27 real messages to the model (about 30 calls, several minutes). Pass case numbers to run a few.

cases.csv keeps the earlier 40 research scenarios for reference; no script reads it now.
