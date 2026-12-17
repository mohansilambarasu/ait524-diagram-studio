// Page test with stand-in AI replies, so it costs no AI calls.
// Start the app on 5242, then: node browser.cjs   (needs Playwright and Chrome)
const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const table=(name,...fields)=>({name,fields:fields.map(f=>({name:f,pk:false,fk:null})),x:null,y:null})
const drawn=(message,...tables)=>({message,diagram:{tables,lines:[]}})
const replies={
 'create student':drawn('Updated your diagram.',table('STUDENT','STUDENT_ID','NAME')),
 'add email to that table':{message:'Which table do you mean?',question:'Which table do you mean?',waiting:'add email to that table'},
 'STUDENT':drawn('Updated your diagram.',table('STUDENT','STUDENT_ID','NAME','EMAIL')),
}
;(async()=>{
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
fs.mkdirSync('.tmp',{recursive:true})
const context=await browser.newContext({viewport:{width:1340,height:820}}),sent=[],errors=[]
await context.route('**/api/chat',route=>{
 const body=route.request().postDataJSON();sent.push(body)
 route.fulfill({json:replies[body.text]||{message:'Noted.'}})
})
const p=await context.newPage()
p.setDefaultTimeout(4000)
p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
await p.goto(process.env.STUDIO_URL||'http://127.0.0.1:5242/')
const click=id=>p.click('#'+id),count=()=>p.locator('[data-id]').count()
const send=async text=>{await p.fill('#input',text);await click('send');await p.waitForSelector('#send:enabled')}

await send('create student');assert.equal(await count(),1)
await send('add email to that table')
await p.locator('.choices button').filter({hasText:'STUDENT'}).click()
await p.waitForSelector('#send:enabled')
assert.equal(sent.at(-1).waiting,'add email to that table')
await p.locator('[data-id]').filter({hasText:'EMAIL'}).waitFor()
await click('undo');assert.equal(await p.locator('[data-id]').filter({hasText:'EMAIL'}).count(),0);await click('redo')

await click('fresh');assert.equal(await count(),0)
await click('example');assert.equal(await count(),2)
await click('undo');assert.equal(await count(),0);await click('redo')
await click('arrange');await click('plus');await click('fit')
await p.reload();await p.waitForSelector('[data-id]');assert.equal(await count(),2)
for(const ext of ['SVG','PNG','JSON']){
 await click('exportBtn')
 const download=p.waitForEvent('download')
 await p.getByText(ext+' ·').click()
 await (await download).saveAs('.tmp/sample.'+ext)
 assert.ok(fs.statSync('.tmp/sample.'+ext).size>50)
}
await click('fresh')
await p.setInputFiles('#file','.tmp/sample.JSON')
await p.waitForSelector('[data-id]');assert.equal(await count(),2)
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(400)
assert.ok(await p.locator('#send').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight))

// dictation, with a stand-in for the browser's speech service
const voice=await context.newPage()
voice.on('pageerror',e=>errors.push(e.message));voice.on('dialog',d=>d.accept())
await voice.addInitScript(()=>{window.SpeechRecognition=class{
 constructor(){window.mic=this;this.starts=0;this.done=[]}
 start(){this.starts++;this.done=[]}
 stop(){this.onend()}
 abort(){this.onend()}
 say(text,final=true){
  const r=Object.assign([{transcript:text}],{isFinal:final})
  this.onresult({resultIndex:this.done.length,results:[...this.done,r]})
  if(final)this.done.push(r)
 }
}})
await voice.goto(p.url());await voice.waitForSelector('#send')
const box=()=>voice.inputValue('#input'),say=(t,f)=>voice.evaluate(([t,f])=>window.mic.say(t,f),[t,f])
await voice.click('#voice')
await say('create a student table with student',false)
await say('create a student table full stop')
await voice.evaluate(()=>window.mic.onend())  // a silence ends the browser's session
assert.equal(await voice.evaluate(()=>window.mic.starts),2)
await say('create a course table')
assert.equal(await box(),'create a student table. create a course table')
await voice.click('#send');await voice.waitForSelector('#send:enabled')
assert.equal(await box(),'')
assert.match(await voice.textContent('#voice'),/Dictate/)

assert.deepEqual(errors,[])
console.log('Chrome passed')
}finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
