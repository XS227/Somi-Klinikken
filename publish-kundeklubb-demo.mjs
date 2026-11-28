import fs from 'node:fs';
import { MongoClient } from 'mongodb';
const base='/home/ubuntu/somi-klinikken/public/';
let html=fs.readFileSync(base+'kundeklubb-demo.html','utf8');
const css=fs.readFileSync(base+'kundeklubb-demo.css','utf8');
const js=fs.readFileSync(base+'kundeklubb-demo.js','utf8');
const resize=String.raw.trim;
const sizing="\n(function(){function fit(){try{var h=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight);if(window.frameElement&&h>300){window.frameElement.style.height=(h+5)+'px';}}catch(e){}}window.addEventListener('load',fit);window.addEventListener('resize',fit);if(window.ResizeObserver){new ResizeObserver(fit).observe(document.body);}})();\n";
html=html.replace('<link rel="stylesheet" href="/kundeklubb-demo.css?v=3">','<style>'+css+'</style>');
html=html.replace('<script src="/kundeklubb-demo.js?v=3" defer></script>','<script>'+js+sizing+'</script>');
if(html.includes('kundeklubb-demo.css?v=3')||html.includes('kundeklubb-demo.js?v=3'))throw new Error('Asset bundling failed');
const escaped=html.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const style='<style>'+
'body:has(#somi-demo-embed)>header,body:has(#somi-demo-embed)>footer,body:has(#somi-demo-embed) [data-site-header],body:has(#somi-demo-embed) .site-footer{display:none!important;}'+
'body:has(#somi-demo-embed) main{padding:0!important;}'+
'body:has(#somi-demo-embed) .container{max-width:100%!important;width:100%!important;padding:0!important;margin:0!important;}'+
'body:has(#somi-demo-embed) .rich-text{margin:0!important;padding:0!important;}'+
'body:has(#somi-demo-embed) section{margin:0!important;padding:0!important;}'+
'</style>';
const iframe='<iframe id="somi-demo-embed" title="SOMI Circle – konseptdemo" srcdoc="'+escaped+'" style="width:100%;height:7900px;min-height:800px;display:block;border:0;" onload="this.style.height=(Math.max(this.contentDocument.documentElement.scrollHeight,this.contentDocument.body.scrollHeight)+5)+\'px\'" loading="eager"></iframe>';
const slug='kundeklubb-demo';
const document={slug,title:'SOMI Circle – Kundeklubb (konseptdemo)',meta:{title:'SOMI Circle – Konseptdemo',description:'Visuell intern gjennomgang av mulig kundeklubb. Kun en mockup.'},puckData:{root:{props:{}},content:[{type:'RichText',props:{id:'RichText-somi-circle-demo-1',content:style+iframe}}]}};
const client=new MongoClient('mongodb://127.0.0.1/somi-klinikken',{serverSelectionTimeoutMS:5000});
try{await client.connect();const col=client.db('somi-klinikken').collection('pages');const res=await col.updateOne({slug},{$set:{...document,updatedAt:new Date()},$setOnInsert:{createdAt:new Date()}},{upsert:true});console.log(JSON.stringify({ok:res.acknowledged,matched:res.matchedCount,upserted:res.upsertedCount,slug,bytes:html.length,iframeBytes:iframe.length}));}
finally{await client.close();}