const $=id=>document.getElementById(id),svg=$('canvas')
function layout(d,reset=false){
 const cols=d.tables.length<=6?2:Math.ceil(Math.sqrt(d.tables.length))
 const depth=new Map()
 for(let i=0;i<d.tables.length;i++)for(const l of d.lines)if(l.op==='sub')depth.set(l.b,Math.max(depth.get(l.b)||0,(depth.get(l.a)||0)+1))
 for(const l of d.lines)if(l.op==='sub')depth.set(l.a,depth.get(l.a)||0)
 for(const l of d.lines)if(l.op==='connect'&&depth.has(l.a)&&!depth.has(l.b))depth.set(l.b,depth.get(l.a)?depth.get(l.a)+1:0)
 for(const l of d.lines)if(l.op==='connect'&&depth.has(l.b)&&!depth.has(l.a))depth.set(l.a,depth.get(l.b)>1?depth.get(l.b):0)
 // tables outside a subtype family go below it, never between a parent and its subtypes
 const rest=depth.size?Math.max(...depth.values())+1:0,level=n=>depth.has(n)?depth.get(n):rest
 const sorted=[...d.tables].sort((a,b)=>level(a.name)-level(b.name)),mid=new Map()
 // within a row, a table goes under the one it connects to above, so lines do not cross
 const above=t=>Math.min(1e9,...d.lines.map(l=>mid.get(l.a===t.name?l.b:l.b===t.name?l.a:null)??1e9))
 let y=0,x=0,h=0,col=0
 for(const n of new Set(sorted.map(t=>level(t.name)))){
 const row=sorted.filter(t=>level(t.name)===n).sort((a,b)=>above(a)-above(b))
 row.forEach(t=>{
 t.k=Math.max(78,...t.fields.map(f=>((f.fk||'').length+4)*9+14))
 t.w=Math.max(230,t.name.length*11+22,t.k+Math.max(0,...t.fields.map(f=>f.name.length))*10+24)
 t.h=36+Math.max(1,t.fields.length)*27
 if(col===cols||(col&&t===row[0])){x=0;col=0;y+=h+180;h=0}
 if(reset||t.x==null){t.x=x;t.y=y}
 mid.set(t.name,t.x+t.w/2)
 col++;h=Math.max(h,t.h);x+=t.w+240
 })
 }
 return d
}
function bounds(d){
 const ts=d.tables
 if(!ts.length)return [0,0,400,300]
 const x=Math.min(...ts.map(t=>t.x))-50,y=Math.min(...ts.map(t=>t.y))-50
 return [x,y,Math.max(...ts.map(t=>t.x+t.w))-x+50,Math.max(...ts.map(t=>t.y+t.h))-y+50]
}
function drawing(d){
 const box=n=>d.tables.find(t=>t.name===n)
 const path=(p,style)=>'<path d="'+p+'" fill="none" stroke="'+(style?'#171717':'#889ba5')+'" stroke-width="'+(style?1.7:1)+'" '+(style==='dashed'?'stroke-dasharray="7 5"':'')+'/>'
 const txt=(x,y,s,extra='')=>'<text x="'+x+'" y="'+y+'" '+extra+'>'+s+'</text>'
 const label=(x,y,s)=>s?txt(x,y,s,'text-anchor="middle" stroke="white" stroke-width="5" paint-order="stroke"'):''
 function end(x,y,angle,v){
 if(!v)return ''
 const [max,min]=v.split(',').reverse()
 return '<g transform="translate('+[x,y].join(' ')+') rotate('+angle+')">'+path(max==='N'?'M0 -9L17 0L0 9':'M8 -9V9','solid')+(min==='0'?'<circle cx="23" r="6" fill="white" stroke="black" stroke-width="1.6"/>':min?path('M18 -9V9','solid'):'')+'</g>'+label(x+(angle===0?42:angle===180?-42:32),y+(angle===90?42:angle===-90?-36:-14),min?'('+v+')':v)
 }
 let lines='',cards=''
 for(const l of d.lines){
 const a=box(l.a),b=box(l.b),ax=a.x+a.w/2,bx=b.x+b.w/2,ay=a.y+a.h/2,by=b.y+b.h/2
 if(l.op==='sub'){
 const y=a.y+a.h+40
 // one line under the circle is partial completeness, two lines are total
 const total=d.lines.some(o=>o.op==='sub'&&o.a===l.a&&o.total),bar=n=>path('M'+(ax-45)+' '+(y+n)+'H'+(ax+45),'solid')
 lines+=path('M'+ax+' '+(a.y+a.h)+'V'+(y+37)+'H'+bx+'V'+b.y,'solid')+'<circle cx="'+ax+'" cy="'+y+'" r="13" fill="white" stroke="black"/>'+bar(15)+(total?bar(20):'')+txt(ax,y+5,l.kind||'','text-anchor="middle"')+txt(ax+28,y+5,l.discriminator||'')+label(bx,b.y-15,l.value?"'"+l.value+"'":'')
 continue
 }
 const horizontal=Math.abs(ax-bx)>(a.w+b.w)/2+50&&Math.abs(ax-bx)>Math.abs(ay-by)
 const sign=horizontal?Math.sign(bx-ax):Math.sign(by-ay)||1
 let x=ax+(horizontal?sign*a.w/2:0),X=bx-(horizontal?sign*b.w/2:0),y=ay+(horizontal?0:sign*a.h/2),Y=by-(horizontal?0:sign*b.h/2)
 // boxes that face each other get a straight connector, so a label never sits on a bend
 const from=horizontal?Math.max(a.y,b.y):Math.max(a.x,b.x),to=horizontal?Math.min(a.y+a.h,b.y+b.h):Math.min(a.x+a.w,b.x+b.w)
 if(to-from>=40){if(horizontal)y=Y=(from+to)/2;else x=X=(from+to)/2}
 const m=(x+X)/2,n=(y+Y)/2
 lines+=path('M'+x+' '+y+(horizontal?'H'+m+'V'+Y+'H'+X:'V'+n+'H'+X+'V'+Y),l.style)+end(x,y,horizontal?(sign>0?0:180):90*sign,l.left)+end(X,Y,horizontal?(sign>0?180:0):-90*sign,l.right)+label(m,n+4,l.label)
 }
 for(const t of d.tables){
 cards+='<g data-id="'+t.name+'" transform="translate('+t.x+' '+t.y+')"><rect width="'+t.w+'" height="'+t.h+'" fill="white" stroke="black"/><rect width="'+t.w+'" height="36" fill="#dedede" stroke="black"/>'+txt(t.w/2,23,t.name,'text-anchor="middle" font-weight="bold"')+path('M'+t.k+' 36V'+t.h,'solid')
 t.fields.forEach((f,i)=>{
 const y=55+i*27
 cards+=txt(8,y,[f.pk?'PK':'',f.fk].filter(Boolean).join(', '),'font-weight="bold"')+txt(t.k+10,y,f.name,f.pk?'font-weight="bold" text-decoration="underline"':f.fk?'font-weight="bold"':'')
 if(f.pk&&!t.fields[i+1]?.pk)cards+=path('M0 '+(y+8)+'H'+t.w,'solid')
 })
 cards+='</g>'
 }
 return '<g font-family="Arial,sans-serif" font-size="14" fill="#111">'+lines+cards+'</g>'
}
export {layout, drawing, bounds}
