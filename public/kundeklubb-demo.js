(function(){
"use strict";
var stages=[
{label:"Velkomst",html:
'<div class="ph-head"><div class="ph-logo"><img src="/img/brand/somi-o.png" alt="">SOMI</div><span class="ph-icon-round">♡</span></div>'+
'<div class="ph-content"><span class="ph-kicker">VELKOMMEN TIL SOMI CIRCLE</span><h3 class="ph-title">En liten ekstra<br>oppmerksomhet. ♡</h3><p class="ph-desc">Vi ønsker å ta vare på deg, også mellom besøkene. Bli en del av SOMI Circle og oppdag ditt eget kundeunivers.</p>'+
'<div class="ph-picture"><img src="/img/klinikk/somi-klinikken-behandlingsrom.webp" alt="Behandlingsrom hos SOMI"></div>'+
'<span class="ph-kicker">DIN PERSONLIGE KLUBB</span><div class="ph-field">Fornavn (eksempel)</div><div class="ph-field">E-postadresse (eksempel)</div>'+
'<div class="ph-btn">Bli med i SOMI Circle →</div><div class="ph-subline">Illustrasjon – ingen registrering skjer</div></div>'},
{label:"Min side",html:
'<div class="ph-head"><div class="ph-logo"><img src="/img/brand/somi-o.png" alt="">SOMI</div><span class="ph-icon-round">☷</span></div>'+
'<div class="ph-content"><div class="ph-profile"><div><span class="ph-greeting">DIN PERSONLIGE SIDE</span><h3 class="ph-title" style="margin:7px 0">Hei, Nora ♡</h3></div><span class="ph-avatar">N</span></div>'+
'<p class="ph-desc">Så hyggelig å se deg igjen. Her er det siste fra ditt SOMI-univers.</p>'+
'<div class="ph-card"><small>DITT MEDLEMSKAP</small><strong>SOMI Circle</strong><span>Din faste plass hos oss ✧</span><div class="ph-progress"><i></i></div><small>Eksempel på medlemsoversikt</small></div>'+
'<div class="ph-mini-grid"><div class="ph-mini"><b>✧</b><strong>Mine fordeler</strong><small>Utforsk din klubb</small></div><div class="ph-mini"><b>♡</b><strong>Neste besøk</strong><small>Finn en behandling</small></div></div>'+
'<div class="ph-list"><small>FRA SOMI TIL DEG</small><strong>En god hudrutine begynner her</strong><span>Inspirasjon og råd fra klinikken ↗</span></div></div>'+
'<div class="ph-botnav"><span><b>⌂</b>Hjem</span><span><b>✧</b>Fordeler</span><span><b>▦</b>Behandling</span><span><b>♙</b>Profil</span></div>'},
{label:"Medlemsfordeler",html:
'<div class="ph-head"><div class="ph-logo"><img src="/img/brand/somi-o.png" alt="">SOMI</div><span class="ph-icon-round">✧</span></div>'+
'<div class="ph-content"><span class="ph-kicker">DINE MEDLEMSFORDELER</span><h3 class="ph-title">En fordel å<br>være en del av oss.</h3><p class="ph-desc">Et eksempel på hvordan opptjening og personlige fordeler kan presenteres.</p>'+
'<div class="ph-card" style="background:#efe0d8"><small>DIN POENGSALDO · DEMO</small><div class="ph-points">420 <small>poeng</small></div><span>Din SOMI-reise, samlet på ett sted</span><div class="ph-progress"><i style="width:42%"></i></div><small>Illustrerte poeng – ikke ekte saldo</small></div>'+
'<div class="ph-list"><small>UTVALGT TIL DEG</small><strong>Velkommen til Circle ♡</strong><span>Forslag til velkomstfordel</span></div>'+
'<div class="ph-list"><small>MEDLEMSFORDEL</small><strong>En oppmerksomhet på bursdagen</strong><span>En mulighet vi kan planlegge sammen</span></div>'+
'<span class="ph-badge">Medlemsnyheter</span><span class="ph-badge">Personlige invitasjoner</span></div>'+
'<div class="ph-botnav"><span><b>⌂</b>Hjem</span><span><b>✧</b>Fordeler</span><span><b>▦</b>Behandling</span><span><b>♙</b>Profil</span></div>'},
{label:"Behandling",html:
'<div class="ph-head"><div class="ph-logo"><img src="/img/brand/somi-o.png" alt="">SOMI</div><span class="ph-icon-round">♡</span></div>'+
'<div class="ph-content"><span class="ph-kicker">VELG DET SOM PASSER DEG</span><h3 class="ph-title">Klar for litt<br>egentid?</h3><p class="ph-desc">Fra kundeklubben skal veien til informasjon og timebestilling føles enkel og trygg.</p>'+
'<div class="ph-treatment"><img class="ph-timg" src="/img/klinikk/somi-klinikken-behandlingsrom.webp" alt=""><div><strong>Hudpleie</strong><small>Faglig tilpassede behandlinger<br>Utforsk behandlinger ↗</small></div></div>'+
'<div class="ph-treatment"><img class="ph-timg" src="/img/klinikk/somi-klinikken-interior-sandnes.webp" alt=""><div><strong>Laser</strong><small>Se informasjon og alternativer<br>Utforsk behandlinger ↗</small></div></div>'+
'<div class="ph-treatment"><img class="ph-timg" src="/img/klinikk/somi-klinikken-kunde-microblading-behandling.webp" alt=""><div><strong>Permanent makeup</strong><small>Se mer om mulighetene<br>Utforsk behandlinger ↗</small></div></div>'+
'<div class="ph-btn">Gå videre til timebestilling ↗</div><div class="ph-subline">Kun simulert – ingen booking blir opprettet</div></div>'+
'<div class="ph-botnav"><span><b>⌂</b>Hjem</span><span><b>✧</b>Fordeler</span><span><b>▦</b>Behandling</span><span><b>♙</b>Profil</span></div>'},
{label:"Oppfølging",html:
'<div class="ph-head"><div class="ph-logo"><img src="/img/brand/somi-o.png" alt="">SOMI</div><span class="ph-icon-round">✉</span></div>'+
'<div class="ph-content"><span class="ph-kicker">ET LITE HEI FRA OSS</span><h3 class="ph-title">Vi tar vare<br>på relasjonen.</h3><p class="ph-desc">Tenk deg hyggelige, relevante oppdateringer til riktig tid – alltid med respekt for kundens ønsker.</p>'+
'<div class="ph-article"><small class="ph-kicker" style="margin-bottom:8px">VELKOMMEN TIL SOMI CIRCLE</small><strong>Takk for at du er en del av oss ♡</strong><small>Et personlig velkomstbrev som forklarer hvordan medlemskapet fungerer.</small></div>'+
'<div class="ph-article"><small class="ph-kicker" style="margin-bottom:8px">FAGLIG INSPIRASJON</small><strong>Gode rutiner mellom besøkene</strong><small>Generelle hudpleietips og informasjon – uten medisinske løfter.</small></div>'+
'<div class="ph-article"><small class="ph-kicker" style="margin-bottom:8px">NÅR DET ER RELEVANT</small><strong>Noe nytt hos SOMI</strong><small>Invitasjoner til aktuelle behandlinger og medlemssamtykkede nyheter.</small></div>'+
'<div class="ph-btn muted">Tilbake til min side ↗</div><div class="ph-subline">Ingen e-poster sendes fra denne demoen</div></div>'+
'<div class="ph-botnav"><span><b>⌂</b>Hjem</span><span><b>✧</b>Fordeler</span><span><b>▦</b>Behandling</span><span><b>♙</b>Profil</span></div>'}
];
var current=0,steps=[].slice.call(document.querySelectorAll("[data-stage]"));
var phone=document.getElementById("phone-screen");
var caption=document.getElementById("step-caption");
var next=document.getElementById("next-step");
function showStage(n){
if(!phone)return;
current=(n+stages.length)%stages.length;
phone.innerHTML=stages[current].html;
phone.scrollTop=0;
steps.forEach(function(b,i){var active=i===current;b.classList.toggle("active",active);b.setAttribute("aria-selected",String(active));b.setAttribute("tabindex",active?"0":"-1");});
if(caption)caption.textContent="Steg "+(current+1)+" av "+stages.length+" · "+stages[current].label;
if(next)next.textContent=current===stages.length-1?"Start på nytt ↺":"Neste steg →";
}
steps.forEach(function(b,i){b.addEventListener("click",function(){showStage(i)});b.addEventListener("keydown",function(e){if(e.key==="ArrowDown"||e.key==="ArrowRight"){e.preventDefault();showStage(i+1);steps[(i+1)%steps.length].focus()}if(e.key==="ArrowUp"||e.key==="ArrowLeft"){e.preventDefault();showStage(i-1);steps[(i+steps.length-1)%steps.length].focus()}})});
if(next)next.addEventListener("click",function(){showStage(current+1)});
showStage(0);
var filters=[].slice.call(document.querySelectorAll("[data-filter]"));
var modules=[].slice.call(document.querySelectorAll(".module-card"));
filters.forEach(function(b){b.addEventListener("click",function(){
filters.forEach(function(f){f.classList.toggle("active",f===b)});
var tag=b.getAttribute("data-filter");
modules.forEach(function(card){card.classList.toggle("is-hidden",tag!=="all"&&card.getAttribute("data-category")!==tag)});
var info=document.getElementById("module-detail");if(info)info.hidden=true;
})});
var info=document.getElementById("module-detail");
modules.forEach(function(card){card.addEventListener("click",function(){
if(!info)return;
document.getElementById("module-title").textContent=card.querySelector("h3").textContent;
document.getElementById("module-text").textContent=card.getAttribute("data-detail")||"";
info.hidden=false;info.scrollIntoView({behavior:"smooth",block:"nearest"});
})});
var close=document.getElementById("close-module");if(close)close.addEventListener("click",function(){info.hidden=true});
})();