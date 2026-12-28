import test from 'node:test'
import assert from 'node:assert/strict'
import {observeVisits,originGroup,bucket,clearVisit} from './visits.mjs'

test('No identifiers, query data or treatment names',()=>{
  const q='?utm_source=chatgpt&utm_campaign=cmpn_'+'a'.repeat(32)+'&oppref=SECRET'
  assert.equal(originGroup(q,false,true).campaign,'')
  assert.equal(originGroup(q,false,false).campaign.length,37)
  assert.equal(originGroup('?utm_campaign=test&utm_source=chatgpt',false,false).source,'test')
  assert.equal(originGroup('?utm_campaign=john@domain.com',false,false).campaign,'')
  assert.equal(bucket('/behandlinger/laser',true),'other')
  assert.equal(bucket('/sv/partner/',false),'partner')
  assert.equal(bucket('/min-side/',true),null)
})
test('Consent, tab continuity, no duplicate events, expiry and withdrawal',()=>{
  let ok=false, data=null, requests=[]
  globalThis.window=new EventTarget()
  globalThis.document=Object.assign(new EventTarget(),{hidden:true,referrer:''})
  globalThis.location={pathname:'/da/partner/',search:'?utm_source=chatgpt&oppref=SECRET'}
  globalThis.sessionStorage={getItem:()=>data,setItem:(_,s)=>{data=s},removeItem:()=>{data=null}}
  globalThis.fetch=async (url,options)=>{
    assert.equal(options.credentials,'omit')
    assert.equal(options.referrerPolicy,'origin')
    requests.push(JSON.parse(options.body))
  }
  const start=()=>observeVisits('/track',()=>ok)
  start()
  assert.equal(data,null)
  assert.equal(requests.length,0)
  ok=true
  const visit=start()
  visit.event('form_submitted')
  visit.event('form_submitted')
  visit.event('unknown')
  location.pathname='/da/kontakt/'
  location.search='?person=SECRET'
  visit.navigate()
  assert.deepEqual(requests.map(r=>r.action),['start','view','form_submitted','view'])
  assert.deepEqual(requests.at(-1),{source:'chatgpt',campaign:'',entry:'partner',previous:'partner',page:'contact',action:'view'})
  assert.ok(!JSON.stringify(requests).includes('SECRET'))
  data=JSON.stringify({...JSON.parse(data),at:Date.now()-1900000})
  visit.navigate()
  assert.equal(requests.at(-1).source,'direct')
  ok=false
  visit.event('video')
  assert.equal(data,null)
  assert.equal(requests.length,6)
  clearVisit()
})

test('clinic rejects treatments, personal fields and campaign codes', async()=>{
  const {clinicEvent}=await import('./visits.mjs')
  const v={source:'google',campaign:'',entry:'home',previous:'home',page:'booking',action:'booking_click'}
  assert.equal(clinicEvent(v),true)
  for(const extra of [{user:'one'},{page:'treatment'},{campaign:'abc'},{action:'purchase'}])
    assert.equal(clinicEvent({...v,...extra}),false)
})
