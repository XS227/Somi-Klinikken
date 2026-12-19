import {catalog,available,finish} from './demo.js'
const el=id=>document.getElementById(id)
const treatment=el('treatment'),person=el('person'),go=el('continue'),dialog=document.querySelector('dialog')
const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const base=new Date(now+'T12:00Z')
const fmt=(d,options)=>new Intl.DateTimeFormat('nb-NO',{timeZone:'UTC',...options}).format(d)
const short=d=>fmt(new Date(d+'T12:00Z'),{day:'numeric',month:'long'})
let offset=0,day,slot,slots=[],request=0,done=false,services=[]
const service=()=>services.find(x=>x.id===treatment.value)
const staff=()=>service().staff.find(x=>x.id===person.value)
function choices(select,list){select.replaceChildren(...list.map(x=>new Option(x.name,x.id)))}
function btn(text,pressed,action){
 const b=document.createElement('button')
 b.textContent=text
 b.setAttribute('aria-pressed',String(pressed))
 b.onclick=action
 return b
}
function summary(){
 go.disabled=!slot
 el('summary').textContent=slot?short(day)+' kl. '+slot.time+' · '+staff().name:'Velg et klokkeslett'
}
function times(){
 el('times').replaceChildren()
 el('date').textContent=day?short(day):'Ingen tider'
 for(const item of slots.filter(x=>x.date===day)){
  const b=btn(item.time,false,()=>{
   slot=item
   for(const other of el('times').children)other.setAttribute('aria-pressed',String(b===other))
   summary()
  })
  el('times').append(b)
 }
 summary()
}
async function refresh(){
 const serial=++request
 const first=new Date(Date.UTC(base.getUTCFullYear(),base.getUTCMonth()+offset,1,12))
 const month=first.toISOString().slice(0,7)
 el('title').textContent=fmt(first,{month:'long',year:'numeric'})
 el('prev').disabled=offset===0
 el('next').disabled=offset===11
 el('portrait').src=staff().image
 el('specialty').textContent=staff().role
 el('duration').textContent=service().minutes+' minutter'
 slot=null;slots=[];day=null
 const grid=el('days')
 grid.replaceChildren();times()
 el('date').textContent='Henter tider …'
 try{
  const result=await available({service:service().id,staff:staff().id,month})
  if(serial!==request)return
  slots=result.filter(s=>s.date>now)
 }catch{
  if(serial===request)el('date').textContent='Kunne ikke hente tider. Prøv igjen.'
  return
 }
 day=slots[0]?.date
 const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
 for(let i=1;i<=count;i++){
  const date=month+'-'+String(i).padStart(2,'0')
  const b=btn(i,date===day,()=>{
   for(const other of grid.children)other.setAttribute('aria-pressed',String(other===b))
   day=date;slot=null;times()
  })
  b.disabled=!slots.some(x=>x.date===date)
  b.setAttribute('aria-label',short(date))
  if(i===1)b.style.gridColumnStart=1+(first.getUTCDay()+6)%7
  grid.append(b)
 }
 times()
 if(!day&&offset<11)el('date').textContent='Prøv neste måned'
}
function change(){choices(person,service().staff);refresh()}
el('prev').onclick=()=>{offset--;refresh()}
el('next').onclick=()=>{offset++;refresh()}
treatment.onchange=change
person.onchange=refresh
go.onclick=()=>{
 if(!slot)return
 done=false
 el('heading').textContent='Se over timen'
 el('details').textContent=[service().name+' med '+staff().name,short(day)+' kl. '+slot.time+' · '+service().minutes+' min','Langgata 31, Sandnes'].join('\n')
 el('notice').textContent='Du prøver en demo. Ingen opplysninger sendes til klinikken.'
 el('confirm').textContent='Fullfør demo'
 el('back').hidden=false
 dialog.showModal()
}
el('close').onclick=el('back').onclick=()=>dialog.close()
el('confirm').onclick=async()=>{
 if(done){dialog.close();offset=0;treatment.selectedIndex=0;change();treatment.focus();return}
 el('confirm').disabled=true
 try{
  const receipt=await finish(slot.id)
  if(receipt.demo!==true)throw Error()
  done=true
  el('heading').textContent='Demoen er fullført'
  el('notice').textContent='Ingen time er bestilt. Bruk «Bestill hos SOMI» for å se reelle ledige tider.'
  el('confirm').textContent='Start på nytt'
  el('back').hidden=true
 }catch{el('notice').textContent='Kunne ikke fullføre demoen. Prøv igjen.'}
 finally{el('confirm').disabled=false}
}
try{services=await catalog();choices(treatment,services);change()}
catch{el('summary').textContent='Kunne ikke hente behandlinger.'}
