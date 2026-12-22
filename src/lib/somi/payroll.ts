import * as fs from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'

type Row = { days: Record<string, [number, number]>; minutes: number; units: number; grossOre: number }
type Batch = {
  state: 'imported' | 'pending' | 'approved'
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

export async function payroll(scope: {env: string; company: string}, month: string, action: string, actor: string, input = '', revision = '') {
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
  try {
    let data = await read()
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
