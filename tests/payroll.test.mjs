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
