// node --experimental-strip-types --test tests/payroll.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { hours, payroll } from '../src/lib/somi/payroll.ts'
test('payroll review and tenant isolation', async () => {
  const dir = await mkdtemp(join(tmpdir(),'payroll-'))
  process.env.SI_PAYROLL_DIR = dir
  const month = '2026-06'
  const csv = '17;2026-06-01;450;25000\n17;2026-06-02;1;25000\n18;2026-06-01;60;30000'
  const run = (action, input, revision, company='7') => payroll({company,env:'test'},month,action,'owner',input,revision)
  try {
    assert.equal(hours(month,csv)[17].grossOre,187917)
    for (const bad of ['',csv+'\n'+csv,'1;2026-06-31;1;1','1;2026-05-01;1;1','1;2026-06-01;1441;1'])
      assert.throws(()=>hours(month,bad))
    await assert.rejects(run('prepare'))
    const saved = await run('import',csv)
    assert.equal(await run('view','','','8'),null)
    await assert.rejects(run('approve','',saved.revision))
    const pending = await run('prepare')
    assert.equal(pending.slips.length,2)
    assert.deepEqual(await run('prepare'),pending)
    await assert.rejects(run('approve','','wrong'))
    const next = await run('import',csv,saved.revision)
    await run('prepare')
    await assert.rejects(run('approve','',saved.revision))
    assert.equal((await run('approve','',next.revision)).state,'approved')
    await assert.rejects(run('import',csv,next.revision))
  } finally { await rm(dir,{recursive:true,force:true}) }
})

import { payrollConnection } from '../src/lib/somi/tripletex.ts'
test('Tripletex transport, approved sources, review barrier and reconciliation',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'payroll-'))
  process.env.SI_PAYROLL_DIR=dir
  const plan={env:'test',company:7,day:25,employees:{17:{activity:4,salaryType:31,rateOre:25000}}}
  process.env.SI_PAYROLL_PLAN=JSON.stringify(plan)
  const cfg={env:'test',company:'7',token:'fake'}
  let approved=false, hours=7.5, duplicate=false, partial=false, posts=0, puts=0, spec, month='2026-07', company=8
  const json=Response.json.bind(Response)
  const list=values=>json({values,fullResultSize:values.length+(partial?1:0)})
  const request=async(url,opts)=>{
    const u=new URL(url)
    assert.equal(u.host,'api-test.tripletex.tech')
    const q=u.searchParams
    switch (decodeURIComponent(u.pathname.slice(3))) {
      case '/token/session/:createFromRefreshToken':return json({value:{token:'stub'}})
      case '/token/session/>whoAmI':return json({value:{companyId:company}})
      case '/timesheet/entry':
        assert.equal(q.get('dateTo'),month==='2026-07'?'2026-08-01':'2027-01-01')
        return list([{id:1,employee:{id:17},activity:{id:4},date:month+'-05',approved,hours}])
      case '/salary/type':return list([{id:31}])
      case '/salary/payslip':
        // Tripletex svarer 422 når måneden mangler
        assert.deepEqual(['yearFrom','monthFrom','yearTo','monthTo'].map(k=>q.get(k)),['2026','1','2027','1'])
        return list(duplicate?[{year:2026,month:7}]:[])
      case '/salary/transaction/:createSalaryRun':
        assert.equal(opts.method,'POST')
        assert.deepEqual(JSON.parse(opts.body),[17])
        assert.equal(q.get('addDefaultSpecifications'),'false')
        posts++
        if(month==='2026-12')throw Error('timeout')
        return json({value:{id:8}})
      case '/salary/transaction/8':
        return json({value:{id:8,month:7,year:2026,payslips:[{employee:{id:17},id:12,grossAmount:1875,specifications:spec?[spec]:[]}]}})
      case '/salary/transaction/8/:addSpecification':
        assert.equal(opts.method,'PUT')
        spec=JSON.parse(opts.body)
        assert.deepEqual(spec,{salaryType:{id:31},payslip:{id:12},rate:250,count:7.5})
        puts++
        return new Response(null,{status:204})
      default:throw Error(url)
    }
  }
  const run=(action,rev='')=>payroll(cfg,month,action,'owner','',rev,()=>payrollConnection(cfg,request))
  try{
    await assert.rejects(run('prepare'),/Feil selskap/)
    company=7
    await assert.rejects(run('prepare'),/timeliste/)
    approved=true
    partial=true
    await assert.rejects(run('prepare'),/Ufullstendig/)
    partial=false
    const draft=await run('prepare')
    assert.equal(draft.employees[17].grossOre,187500)
    await assert.rejects(run('submit','wrong'))
    hours=6
    await assert.rejects(run('submit',draft.revision))
    hours=7.5
    duplicate=true
    await assert.rejects(run('submit',draft.revision))
    assert.equal(posts,0)
    duplicate=false
    assert.equal((await run('submit',draft.revision)).state,'created')
    assert.equal((await run('submit',draft.revision)).state,'created')
    assert.equal(posts,1)
    assert.equal(puts,1)
    month='2026-12'
    const next=await run('prepare')
    await assert.rejects(run('submit',next.revision),/timeout/)
    assert.equal((await run('submit',next.revision)).state,'review')
    assert.equal(posts,2)
  } finally {delete process.env.SI_PAYROLL_PLAN;await rm(dir,{recursive:true,force:true})}
})
