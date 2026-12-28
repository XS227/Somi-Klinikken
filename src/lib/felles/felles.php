<?php
declare(strict_types=1);
/* Fellesmoduler: kontroll, ny versjon og levering. Kilde: XS227/sipress. Se docs/FELLESMODULER.md der.
 *   php felles.php kontroll [git-gren]          filene stemmer med manifestet, og versjonen er økt siden grenen
 *   php felles.php versjon <modul> <x.y.z>      skriv nytt manifest (bare i SIpress)
 *   php felles.php lever <modul> <målmappe>     kopier en innsjekket versjon til en kunde (bare fra SIpress) */
final class Felles {
    public static function json(string $file): array {
        $d = json_decode((string)@file_get_contents($file), true);
        if (!is_array($d)) throw new RuntimeException("Kan ikke lese $file");
        return $d;
    }
    public static function files(string $dir): array {
        $out = [];
        foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS)) as $f) {
            $name = substr($f->getPathname(), strlen($dir) + 1);
            if (!in_array($name, ['modul.json', 'levert.json', 'avvik.json'], true)) $out[$name] = hash_file('sha256', $f->getPathname());
        }
        ksort($out);
        return $out;
    }
    public static function write(string $file, array $data): void {
        $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) . "\n";
        if (file_put_contents($file, $json) !== strlen($json)) throw new RuntimeException("Kan ikke skrive $file");
    }
    /** Avvik fra manifestet som tekst. Tom liste = i orden. avvik.json gir midlertidige unntak: {"fil": {"sha256","grunn","sak"}}. */
    public static function errors(string $dir): array {
        $name = basename($dir); $e = [];
        try {
            $m = self::json("$dir/modul.json");
            if (($m['module'] ?? '') !== $name || !is_int($m['schema'] ?? null) || !preg_match('/^[1-9]\d*\.\d+\.\d+$/D', (string)($m['version'] ?? '')) || !is_array($m['files'] ?? null) || !$m['files']) return ["$name: ugyldig manifest"];
            $ex = is_file("$dir/avvik.json") ? self::json("$dir/avvik.json") : [];
            $have = self::files($dir);
        } catch (RuntimeException $x) { return ["$name: " . $x->getMessage()]; }
        foreach ($have + $m['files'] as $f => $_) {
            if (($have[$f] ?? '') === ($m['files'][$f] ?? '')) continue;
            $a = $ex[$f] ?? [];
            if (isset($have[$f]) && ($a['sha256'] ?? '') === $have[$f] && trim((string)($a['grunn'] ?? '')) !== '' && trim((string)($a['sak'] ?? '')) !== '') continue;
            $e[] = "$name: $f " . (!isset($have[$f]) ? 'mangler' : (isset($m['files'][$f]) ? 'er endret' : 'står ikke i manifestet'));
        }
        if (!preg_match('/^## ' . preg_quote($m['version'], '/') . '$/m', (string)@file_get_contents("$dir/ENDRINGER.md"))) $e[] = "$name: ENDRINGER.md mangler {$m['version']}";
        if (is_file("$dir/levert.json")) {
            $l = json_decode((string)file_get_contents("$dir/levert.json"), true);
            if (($l['version'] ?? '') !== $m['version'] || ($l['manifest'] ?? '') !== hash_file('sha256', "$dir/modul.json") || !preg_match('/^[a-f0-9]{40}$/D', (string)($l['source_commit'] ?? ''))) $e[] = "$name: levert.json stemmer ikke med manifestet";
        }
        return $e;
    }
    public static function modules(string $root): array { return array_map('dirname', glob("$root/*/modul.json") ?: []); }
    public static function git(string $dir, string ...$args): array {
        exec('git -C ' . escapeshellarg($dir) . ' ' . implode(' ', array_map('escapeshellarg', $args)) . ' 2>/dev/null', $out, $code);
        return [$code, implode("\n", $out)];
    }
    /** Endret modul uten høyere versjon enn på grenen. */
    public static function unbumped(string $dir, string $ref): array {
        if (self::git($dir, 'rev-parse', '--verify', "$ref^{commit}")[0] !== 0) return ["Fant ikke $ref"];
        [$code, $old] = self::git($dir, 'show', "$ref:./modul.json");
        if ($code !== 0) return [];
        $old = json_decode($old, true); $new = self::json("$dir/modul.json");
        $same = ($old['files'] ?? null) == $new['files'] && ($old['schema'] ?? null) === $new['schema'];
        $cmp = version_compare($new['version'], (string)($old['version'] ?? '0'));
        return $cmp > 0 || ($cmp === 0 && $same) ? [] : [basename($dir) . ': innholdet er endret uten høyere versjon'];
    }
    public static function version(string $dir, string $v): void {
        if (is_file("$dir/levert.json")) throw new RuntimeException('Dette er en levert kopi. Endre modulen i SIpress.');
        $m = self::json("$dir/modul.json");
        if (!preg_match('/^[1-9]\d*\.\d+\.\d+$/D', $v) || version_compare($v, $m['version']) <= 0) throw new RuntimeException("Versjonen må være høyere enn {$m['version']}");
        if (!preg_match('/^## ' . preg_quote($v, '/') . '$/m', (string)@file_get_contents("$dir/ENDRINGER.md"))) throw new RuntimeException("Skriv «## $v» i ENDRINGER.md først");
        self::write("$dir/modul.json", ['module' => basename($dir), 'version' => $v, 'schema' => $m['schema'], 'files' => self::files($dir)]);
    }
    public static function deliver(string $dir, string $target): void {
        if (is_file("$dir/levert.json")) throw new RuntimeException('Lever fra SIpress, ikke fra en levert kopi.');
        if ($e = self::errors($dir)) throw new RuntimeException(implode("\n", $e));
        [$code, $dirty] = self::git($dir, 'status', '--porcelain', '--', '.', '../felles.php'); [$c2, $sha] = self::git($dir, 'log', '-1', '--format=%H', '--', '.', '../felles.php');
        if ($code !== 0 || $c2 !== 0 || $dirty !== '' || $sha === '') throw new RuntimeException('Modulen må være sjekket inn først.');
        $m = self::json("$dir/modul.json"); $to = rtrim($target, '/') . '/' . basename($dir);
        if (is_dir($to)) {
            // Endringer hos kunden skal aldri overskrives stille.
            if ($e = self::errors($to)) throw new RuntimeException("Kopien er endret hos kunden. Før endringen inn i SIpress først:\n" . implode("\n", $e));
            if (is_file("$to/avvik.json")) throw new RuntimeException('Kopien har avvik.json. Løs unntakene først.');
            $old = self::json("$to/modul.json");
            if (version_compare($m['version'], $old['version']) < 0) throw new RuntimeException("Kunden har nyere versjon ({$old['version']}).");
            if ($m['version'] === $old['version'] && $m != $old) throw new RuntimeException('Samme versjon, men ulikt innhold.');
            foreach (array_diff_key($old['files'], $m['files']) as $f => $_) unlink("$to/$f");
        }
        foreach (array_keys($m['files']) as $f) {
            if (!is_dir(dirname("$to/$f"))) mkdir(dirname("$to/$f"), 0755, true);
            if (!copy("$dir/$f", "$to/$f")) throw new RuntimeException("Kunne ikke kopiere $f");
        }
        if (!copy("$dir/modul.json", "$to/modul.json") || !copy(__FILE__, rtrim($target, '/') . '/felles.php')) throw new RuntimeException('Kopieringen feilet.');
        self::write("$to/levert.json", ['source' => 'XS227/sipress', 'source_commit' => $sha, 'version' => $m['version'], 'manifest' => hash_file('sha256', "$to/modul.json")]);
    }
    public static function main(array $a): int {
        try {
            $cmd = $a[1] ?? ''; $dir = __DIR__ . '/' . basename($a[2] ?? '');
            if ($cmd === 'versjon' && isset($a[3])) { self::version($dir, $a[3]); echo "Manifest skrevet.\n"; return 0; }
            if ($cmd === 'lever' && isset($a[3])) { self::deliver($dir, $a[3]); echo "Levert.\n"; return 0; }
            if ($cmd !== 'kontroll') { echo "Bruk: felles.php kontroll [gren] | versjon <modul> <x.y.z> | lever <modul> <målmappe>\n"; return 2; }
            $e = ($mods = self::modules(__DIR__)) ? [] : ['Fant ingen fellesmoduler'];
            foreach ($mods as $d) $e = [...$e, ...self::errors($d), ...(isset($a[2]) ? self::unbumped($d, $a[2]) : [])];
            foreach ($e as $x) fwrite(STDERR, "FEIL $x\n");
            if (!$e) echo count($mods) . " fellesmodul(er) stemmer med manifestet\n";
            return $e ? 1 : 0;
        } catch (RuntimeException $x) { fwrite(STDERR, 'FEIL ' . $x->getMessage() . "\n"); return 1; }
    }
}
if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) exit(Felles::main($argv));
