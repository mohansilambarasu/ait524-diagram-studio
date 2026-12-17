import os, sqlite3, json, time, uuid, asyncio
from datetime import datetime, timezone
from pathlib import Path
from contextlib import contextmanager
import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, Request as HTTPRequest
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from pydantic import ValidationError
from agent import Request, Diagram, Answer, PROMPT, REFUSE, BLOCK, context, problems, respond
from quota import reserve_blob, Limit

ROOT=Path(__file__).parent
load_dotenv(ROOT/'.env')
app=FastAPI(docs_url=None,redoc_url=None,openapi_url=None)
limit=int(os.getenv('MAX_DAILY_CALLS','70'))
minute=int(os.getenv('MAX_PER_MINUTE','20'))
# tried in order: when one model has used up its free allowance, the next one answers
models=[m.strip() for m in os.getenv('MODEL_NAME','openai/gpt-oss-120b,openai/gpt-oss-20b').split(',') if m.strip()]
key=os.getenv('MODEL_API_KEY','')
url=os.getenv('DATABASE_URL')
hosted=os.getenv('VERCEL')=='1'

@contextmanager
def database():
    if url:
        import psycopg
        db=psycopg.connect(url,connect_timeout=5)
    else:
        db=sqlite3.connect(('/tmp/studio.db' if hosted else ROOT/'studio.db'),timeout=5)
    try:
        with db: yield db
    finally: db.close()

with database() as db:
    db.execute('CREATE TABLE IF NOT EXISTS budget (period TEXT PRIMARY KEY, used INTEGER NOT NULL)')

def reserve():
    """Count one AI request against the daily and per-minute caps."""
    if hosted and not url:return reserve_blob(limit,minute)
    now=datetime.now(timezone.utc)
    with database() as db:
        for period,cap,when in [(now.strftime('%Y-%m-%d'),limit,'tomorrow'),(now.strftime('%Y-%m-%dT%H:%M'),minute,'in a minute')]:
            sql='INSERT INTO budget VALUES (?,1) ON CONFLICT(period) DO UPDATE SET used=budget.used+1 WHERE budget.used < ? RETURNING used'
            if cap<1 or not db.execute(sql.replace('?','%s') if url else sql,(period,cap)).fetchone():
                raise Limit(f'Drawing limit reached. Please try again {when}.')

async def ask_model(messages,size,trace):
    await asyncio.to_thread(reserve)
    async with httpx.AsyncClient(timeout=25) as client:
        for model in models:
            response=await client.post('https://api.groq.com/openai/v1/chat/completions',headers={'Authorization':'Bearer '+key},
                json=dict(model=model,temperature=0,max_completion_tokens=min(2800,900+size),reasoning_effort='low',
                          response_format={'type':'json_object'},messages=messages))
            trace.update(model=model,http=response.status_code)
            if response.status_code!=429:break
    response.raise_for_status()
    return response.json()['choices'][0]['message']['content']

async def read(req,trace):
    """Ask the model; if its answer breaks a rule, tell it what was wrong and ask once more."""
    messages=[dict(role='system',content=PROMPT),dict(role='user',content=context(req))]
    first=None
    for attempt in (1,2):
        trace['calls']=attempt
        content=None
        try:
            content=await ask_model(messages,len(req.text),trace)
            answer=Answer.model_validate_json(content)
            found=problems(req,answer)
            if not found:return answer
            first=answer
        except ValidationError:found=['The answer was not the JSON format described.']
        except (httpx.HTTPError,Limit):
            if first:return first     # keep the usable first answer
            raise
        if attempt==1:
            messages+=[dict(role='assistant',content=content or '{}'),
                       dict(role='user',content='Problems: '+' '.join(found[:6])+' Answer again with the corrected JSON, using only what the student said.')]
    return first

@app.middleware('http')
async def headers(r:HTTPRequest,call_next):
    if r.method=='POST':
        if r.headers.get('content-type')!='application/json' or r.headers.get('sec-fetch-site')=='cross-site':
            return JSONResponse({'error':'Unsupported request'},403)
        size=r.headers.get('content-length','')
        if not size.isdigit() or int(size)>250000:return JSONResponse({'error':'Project too large'},413)
    response=await call_next(r)
    response.headers['Content-Security-Policy']="default-src 'self'; img-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'"
    response.headers['Cache-Control']='no-store'
    response.headers['X-Content-Type-Options']='nosniff'
    return response

@app.exception_handler(RequestValidationError)
async def invalid(r,e): return JSONResponse({'error':'Check the project format and message length (1,600 characters).'},422)

@app.get('/')
async def home(): return FileResponse(ROOT/'web/page.html')

@app.post('/api/import')
async def validate(d:Diagram): return d

@app.post('/api/chat')
async def chat(req:Request):
    if BLOCK.search(req.text):return {'message':REFUSE}
    if not key or (hosted and not url and not os.getenv('BLOB_READ_WRITE_TOKEN')):
        return {'error':'AI is not set up. Try the sample diagram.'}
    start,trace=time.monotonic(),dict(id=uuid.uuid4().hex,outcome='error')
    try:
        answer=await read(req,trace)
        if answer is None:return {'error':'I couldn’t read that one. Nothing changed; please try once more.'}
        result=respond(req,answer)
        trace['outcome']='draw' if 'diagram' in result else answer.reply
        return result
    except Limit as e:return {'error':str(e)}
    except httpx.HTTPStatusError as e:
        busy=e.response.status_code==429
        return {'error':'The free AI allowance is used up for now. Your work is unchanged.' if busy else 'The drawing service is unavailable. Your work is unchanged.'}
    except Exception as e:
        trace['error']=type(e).__name__
        return {'error':'The drawing service is unavailable. Your work is unchanged.'}
    finally:
        trace['ms']=round((time.monotonic()-start)*1000)
        print(json.dumps(dict(event='studio.chat',**trace)),flush=True)   # no student text is logged

app.mount('/',StaticFiles(directory=ROOT/'web'))
