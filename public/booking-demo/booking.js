import {catalog,available,me} from './demo.js'
const el=id=>document.getElementById(id)
const treatment=el('treatment'),go=el('continue'),dialog=document.querySelector('dialog')
const now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
const base=new Date(now+'T12:00Z')
const fmt=(d,options)=>new Intl.DateTimeFormat('nb-NO',{timeZone:'UTC',...options}).format(d)
const short=d=>fmt(new Date(d+'T12:00Z'),{day:'numeric',month:'long'})
let offset=0,day,slot,slots=[],request=0,services=[],account=null,connected=false
const service=()=>services.find(x=>x.id===treatment.value)
const dur=m=>m>=60?Math.floor(m/60)+' t'+(m%60?' '+m%60+' min':''):m+' min'
function btn(text,pressed,action){
 const b=document.createElement('button')
 b.textContent=text
 b.setAttribute('aria-pressed',String(pressed))
 b.onclick=action
 return b
}
const STAFF={
 katarina:['Katarina Hammer','Eier og daglig leder','/img/team/katarina-hammer-permanent-makeup-somi-klinikken.webp'],
 emma:['Emma','Hudpleier','/img/team/emma-hudpleier-dermalogica-somi-klinikken.webp'],
 arianna:['Arianna','Laserspesialist','/img/team/arianna-laserspesialist-somi-klinikken.webp'],
 jane:['Jane','Sykepleier','/img/team/jane-sykepleier-kosmetisk-somi-klinikken.webp']
}
function staffName(){const s=STAFF[el('staff').value];return s?s[0]:''}
function showStaff(){
 const s=STAFF[el('staff').value]
 el('staffImg').src=s?s[2]:'/img/brand/somi-o.png?v=2'
 el('staffRole').textContent=s?s[1]+'. Ønsket behandler sendes videre når koblingen til timesystemet er på plass.':'Vi setter av en behandler som passer til behandlingen.'
 if(typeof summary==='function')summary()
}
function summary(){
 go.disabled=!slot
 el('summary').textContent=slot?short(day)+' kl. '+slot.time+' · '+service().name+(staffName()?' · '+staffName():''):'Velg et klokkeslett'
}
function times(){
 el('times').replaceChildren()
 el('date').textContent=day?short(day):(connected?'Ingen ledige tider':'Ingen tider å vise')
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
 const s=service()
 el('duration').textContent=s.minutes?dur(s.minutes):'Varighet avtales'
 el('price').textContent=s.price||'Pris avtales'
 slot=null;slots=[];day=null
 const grid=el('days')
 grid.replaceChildren();times()
 el('date').textContent='Henter tider …'
 try{
  const result=await available({service:s.id,month})
  if(serial!==request)return
  connected=result.connected
  slots=result.slots.filter(x=>x.date>now)
 }catch{
  if(serial===request)el('date').textContent='Kunne ikke hente tider. Prøv igjen.'
  return
 }
 el('status').textContent=connected?'':'Ledige tider vises her når koblingen til timesystemet (Hano) er på plass. Til da bestiller du time med knappen «Bestill hos SOMI».'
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
 if(!day&&connected&&offset<11)el('date').textContent='Prøv neste måned'
}
el('prev').onclick=()=>{offset--;refresh()}
el('next').onclick=()=>{offset++;refresh()}
treatment.onchange=refresh
function showAccount(){
 el('who').textContent=account.phone+(account.member?' · Medlem av SOMI Circle':' · Ikke medlem av Circle ennå')
 el('badge').textContent=account.member?'Medlem av SOMI Circle':'Ikke med i Circle ennå'
 el('badge').classList.toggle('member',account.member)
 el('account').hidden=false;el('book').hidden=true
 el('mine').textContent='Bestill time'
 el('accountTitle').focus();window.scrollTo(0,0)
}
function showBooking(){
 el('mine').textContent='Min side';el('account').hidden=true;el('book').hidden=false
 window.scrollTo(0,0)
}
function openStep(login){
 el('login').hidden=!login;el('review').hidden=login
 el('guest').hidden=!slot
 el('heading').textContent=login?(slot?'Logg inn eller fortsett':'Logg inn'):'Fullfør hos SOMI'
 el('details').hidden=!slot
 if(slot)el('details').textContent=[service().name,short(day)+' '+day.slice(0,4)+' kl. '+slot.time+(service().minutes?' · '+dur(service().minutes):''),(staffName()?'Ønsket behandler: '+staffName():'Behandler: ingen preferanse'),'Langgata 31, Sandnes'].join('\n')
 if(!login){
  el('identity').textContent='Du bestiller som gjest. Innlogging er ikke nødvendig.'
  el('notice').textContent='Timen registreres hos klinikken i timesystemet. Denne forhåndsvisningen bestiller ikke selv.'
 }
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0;el('heading').focus()
}
el('staff').onchange=showStaff
go.onclick=()=>{if(slot)openStep(false)}
el('mine').onclick=()=>{
 if(!el('account').hidden)return showBooking()
 if(account)return showAccount()
 slot=null;openStep(true)
}
el('guest').onclick=()=>openStep(false)
el('close').onclick=el('back').onclick=()=>dialog.close()
function grouped(list){
 treatment.replaceChildren()
 for(const c of list){
  const g=document.createElement('optgroup');g.label=c.title
  for(const s of c.services)g.append(new Option(s.name+(s.price?' – '+s.price:''),s.id))
  treatment.append(g)
 }
}
try{
 const [cats,user]=await Promise.all([catalog(),me()])
 services=cats.flatMap(c=>c.services)
 grouped(cats)
 if(user.loggedIn)account=user
 const wanted=new URLSearchParams(location.search).get('behandling')
 if(wanted&&services.some(s=>s.id===wanted))treatment.value=wanted
 refresh()
 if(account&&new URLSearchParams(location.search).get('min-side')!==null)showAccount()
}catch{el('summary').textContent='Kunne ikke hente behandlinger.'}
