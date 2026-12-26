import * as fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

type Row = { days: Record<string, [number, number]>; minutes: number; units: number; grossOre: number }
type Batch = {
  state: 'imported' | 'pending' | 'approved' | 'review' | 'created'
  remote?: Snapshot
  run?: number
  submitted?: Record<string,number>
  revision: string
  employees: Record<string, Row>
  slips?: { employee: string; minutes: number; grossOre: number }[]
  audit: [string, string, string][]
}

function period(month: string) {
  if (!/^20\d\d-(0[1-9]|1[012])$/.test(month)) throw Error('Velg måned')
}

export function hours(month: string, input: string) {
  period(month)
  const rows = input.trim().split('\n')
  if (input.length > 120000 || rows.length > 2000) throw Error('For stor timeliste')
  const result: Record<string, Row> = {}
  for (const line of rows) {
    const m = /^([1-9]\d{0,11});(\d{4}-\d\d-\d\d);([1-9]\d{0,3});([1-9]\d{0,5})$/.exec(line.trim())
    if (!m) throw Error('Kontroller format')
    const [, id, date, min, rate] = m
    if (!date.startsWith(month) || new Date(date).toISOString().slice(0,10) !== date || +min > 1440)
      throw Error('Kontroller dag og minutter')
    const row: Row = result[id] ??= { days: {}, minutes: 0, units: 0, grossOre: 0 }
    if (row.days[date]) throw Error('Duplikat')
    row.days[date] = [+min, +rate]
    row.minutes += +min
    row.units += +min * +rate
    row.grossOre = Math.floor((row.units + 30) / 60)
  }
  return result
}

export async function payroll(scope: {env: string; company: string}, month: string, action: string, actor: string, input = '', revision = '', open?:()=>Promise<Api>) {
  period(month)
  const dir = process.env.SI_PAYROLL_DIR
  if (!dir || !/^(test|live)$/.test(scope.env) || !/^[1-9]\d*$/.test(scope.company) || (await fs.stat(dir)).mode & 0o077)
    throw Error('Kontroller privat lønnsmappe')
  const path = join(dir, 'somi-' + scope.env + '-' + scope.company + '-' + month + '.json')
  const read = async (): Promise<Batch | null> => {
    try { return JSON.parse(await fs.readFile(path,'utf8')) }
    catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null; throw e }
  }
  if (action === 'view') return read()
  const lock = path + '.lock'
  await fs.mkdir(lock, {mode:0o700})
  const tmp = path + '.' + randomUUID()
  const save = async (data:Batch) => {
    await fs.writeFile(tmp,JSON.stringify(data),{mode:0o600, flag:'wx'})
    await fs.rename(tmp,path)
  }
  try {
    let data = await read()
    if (process.env.SI_PAYROLL_PLAN || data?.remote) {
      if (!open || !process.env.SI_PAYROLL_PLAN || !['prepare','submit'].includes(action)) throw Error('Hent timer direkte')
      if (data && ['approved','created','review'].includes(data.state)) return data
      const plan=planFor(scope,month)
      const api=await open()
      const current=await snapshot(api,plan)
      const same=JSON.stringify(current)===JSON.stringify(data?.remote)
      if(action==='prepare'){
        if(!same || !data) {
          data={remote:current,state:'pending',employees:current.employees,revision:randomUUID(),audit:[['prepare',actor,new Date().toISOString()]]}
          await save(data)
        }
        return data
      }
      if(!same||!data||data.state!=='pending'||!revision||revision!==data.revision||
         JSON.stringify(current.employees)!==JSON.stringify(data.employees))throw Error('Kontroller grunnlaget på nytt')
      data.audit.push(['approve',actor,new Date().toISOString()])
      await submit(api,data,save)
      return data
    }
    if (action === 'import' && data?.state !== 'approved' && revision === (data?.revision ?? '')) {
      data = { state:'imported', employees:hours(month,input), revision:randomUUID(), audit:[] }
    } else if (action === 'prepare' && data) {
      if (data.state !== 'imported') return data
      data.slips = Object.entries(data.employees).map(([employee, row]) =>
        ({employee, minutes:row.minutes, grossOre:row.grossOre}))
      data.state = 'pending'
    } else if (action === 'approve' && data?.state === 'pending' && data.revision === revision) {
      data.state = 'approved'
    } else throw Error('Kontroller timeliste og versjon')
    data.audit.push([action,actor,new Date().toISOString()])
    await fs.writeFile(tmp,JSON.stringify(data),{mode:0o600, flag:'wx'})
    await fs.rename(tmp,path)
    return data
  } finally {
    await fs.rm(tmp,{force:true})
    await fs.rmdir(lock)
  }
}
type Plan = {
  env: string; company: number; day?:number; month: string; date: string
  employees: Record<string,{activity:number;salaryType:number;rateOre:number}>
}
// Tripletex response fields are checked at each endpoint before use.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Api = (path:string,query:Record<string,string>,body?:object)=>Promise<any>
function planFor(scope:{env:string;company:string}, month:string):Plan {
  const plan:Plan = JSON.parse(process.env.SI_PAYROLL_PLAN || '{}')
  if (plan.day && Number.isInteger(plan.day) && plan.day>=1 && plan.day<=28 && !plan.month && !plan.date) {
    plan.month=month
    plan.date=month+'-'+String(plan.day).padStart(2,'0')
  }
  if (plan.env !== scope.env || String(plan.company)!==scope.company || plan.month!==month ||
      !plan.date.startsWith(month+'-') || new Date(plan.date).toISOString().slice(0,10)!==plan.date ||
      !Object.keys(plan.employees).length) throw Error('Feil selskap eller periode')
  for (const [id,p] of Object.entries(plan.employees)) {
    if (String(+id)!==id || p.rateOre>999999 || [+id,p.activity,p.salaryType,p.rateOre].some(n=>!Number.isInteger(n)||n<=0||n>2147483647))
      throw Error('Kontroller sats og lønnsart')
  }
  return plan
}
async function list(api:Api,path:string,query:Record<string,string>) {
  const d=await api(path,{...query,count:'1000'})
  if (!Array.isArray(d?.values) || d.values.length>=1000 || d.fullResultSize!==d.values.length) throw Error('Ufullstendig svar')
  return d.values
}
async function snapshot(api:Api,plan:Plan) {
  const dateFrom=plan.month+'-01'
  const end=new Date(dateFrom)
  end.setUTCMonth(end.getUTCMonth()+1)
  const source:Record<string,unknown[]>={}
  const lines:string[]=[]
  for (const [id,p] of Object.entries(plan.employees)) {
    const rows=await list(api,'/timesheet/entry',{employeeId:id,dateFrom,dateTo:end.toISOString().slice(0,10),
      fields:'id,version,employee(id),date,activity(id),hours,approved'})
    if (!rows.length) throw Error('Mangler timer')
    const days:Record<string,number>={}
    for (const r of rows) {
      const min=Math.round(r.hours*60)
      if (!Number.isSafeInteger(r.id)||r.id<=0||source[r.id]||r.employee?.id!==+id||r.activity?.id!==p.activity||
          r.approved!==true || !Number.isFinite(r.hours) || min<=0 || min>1440 || Math.abs(r.hours*60-min)>0.000001 ||
          typeof r.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(r.date)) throw Error('Kontroller timeliste')
      source[r.id]=[id,r.date,r.hours,r.version??null]
      days[r.date]=(days[r.date]??0)+min
    }
    for (const date of Object.keys(days).sort()) lines.push([id,date,days[date],p.rateOre].join(';'))
  }
  return {employees:hours(plan.month,lines.join('\n')),source,plan}
}
type Snapshot = Awaited<ReturnType<typeof snapshot>>
async function submit(api: Api,data:Batch,save:(batch:Batch)=>Promise<void>) {
  const plan=data.remote!.plan
  const [year,month]=plan.month.split('-').map(Number)
  const ids=Object.keys(plan.employees).map(Number)
  for (const id of ids) {
    const p=plan.employees[id]
    const types=await list(api,'/salary/type',{id:String(p.salaryType),isInactive:'false',fields:'id'})
    if (types.length!==1 || types[0].id!==p.salaryType) throw Error('Ugyldig lønnsart')
    const prior=await list(api,'/salary/payslip',{employeeId:String(id),yearFrom:String(year),monthFrom:'1',yearTo:String(year+1),monthTo:'1',fields:'id,year,month'})
    for (const row of prior)
      if (row.year!==year||!Number.isInteger(row.month)||row.month===month) throw Error('Kontroller eksisterende lønnsslipper')
  }
  data.state='review'
  await save(data)
  const res=await api('/salary/transaction/:createSalaryRun',{year:String(year),month:String(month),date:plan.date,
    addDefaultSpecifications:'false',isHistorical:'false',description:'SI '+data.revision},ids)
  const run=res?.value?.id
  if (!Number.isSafeInteger(run)||run<1) throw Error('Ukjent resultat')
  data.run=run
  await save(data)
  const read=async()=>{
    const result=await api('/salary/transaction/'+run,{fields:'id,year,month,payslips(id,employee(id),grossAmount,specifications(salaryType(id),rate,count))'})
    const v=result?.value
    if (v?.id!==run || v.year!==year || v.month!==month) throw Error('Feil lønnskjøring')
    const slips=new Map()
    const seen=new Set()
    for (const slip of v.payslips) {
      const id=slip.employee?.id
      if (!ids.includes(id)||slips.has(id)||!Number.isSafeInteger(slip.id)||slip.id<1||seen.has(slip.id)) throw Error('Feil lønnsslipp')
      slips.set(id,slip)
      seen.add(slip.id)
    }
    if(slips.size!==ids.length) throw Error('Mangler lønnsslipp')
    return slips
  }
  const slips=await read()
  data.submitted={}
  type Line={salaryType?:{id:number};rate:number;count:number}
  for(const id of ids) {
    const p=plan.employees[id]
    const slip=slips.get(id)
    if(slip.specifications?.some((l:Line)=>l.salaryType?.id===p.salaryType))throw Error('Lønnslinje finnes')
    await api('/salary/transaction/'+run+'/:addSpecification',{},{
      payslip:{id:slip.id},salaryType:{id:p.salaryType},rate:p.rateOre/100,count:data.employees[id].minutes/60})
    data.submitted[id]=slip.id
    await save(data)
  }
  for(const [id,slip] of await read()){
    const p=plan.employees[id]
    const lines=slip.specifications.filter((l:Line)=>l.salaryType?.id===p.salaryType)
    if(slip.id!==data.submitted[id]||lines.length!==1||!Number.isFinite(lines[0].rate)||!Number.isFinite(lines[0].count)||
       Math.abs(lines[0].rate*100-p.rateOre)>0.00001||Math.abs(lines[0].count*60-data.employees[id].minutes)>0.00001||
       Math.round(slip.grossAmount*100)!==data.employees[id].grossOre) throw Error('Avvik i lønnsslipp')
  }
  data.state='created'
  await save(data)
}
