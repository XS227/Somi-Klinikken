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
  slots=result.filter(s=>s.date>now&&!booked.has(s.id))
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
// In-memory sample account only. No device storage, analytics or Vipps requests.
let signed=false, signingForSlot=false, history=false
let consent={club:false,email:false,sms:false}
const booked=new Map()
const past=[
 {name:'Klassisk hudpleie',person:'Emma',image:'/img/team/emma-hudpleier-dermalogica-somi-klinikken.webp',when:'12. oktober 2026 · 60 min'},
 {name:'Konsultasjon',person:'Arianna',image:'/img/team/arianna-laserspesialist-somi-klinikken.webp',when:'8. september 2026 · 30 min'}
]
function options(root){
 root.innerHTML='<label class="choice"><input type="checkbox" name="club">Jeg vil være medlem av SOMI Circle.</label><div class="channels"><p>Jeg vil motta nyheter og markedsføring fra SOMI Klinikken via</p><label class="choice"><input type="checkbox" name="email">E-post</label><label class="choice"><input type="checkbox" name="sms">SMS</label><p>Alle tre valg er frivillige. Du kan trekke dem tilbake på Min side. Timehistorikken brukes ikke til markedsføring.</p></div>'
 for(const input of root.querySelectorAll('input'))input.checked=consent[input.name]
}
function setBadge(){el('badge').textContent=consent.club?'Medlem av SOMI Circle':'Ikke med i Circle ennå';el('badge').classList.toggle('member',consent.club)}
function save(root){
 for(const input of root.querySelectorAll('input'))consent[input.name]=input.checked
 setBadge()
}
function showList(previous){
 history=previous
 el('history').setAttribute('aria-pressed',String(previous))
 el('upcoming').setAttribute('aria-pressed',String(!previous))
 const list=el('visits')
 list.replaceChildren()
 const items=previous?past:[...booked.values()].sort((a,b)=>a.start.localeCompare(b.start))
 if(!items.length)list.textContent='Du har ingen kommende demotimer.'
 for(const item of items){
  const row=document.createElement('article')
  row.className='appointment'
  row.innerHTML='<img alt=""><div><strong></strong><p></p><p></p></div>'
  row.querySelector('img').src=item.image
  row.querySelector('strong').textContent=item.name
  row.querySelector('p').textContent=item.when
  row.querySelector('p:last-child').textContent=item.person+' · '+(previous?'Gjennomført':'Demotime')
  list.append(row)
 }
}
function account(){
 dialog.close();el('account').hidden=false;el('book').hidden=true
 el('mine').textContent='Bestill time'
 options(el('settings'));el('saved').textContent=''
 setBadge()
 showList(false);el('accountTitle').focus();window.scrollTo(0,0)
}
function calendar(){
 el('mine').textContent='Min side';el('account').hidden=true;el('book').hidden=false
 window.scrollTo(0,0)
}
function openStep(login){
 done=false
 el('login').hidden=!login;el('review').hidden=login
 el('guest').hidden=!signingForSlot
 el('heading').textContent=login?'Logg inn eller fortsett':'Se over timen'
 if(!signingForSlot)el('heading').textContent='Min side'
 el('details').hidden=!signingForSlot
 if(signingForSlot)el('details').textContent=[service().name+' med '+staff().name,short(day)+' '+day.slice(0,4)+' kl. '+slot.time+' · '+service().minutes+' min','Langgata 31, Sandnes'].join('\n')
 if(!login){
  el('identity').textContent=signed?'Nora Eksempel · nora@example.com · +47 4•• •• 123':'Du fortsetter som gjest. Logg inn med Vipps hvis du vil bli med i SOMI Circle.'
  el('optin').hidden=!signed
  if(signed)options(el('optin'))
  el('notice').textContent='Ingen time registreres hos klinikken.'
  el('confirm').textContent='Fullfør demo';el('back').hidden=false
 }
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0;el('heading').focus()
}
go.onclick=()=>{if(slot){signingForSlot=true;openStep(!signed)}}
el('mine').onclick=()=>{
 if(!el('account').hidden)return calendar()
 if(signed)return account()
 signingForSlot=false;openStep(true)
}
el('vipps').onclick=()=>{signed=true;if(signingForSlot)openStep(false);else account()}
el('guest').onclick=()=>openStep(false)
el('close').onclick=el('back').onclick=()=>dialog.close()
el('save').onclick=()=>{save(el('settings'));el('saved').textContent=consent.club?'Velkommen til SOMI Circle. Valgene er lagret for denne demoøkten, og ingen meldinger sendes.':'Valgene er lagret for denne demoøkten. Ingen meldinger sendes.'}
el('settings').onchange=()=>{el('saved').textContent='Du har ulagrede endringer.'}
el('upcoming').onclick=()=>showList(false)
el('history').onclick=()=>showList(true)
el('another').onclick=()=>{calendar();refresh()}
el('logout').onclick=()=>{signed=false;booked.clear();consent={club:false,email:false,sms:false};el('visits').replaceChildren();el('settings').replaceChildren();el('optin').replaceChildren();el('identity').textContent='';calendar();offset=0;treatment.selectedIndex=0;change()}
el('confirm').onclick=async()=>{
 if(done){if(signed)return account();dialog.close();return}
 el('confirm').disabled=true
 try{
  const receipt=await finish(slot.id)
  if(receipt.demo!==true)throw Error()
  if(signed){
   save(el('optin'))
   booked.set(slot.id,{name:service().name,person:staff().name,image:staff().image,start:day+slot.time,when:short(day)+' '+day.slice(0,4)+' kl. '+slot.time})
  }
  done=true
  el('heading').textContent='Demoen er fullført'
  el('notice').textContent='Ingen reell time er bestilt. Bruk «Bestill hos SOMI» for å se ledige tider.'
  el('confirm').textContent=signed?'Se Min side':'Tilbake til kalenderen'
  el('optin').hidden=true;el('back').hidden=true;dialog.scrollTop=0
 }catch{el('notice').textContent='Kunne ikke fullføre demoen. Prøv igjen.'}
 finally{el('confirm').disabled=false}
}
dialog.onclose=()=>{if(done)refresh()}
try{services=await catalog();choices(treatment,services);change()}
catch{el('summary').textContent='Kunne ikke hente behandlinger.'}
