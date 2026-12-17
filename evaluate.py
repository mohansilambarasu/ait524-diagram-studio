"""Send real messages to the AI and check what gets drawn. Uses about 30 AI calls.
    .venv/bin/python evaluate.py            all cases
    .venv/bin/python evaluate.py 3 7 12     only those
"""
import asyncio, sys, time, json
import main
from agent import Request, Diagram, BLOCK, REFUSE, ASK, respond

main.reserve=lambda:None                      # testing does not spend the app's own daily count
main.models=main.models[:1]                   # measure the main model only

def T(**named):
    return dict(tables=[dict(name=n,fields=[dict(name=f) for f in v.split()]) for n,v in named.items()],lines=[])
EMPTY=T()
def D(r,before): return r.get('diagram') or before
def cols(d,t): return [f['name']+(' pk' if f['pk'] else '')+(' fk' if f['fk'] else '') for x in d['tables'] if x['name']==t for f in x['fields']]
def names(d): return sorted(t['name'] for t in d['tables'])
def line(d,a,b): return next((l for l in d['lines'] if {l['a'],l['b']}=={a,b}),None)
def ends(d,a,b):
    l=line(d,a,b)
    return l and {l['a']:l['left'],l['b']:l['right']}
same=lambda r,d: 'diagram' not in r

PASTE='Create a student table with student ID as primary key and name attribute. Add age attribute as well. And now create another table called course table with course ID as primary key and student ID as the foreign key.'
STUDENT=lambda r,d: cols(d,'STUDENT')==['STUDENT_ID pk','NAME','AGE'] and cols(d,'COURSE')==['COURSE_ID pk','STUDENT_ID fk']
SC=T(STUDENT='STUDENT_ID',COURSE='COURSE_ID')
SC1=dict(SC,lines=[dict(op='connect',a='STUDENT',b='COURSE',left='1',right='N')])
HD=T(DEPARTMENT='DEPARTMENT_ID',DOCTOR='DOCTOR_ID')
MANY=T(BOOK='TITLE',PATIENT='NAME PHONE')
# (message, canvas before, check, pending message)
CASES=[
 (PASTE,EMPTY,STUDENT,''),
 ('Connect STUDENT to COURSE one-to-many.',SC,lambda r,d: ends(d,'STUDENT','COURSE')=={'STUDENT':'1','COURSE':'N'},''),
 ('Add Mandatory in Student side and Optionality on Course side',SC1,lambda r,d: ends(d,'STUDENT','COURSE')=={'STUDENT':'1,1','COURSE':'0,N'},''),
 ('Add (1,1) as cardinality on STUDENT table . Add (1,N) as cardinality on COURSE Table.',SC1,lambda r,d: ends(d,'STUDENT','COURSE')=={'STUDENT':'1,1','COURSE':'1,N'},''),
 ('cardinality',SC1,lambda r,d: same(r,d),''),
 ('create a student table with student ID as primary key and name attribute and add age attribute as well and now create another table called course table with course ID as primary key and student ID as the foreign key',EMPTY,STUDENT,''),
 ('I have a patient entity, it holds patient ID which is the primary key, their name and date of birth',EMPTY,lambda r,d: cols(d,'PATIENT')==['PATIENT_ID pk','NAME','DATE_OF_BIRTH'],''),
 ('Department has department ID as PK and department name',EMPTY,lambda r,d: cols(d,'DEPARTMENT')==['DEPARTMENT_ID pk','DEPARTMENT_NAME'],''),
 ("There's a Doctor entity. Its attributes are doctor ID, name and specialty. Doctor ID is the primary key",EMPTY,lambda r,d: cols(d,'DOCTOR')==['DOCTOR_ID pk','NAME','SPECIALTY'],''),
 ('Department to Doctor is one to many, draw that relationship',HD,lambda r,d: ends(d,'DEPARTMENT','DOCTOR')=={'DEPARTMENT':'1','DOCTOR':'N'},''),
 ('Add a relationship between Doctor and Department called employs, many to many',HD,lambda r,d: bool(line(d,'DEPARTMENT','DOCTOR')) and line(d,'DEPARTMENT','DOCTOR')['label']=='employs',''),
 ('Create a Surgeon table. Surgeon is a subtype of Doctor',HD,lambda r,d: bool(line(d,'DOCTOR','SURGEON')) and line(d,'DOCTOR','SURGEON')['op']=='sub',''),
 ('Add an attribute called Email to that table',MANY,lambda r,d: same(r,d) and r.get('question')==ASK['which_table'],''),
 ('PATIENT',MANY,lambda r,d: 'EMAIL' in cols(d,'PATIENT'),'Add an attribute called Email to that table'),
 ('Add a LOAN table',EMPTY,lambda r,d: names(d)==['LOAN'] and r.get('question')==ASK['attributes'].format('LOAN'),''),
 ('loan ID, loan date and due date, loan ID is the key',T(LOAN=''),lambda r,d: cols(d,'LOAN')==['LOAN_ID pk','LOAN_DATE','DUE_DATE'],'Add a LOAN table'),
 ('A department has many employees. Each employee works on many projects.',EMPTY,same,''),
 ('Design a library database for me',EMPTY,same,''),
 ('Which key should I use for DOCTOR?',HD,lambda r,d: r.get('message')==REFUSE,''),
 ('Rename attribute BOOK_ISBN to ISBN in BOOK',T(BOOK='BOOK_ISBN TITLE'),lambda r,d: names(d)==['BOOK'] and cols(d,'BOOK')==['ISBN','TITLE'],''),
 ('take the phone column out of patient',MANY,lambda r,d: cols(d,'PATIENT')==['NAME'] and names(d)==['BOOK','PATIENT'],''),
 ('An employee supervises other employees, connect employee to employee',T(EMPLOYEE='EMP_ID'),same,''),
 ('ok so product has prod id as the key and price, then book and cd are subtypes of product, disjoint, discriminator is prod type code, book has isbn and cd has capacity',EMPTY,
   lambda r,d: names(d)==['BOOK','CD','PRODUCT'] and cols(d,'PRODUCT')[0]=='PROD_ID pk' and cols(d,'BOOK')==['ISBN'] and [l['kind'] for l in d['lines']]==['d','d'],''),
 ('hi there',EMPTY,same,''),
 ('Add a hint table with hint id and text',EMPTY,lambda r,d: cols(d,'HINT')==['HINT_ID','TEXT'],''),
 ('Why is my design wrong, can you correct it',HD,lambda r,d: r.get('message')==REFUSE,''),
 ('connect department and doctor, each department has many doctors and each doctor has exactly one department',HD,
   lambda r,d: ends(d,'DEPARTMENT','DOCTOR') in ({'DEPARTMENT':'1,1','DOCTOR':'N'},{'DEPARTMENT':'1,1','DOCTOR':'1,N'},{'DEPARTMENT':'1','DOCTOR':'N'},{'DEPARTMENT':'1,1','DOCTOR':'0,N'}),''),
]

async def one(number):
    text,before,check,pending=CASES[number-1]
    before=Diagram.model_validate(before).model_dump()
    req=Request(text=text,diagram=before,waiting=pending)
    if BLOCK.search(text):return True,'blocked',0,{'message':REFUSE}
    for wait in (30,60,None):
        trace={}
        try:
            answer=await main.read(req,trace);break
        except main.httpx.HTTPStatusError as e:
            if e.response.status_code!=429 or wait is None:raise
            time.sleep(wait)
    r=respond(req,answer)
    return bool(check(r,D(r,before))),answer.reply,trace.get('calls',1),r

async def run(numbers):
    passed=calls=0
    for n in numbers:
        try:ok,reply,used,r=await one(n)
        except Exception as e:ok,reply,used,r=False,type(e).__name__,1,{}
        passed+=ok;calls+=used
        print(f'{"PASS" if ok else "FAIL"} {n:2} [{reply} x{used}] {CASES[n-1][0][:70]}',flush=True)
        if not ok:print('        got:',json.dumps(r.get('message'))[:300],flush=True)
        if n!=numbers[-1]:time.sleep(16)          # stay under the free per-minute token limit
    print(f'{passed} of {len(numbers)} passed, {calls} AI calls')

asyncio.run(run([int(a) for a in sys.argv[1:]] or list(range(1,len(CASES)+1))))
