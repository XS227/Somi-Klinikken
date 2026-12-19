// Demo only. Replace these asynchronous functions with calls to a SiPress server.
const people = {
 arianna:{name:'Arianna',role:'Laserspesialist',image:'/img/team/arianna-laserspesialist-somi-klinikken.webp'},
 emma:{name:'Emma',role:'Hudpleier',image:'/img/team/emma-hudpleier-dermalogica-somi-klinikken.webp'},
 katarina:{name:'Katarina',role:'Permanent makeup',image:'/img/team/katarina-hammer-permanent-makeup-somi-klinikken.webp'}
}
export async function catalog(){
 return [
 ['consult','Konsultasjon',30,['arianna','emma','katarina']],
 ['laser','Laserhårfjerning',45,['arianna']],
 ['tattoo','Tatoveringsfjerning',45,['arianna']],
 ['skin','Klassisk hudpleie',60,['emma']],
 ['pmu','Permanent makeup',90,['katarina']]
 ].map(([id,name,minutes,staff])=>({id,name,minutes,staff:staff.map(key=>({id:key,...people[key]}))}))
}
export async function available({service,staff,month}){
 const [year,m]=month.split('-').map(Number)
 const size=new Date(Date.UTC(year,m,0)).getUTCDate()
 const slots=[]
 for(let day=1;day<=size;day++){
  const date=month+'-'+String(day).padStart(2,'0')
  const weekday=new Date(date+'T12:00Z').getUTCDay()
  if(weekday===0||weekday===6||['12-24','12-25','12-26','12-31','01-01'].includes(date.slice(5)))continue
  const seed=day+service.charCodeAt(0)+staff.length+m
  ;['09:00','09:45','10:30','11:15','12:30','13:15','14:00','14:45','15:30','16:15'].forEach((time,i)=>{
   if((seed+i)%4!==0) slots.push({date,time,id:[service,staff,date,time].join('/')})
  })
 }
 return slots
}
export async function finish(slotId){
 return {demo:true,slotId}
}
