import {layout,drawing,bounds} from './view.js'
const $=id=>document.getElementById(id),svg=$('canvas'),model=()=>doc
const empty=()=>({tables:[],lines:[]})
let doc=empty(),past=[],future=[],pending=null,zoom=1,cx=0,cy=0,drag=null
let waiting='',messages=[]
const snapshot=()=>doc
async function post(path,data={}){
 const r=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const v=await r.json()

 if(!r.ok||v.error)throw Error(v.error||'Request failed.')
 return v
}
function diagram(){
 return {tables:doc.tables.map(({name,fields,x,y})=>({name,fields,x,y})),lines:doc.lines}
}
function save(){
 try{sessionStorage.setItem('studio',JSON.stringify(project()));$('save').textContent='Saved in tab'}
 catch{$('save').textContent='Unsaved · Export a copy'}
}
function chat(){
 $('thread').replaceChildren()
 const intro='Hi! Tell me what you’d like to draw. Type or dictate your design decisions, and I’ll turn them into a diagram using AIT 524 notation.'
 for(const [role,text] of [['assistant',intro],...messages]){
 const a=document.createElement('article'),b=document.createElement('b')
 b.textContent=role==='user'?'You':'Studio';a.className=role;a.append(b,document.createTextNode(text));$('thread').append(a)
 }
 if(waiting&&messages.at(-1)?.[1].endsWith('Which table do you mean?')){
 const choices=document.createElement('div')
 choices.className='choices'
 for(const table of doc.tables)button(choices,table.name,()=>{$('input').value=table.name;$('send').click()})
 $('thread').append(choices)
 }
 $('thread').scrollTop=$('thread').scrollHeight
 $('cancel').hidden=!waiting
}
function clear(){
 waiting='';$('feedback').textContent='';paint();chat()
}
function commit(next){
 past.push(snapshot());if(past.length>50)past.shift();future=[];doc=next;save()
}
function camera(){
 const w=svg.clientWidth/zoom,h=svg.clientHeight/zoom
 svg.setAttribute('viewBox',[cx-w/2,cy-h/2,w,h].join(' '));$('level').textContent=Math.round(zoom*100)+'%'
}
function fit(){
 const [x,y,w,h]=bounds(model())
 cx=x+w/2;cy=y+h/2;zoom=Math.min(1.1,(svg.clientWidth-20)/w,(svg.clientHeight-100)/h)
 zoom=Math.max(.001,zoom);camera()
}
function paint(refit=true){
 const d=model()
 svg.innerHTML=drawing(d)
 $('empty').hidden=!!d.tables.length||!!pending
 $('badge').className=pending?'proposal':'pill'
 $('badge').textContent=pending?'◌ Preview':'○ Canvas'
 $('count').textContent=d.tables.length+' entities · '+d.lines.length+' connections'
 $('undo').disabled=!past.length||!!pending;$('redo').disabled=!future.length||!!pending
 $('arrange').disabled=!doc.tables.length||!!pending;$('exportBtn').disabled=!!pending
 if(refit)fit()
}
for(const id of ['undo','redo']){
 $(id).onclick=()=>{
 const a=id==='undo'?past:future,b=id==='undo'?future:past
 if(!a.length)return
 b.push(snapshot());doc=a.pop();clear();messages.push(['assistant',id==='undo'?'Undid the last change.':'Restored the change.']);chat();save()
 }
}
$('name').oninput=save
$('arrange').onclick=()=>{commit(layout(structuredClone(doc),true));clear()}
$('fit').onclick=fit;$('level').onclick=()=>{zoom=1;camera()}
for(const id of ['minus','plus'])$(id).onclick=()=>{zoom=Math.max(.001,Math.min(4,zoom*(id==='plus'?1.2:1/1.2)));camera()}
new ResizeObserver(fit).observe(svg)
svg.onpointerdown=e=>{
 const name=e.target.closest('[data-id]')?.dataset.id
 drag={x:e.clientX,y:e.clientY,cx,cy,table:!pending&&doc.tables.find(t=>t.name===name),before:doc}
 svg.setPointerCapture(e.pointerId)
}
svg.onpointermove=e=>{
 if(!drag)return
 const dx=(e.clientX-drag.x)/zoom,dy=(e.clientY-drag.y)/zoom,t=drag.table
 if(t){
 doc=structuredClone(drag.before);Object.assign(doc.tables.find(r=>r.name===t.name),{x:t.x+dx,y:t.y+dy});paint(false)
 }else{cx=drag.cx-dx;cy=drag.cy-dy;camera()}
}
svg.onlostpointercapture=()=>{
 if(drag?.table&&doc!==drag.before){const next=doc;doc=drag.before;commit(next);paint(false)}
 drag=null
}
function button(parent,text,run){
 const b=document.createElement('button');b.textContent=text;b.onclick=run;parent.append(b)
}
function modal(title,desc,items){
 $('title').textContent=title;$('details').textContent=desc
 for(const [s,run] of items)button($('details'),s,()=>{$('modal').close();run()})
 $('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
function download(ext,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=($('name').value||'diagram')+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('exportBtn').onclick=()=>{
 const boundsList=bounds(doc),[,,w,h]=boundsList
 const file=new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+boundsList.join(' ')+'"><rect x="'+boundsList[0]+'" y="'+boundsList[1]+'" width="100%" height="100%" fill="white"/>'+drawing(doc)+'</svg>'],{type:'image/svg+xml'})
 modal('Export diagram','Choose a format for the current drawing.',[
 ['SVG · Scalable diagram',()=>download('svg',file)],
 ['PNG · White background',()=>{
 const img=new Image(),c=document.createElement('canvas'),scale=Math.min(2,7000/w,7000/h)
 c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale)
 img.onload=()=>{c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);c.toBlob(blob=>blob?download('png',blob):alert('Try SVG export.'))}
 img.onerror=()=>alert('Try SVG export.');img.src=URL.createObjectURL(file)
 }],
 ['JSON · Editable project including chat',()=>download('json',new Blob([JSON.stringify(project())]))]])
}
let mic,listening=false
$('voice').onclick=()=>{
 if(listening){listening=false;mic.stop();return}
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech)return alert('Use system dictation inside the text box.')
 if(!confirm('Your browser may send audio to its speech provider. Start dictation?'))return
 // keep listening through pauses, until the student presses Stop or Send
 const typed=$('input').value.trim()
 let spoken=''
 mic=new Speech();mic.lang='en-US';mic.continuous=true;mic.interimResults=true
 mic.onresult=e=>{
 let interim=''
 for(let i=e.resultIndex;i<e.results.length;i++){
 const said=e.results[i][0].transcript.trim()
 if(e.results[i].isFinal)spoken+=' '+said;else interim+=' '+said
 }
 // saying "full stop" or "next line" ends a sentence
 $('input').value=(typed+spoken+interim).trim().replace(/\s*\b(full stop|next line)\b\.?/gi,'.').slice(0,1600)
 }
 mic.onerror=e=>{
 if(e.error==='no-speech'||e.error==='aborted')return
 listening=false;alert('Dictation unavailable. Use system dictation or type your instruction.')
 }
 mic.onend=()=>{
 // the browser ends a session after a silence: start the next one
 if(listening){try{mic.start();return}catch{}}
 listening=false;$('voice').textContent='Dictate';$('input').focus()
 }
 try{mic.start();listening=true;$('voice').textContent='Stop listening'}catch{alert('Use system dictation.')}
}
// once a message is sent, late speech must not refill the box
function stopDictation(){
 if(!mic)return
 listening=false;mic.onresult=null;mic.abort();$('voice').textContent='Dictate'
}
function project(){return {name:$('name').value,diagram:diagram(),messages:messages.slice(-40),waiting}}
function insert(s){$('input').value+=($('input').value?' ':'')+s;$('input').focus()}
$('help').onclick=()=>modal('Example messages','Select a message to edit it before sending.',[
 'Create a BOOK table with attributes Book ID and Title.',
 'Mark Book ID as the primary key for BOOK.',
 'Create an entity called LOAN.',
 'Connect BOOK to LOAN one-to-many.',
 'Disconnect BOOK from LOAN.',
 'Add an attribute called Price to BOOK.'
].map(s=>[s,()=>insert(s)]))
$('fresh').onclick=()=>{
 if(!confirm('Replace your saved drawing and conversation? Export first to keep a copy.'))return
 doc=empty();messages=[];past=[];future=[];$('name').value='Untitled diagram';$('input').value='';clear();save()
}
$('cancel').onclick=()=>{waiting='';messages.push(['assistant','Cleared the pending question.']);chat();save()}
$('input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('send').click()}}
$('send').onclick=async()=>{
 const text=$('input').value.trim()
 if(!text||drag)return
 stopDictation();$('input').value=''
 messages.push(['user',text]);chat()
 $('feedback').textContent='Reading your message…'
 $('stage').inert=true;document.querySelector('header').inert=true;$('send').disabled=true;$('cancel').disabled=true
 try{
 const r=await post('api/chat',{text,diagram:diagram(),waiting})
 waiting=r.waiting||''
 messages.push(['assistant',r.message])
 if(r.diagram){
 const grew=r.diagram.tables.length!==doc.tables.length||r.diagram.lines.length!==doc.lines.length
 commit(layout(r.diagram,grew));paint()
 }else save()
 $('feedback').textContent=''
 }catch(e){$('feedback').textContent=e.message;if(!$('input').value)$('input').value=text}
 finally{
 $('stage').inert=false;document.querySelector('header').inert=false;$('send').disabled=false;$('cancel').disabled=false;chat()
 }
}
async function restore(p){
 const next=await post('api/import',p.diagram)
 if(typeof p.name!=='string'||typeof p.waiting!=='string'||!Array.isArray(p.messages)||!p.messages.every(m=>Array.isArray(m)&&['assistant','user'].includes(m[0])&&typeof m[1]==='string'))throw Error('Invalid project')
 doc=layout(next);past=[];future=[];messages=p.messages;waiting=p.waiting;$('name').value=p.name
 $('input').value='';chat();paint();save()
}
$('open').onclick=()=>$('file').click()
$('file').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f||!confirm('Replace the current workspace?'))return
 try{if(f.size>2000000)throw Error();await restore(JSON.parse(await f.text()))}
 catch{alert('Could not open this project. Choose a Diagram Studio JSON file.')}
}
$('example').onclick=()=>{
 const field=(name,pk=false,fk=null)=>({name,pk,fk})
 $('name').value='Music library'
 commit(layout({tables:[
 {name:'ARTIST',fields:[field('ARTIST_ID',true),field('NAME')]},
 {name:'ALBUM',fields:[field('ALBUM_ID',true),field('TITLE'),field('ARTIST_ID',false,'FK1')]}],
 lines:[{op:'connect',a:'ARTIST',b:'ALBUM',left:'1,1',right:'0,N',style:'dashed',label:'records'}]},true))
 messages=[['assistant','Sample loaded. Drag a table, export the diagram or describe a change. Choose New for an empty workspace.']]
 clear();save()
}
try{
 const raw=sessionStorage.getItem('studio')
 if(raw)await restore(JSON.parse(raw))
 else{paint();chat()}
}catch{paint();chat();$('feedback').textContent='Could not restore this tab. Open a saved JSON project.'}
