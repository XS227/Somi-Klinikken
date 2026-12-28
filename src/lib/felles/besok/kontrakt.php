<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') exit;
require_once __DIR__.'/besok.php';
function verifyVisit(bool $ok): void { if (!$ok) throw new Exception('Besøkskontroll feilet'); }
$v=['source'=>'chatgpt','campaign'=>'cmpn_'.str_repeat('a',32),'entry'=>'partner','previous'=>'','page'=>'partner','action'=>'start'];
$a=tempnam(sys_get_temp_dir(),'visita'); $b=tempnam(sys_get_temp_dir(),'visitb');
try {
    $now=new DateTimeImmutable('2026-12-28T00:10:00+01:00');
    foreach (['campaign'=>'sensitive','entry'=>'/secret','action'=>'phone','source'=>[], 'text'=>'not allowed'] as $k=>$w)
        verifyVisit(!SiVisits::valid([$k=>$w]+$v));
    SiVisits::record($a,$v,$now->modify('-31 days'));
    SiVisits::record($a,$v,$now->modify('-1 day'));
    SiVisits::record($a,$v,$now);
    SiVisits::record($a,['source'=>'test','campaign'=>'']+$v,$now);
    foreach (['view','view','form_submitted'] as $event)
        SiVisits::record($a,['action'=>$event,'page'=>'contact','previous'=>'partner']+$v,$now);
    $t=SiVisits::tables($a,[$v['campaign']=>'<img>'],$now);
    verifyVisit(count($t[0]['rows'])===1 && $t[0]['rows'][0][2]==='1' && $t[0]['rows'][0][3]==='2');
    verifyVisit($t[1]['rows'][0][2]==='2' && $t[2]['rows'][0][3]==='2' && $t[3]['rows'][0][3]==='1');
    verifyVisit(!str_contains(SiVisits::html($t),'<img>'));
    verifyVisit(SiVisits::tables($b,[],$now)[0]['rows']===[]);
    verifyVisit((new PDO('sqlite:'.$a))->query("SELECT min(day) FROM visits")->fetchColumn()==='2026-12-27');
    $row=fn($c)=>['dimensionValues'=>[['value'=>'chatgpt / cpc'],['value'=>$c]],'metricValues'=>array_map(fn($n)=>['value'=>$n],[2,1,3,20])];
    $ga=SiVisits::todayGA(fn($q)=>['metricHeaders'=>[], 'rows'=>[$row('test'),$row('ok')]]);
    verifyVisit($ga['rows']===[['ChatGPT','2','1','3','20']]);
    verifyVisit(!SiVisits::todayGA(fn($q)=>[])['rows']);
    echo "OK besøk, kundeskille, sletting og rapport\n";
} finally { unlink($a); unlink($b); }
