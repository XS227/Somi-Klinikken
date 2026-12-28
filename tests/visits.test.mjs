import { test } from 'node:test'
import assert from 'node:assert/strict'
import { countVisit, visitReport } from '../src/lib/somi/visits.ts'
test('clinic rejects free text, separates test and counts booking intent only', async () => {
  const events = []
  const collection = {
    createIndex: async () => {},
    updateOne: async (filter, update) => events.push({...update.$setOnInsert, n: update.$inc.n}),
    find: ({day}) => ({toArray: async () => events.filter(e=>e.day===day)}),
  }
  const payload = {db:{connection:{db:{collection:()=>collection}}}}
  const now=new Date('2026-12-27T23:15:00Z')
  const event={source:'google',campaign:'',entry:'home',previous:'home',page:'booking',action:'booking_click'}
  for(const field of [{source:'test'},{phone:'private'},{page:'laser'},{campaign:'abc'},{action:'purchase'}])
    assert.equal(await countVisit(payload,{...event,...field},now),false)
  assert.equal(await countVisit(payload,event,now),true)
  const result = await visitReport(payload,now)
  assert.equal(result.day,'2026-12-28')
  assert.equal(events.length,1)
  assert.deepEqual(result.groups[0].counts,{Bookingklikk:1})
  assert.equal(events[0].expires.getTime()-now.getTime(),30*86400000)
})
