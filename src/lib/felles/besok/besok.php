<?php
declare(strict_types=1);

/** One private SQLite file per installation, containing daily totals only. */
final class SiVisits {
    const SOURCES = ['chatgpt','google','meta','other','direct','referral','test'];
    const PAGES = ['home'=>'Forside','partner'=>'Partner','shop'=>'Nettbutikk','product'=>'Produkt',
        'contact'=>'Kontakt','film'=>'Film','price'=>'Priser','booking'=>'Booking','other'=>'Annen side'];
    const ACTIONS = ['start'=>'Besøksstart','view'=>'Sidevisning','visible10'=>'Synlig i 10 s','visible30'=>'Synlig i 30 s',
        'video'=>'Video startet','contact_click'=>'Kontaktklikk','booking_click'=>'Bookingklikk',
        'phone_click'=>'Telefonklikk','email_click'=>'E-postklikk','chat_first_message'=>'Første melding',
        'form_submitted'=>'Skjema sendt','proposal_requested'=>'Forslag bestilt','call_requested'=>'Samtale bestilt',
        'add_to_cart'=>'Lagt i kurv','begin_checkout'=>'Kasse åpnet','purchase'=>'Kjøp meldt','generate_lead'=>'Henvendelse meldt'];

    public static function valid(array $v): bool {
        if (count($v)!==6) return false;
        foreach (['source','campaign','entry','previous','page','action'] as $k)
            if (!is_string($v[$k] ?? null)) return false;
        return in_array($v['source'],self::SOURCES,true)
            && ($v['campaign']==='' || ($v['source']==='chatgpt' && preg_match('/^cmpn_[a-f0-9]{32}$/D',$v['campaign'])))
            && isset(self::PAGES[$v['entry']],self::PAGES[$v['page']],self::ACTIONS[$v['action']])
            && ($v['previous']==='' || isset(self::PAGES[$v['previous']]))
            && ($v['action']!=='start' || ($v['previous']==='' && $v['entry']===$v['page']));
    }

    private static function open(string $path): PDO {
        $db=new PDO('sqlite:'.$path,null,null,[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_TIMEOUT=>2]);
        $db->exec('CREATE TABLE IF NOT EXISTS visits (
            day TEXT, source TEXT, campaign TEXT, entry TEXT, previous TEXT, page TEXT, action TEXT, n INTEGER,
            PRIMARY KEY(day,source,campaign,entry,previous,page,action)) WITHOUT ROWID');
        return $db;
    }

    public static function record(string $path,array $v,DateTimeImmutable $now): void {
        if (!self::valid($v)) throw new InvalidArgumentException();
        $db=self::open($path);
        $day=$now->format('Y-m-d');
        $db->exec('BEGIN IMMEDIATE');
        try {
            $db->prepare('DELETE FROM visits WHERE day<?')->execute([$now->modify('-29 days')->format('Y-m-d')]);
            $args=[$day,$v['source'],$v['campaign'],$v['entry'],$v['previous'],$v['page'],$v['action']];
            $update=$db->prepare('UPDATE visits SET n=n+1 WHERE day=? AND source=? AND campaign=? AND entry=? AND previous=? AND page=? AND action=? AND n<1000000');
            $update->execute($args);
            if (!$update->rowCount()) {
                // Place a hard bound on cardinality even for forged requests.
                $db->prepare('INSERT OR IGNORE INTO visits SELECT ?,?,?,?,?,?,?,1 WHERE (SELECT COUNT(*) FROM visits WHERE day=?)<5000')->execute([...$args,$day]);
            }
            $db->exec('COMMIT');
        } catch (Throwable $e) { $db->exec('ROLLBACK'); throw $e; }
    }

    public static function now(): DateTimeImmutable { return new DateTimeImmutable('now',new DateTimeZone('Europe/Oslo')); }

    public static function receive(string $path,array $hosts): never {
        header('Cache-Control: no-store');
        $host=strtolower($_SERVER['HTTP_HOST'] ?? '');
        if ($_SERVER['REQUEST_METHOD']!=='POST' || !in_array($host,$hosts,true) ||
            ($_SERVER['HTTP_ORIGIN'] ?? '')!=='https://'.$host ||
            ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin')!=='same-origin') {http_response_code(403); exit;}
        if (($_SERVER['CONTENT_TYPE'] ?? '')!=='application/json') {http_response_code(415); exit;}
        $raw=file_get_contents('php://input',false,null,0,385);
        $v=json_decode($raw ?: '',true,3);
        if (strlen($raw ?: '')>384 || !is_array($v) || !self::valid($v)) {http_response_code(400); exit;}
        try {self::record($path,$v,self::now()); http_response_code(204);}
        catch (Throwable) {http_response_code(503);}
        exit;
    }

    /** Counts of browser events, never unique persons or authoritative orders. */
    public static function tables(string $path, array $names=[], ?DateTimeImmutable $now=null): array {
        $now ??= self::now();
        $today=$now->format('Y-m-d');
        $week=$now->modify('-6 days')->format('Y-m-d');
        $tables=[];
        $db=is_file($path) ? self::open($path) : null;
        $label=static fn($r)=>$r['campaign']!=='' ? ($names[$r['campaign']] ?? 'ChatGPT · '.substr($r['campaign'],5,10)) : $r['source'];
        foreach ([$today=>'I dag', $week=>'Siste 7 dager'] as $from=>$period) {
            $rows=[];
            if ($db) {
                $q=$db->prepare("SELECT source,campaign,entry,
                    SUM(CASE WHEN action='start' THEN n ELSE 0 END) starts,
                    SUM(CASE WHEN action='view' THEN n ELSE 0 END) views,
                    SUM(CASE WHEN action='visible10' THEN n ELSE 0 END) sec10,
                    SUM(CASE WHEN action='visible30' THEN n ELSE 0 END) sec30,
                    SUM(CASE WHEN action='video' THEN n ELSE 0 END) videos
                    FROM visits WHERE day BETWEEN ? AND ? AND source!='test'
                    GROUP BY source,campaign,entry ORDER BY views DESC,starts DESC,source,campaign,entry LIMIT 25");
                $q->execute([$from,$today]);
                foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r)
                    $rows[]=[$label($r),self::PAGES[$r['entry']],$r['starts'],$r['views'],$r['sec10'],$r['sec30'],$r['videos']];
            }
            $tables[]=['title'=>"$period · lokal måling med samtykke (Oslo, topp 25)",
                'head'=>['Kilde / kampanje','Inngang','Starter','Visninger','10 s','30 s','Video'],'rows'=>$rows];
        }
        foreach ([true,false] as $nav) {
            $rows=[];
            if ($db) {
                $where=$nav ? "action='view' AND previous<>''" : "action NOT IN ('start','view','visible10','visible30','video')";
                $key=$nav ? 'previous' : 'action';
                $q=$db->prepare("SELECT source,campaign,$key AS item,page,SUM(n) total FROM visits
                    WHERE day=? AND source!='test' AND $where GROUP BY source,campaign,$key,page ORDER BY total DESC LIMIT 25");
                $q->execute([$today]);
                foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r)
                    $rows[]=[$label($r),($nav ? self::PAGES : self::ACTIONS)[$r['item']],self::PAGES[$r['page']],$r['total']];
            }
            $tables[]=['title'=>$nav?'Videre navigasjon i dag · topp 25':'Handlinger i dag · topp 25',
                'head'=>['Kilde / kampanje',$nav?'Fra':'Handling',$nav?'Til':'Side','Antall'],'rows'=>$rows];
        }
        foreach ($tables as &$t) foreach ($t['rows'] as &$row) $row=array_map('strval',$row);
        return $tables;
    }

    /** Separate GA4 snapshot. Group free-text labels before returning data to panel or MCP. */
    public static function todayGA(callable $run): array {
        $table=['title'=>'GA4 i dag · foreløpig, i eiendommens tidssone',
            'head'=>['Kilde','Økter','Engasjerte økter','Visninger','Aktive sekunder'],'rows'=>[]];
        try {
            $r=$run(['dateRanges'=>[['startDate'=>'today','endDate'=>'today']],
                'dimensions'=>[['name'=>'sessionSourceMedium'],['name'=>'sessionCampaignName']],
                'metrics'=>array_map(fn($name)=>['name'=>$name],['sessions','engagedSessions','screenPageViews','userEngagementDuration']),
                'limit'=>1000]);
            if (!isset($r['metricHeaders']) || ($r['rowCount'] ?? 0)>1000) throw new RuntimeException();
            $totals=[];
            foreach ($r['rows'] ?? [] as $row) {
                [$source,$campaign]=array_column($row['dimensionValues'],'value');
                if (preg_match('/^(test|demo|qa)([-_ ]|$)/i',$campaign)) continue;
                $group=match(strtolower(explode(' / ',$source)[0])) {
                    'chatgpt','chatgpt.com'=>'ChatGPT', 'google'=>'Google', '(direct)'=>'Direkte',
                    'facebook','instagram','meta'=>'Meta', default=>'Andre eller ukjent'
                };
                $totals[$group] ??= [0,0,0,0];
                foreach ($row['metricValues'] as $i=>$metric) $totals[$group][$i]+=(float)$metric['value'];
            }
            foreach ($totals as $group=>$v) $table['rows'][]=[$group,...array_map(fn($n)=>(string)round($n),$v)];
        } catch (Throwable) { $table['title']='GA4 i dag · ingen fullstendig rapport tilgjengelig'; }
        return $table;
    }

    public static function html(array $tables): string {
        $out='<p>Kun besøk med samtykke. En ny fane eller 30 min uten aktivitet starter et nytt besøk. 10 og 30 sekunder gjelder synlige sider. Handlinger telles én gang per sidevisning og er ikke bekreftede salg. Testtrafikk er utelatt.</p>';
        foreach ($tables as $t) {
            $out.='<h3>'.htmlspecialchars($t['title']).'</h3>';
            if (!$t['rows']) {$out.='<p>Ingen registrerte hendelser i perioden.</p>';continue;}
            $out.='<div style="overflow-x:auto"><table style="width:100%;text-align:left"><thead><tr>';
            foreach ($t['head'] as $h) $out.='<th scope="col">'.htmlspecialchars($h).'</th>';
            $out.='</tr></thead><tbody>';
            foreach ($t['rows'] as $row) {
                $out.='<tr>';
                foreach ($row as $v) $out.='<td>'.htmlspecialchars($v).'</td>';
                $out.='</tr>';
            }
            $out.='</tbody></table></div>';
        }
        return $out;
    }
}
