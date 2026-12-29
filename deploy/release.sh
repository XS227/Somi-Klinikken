#!/usr/bin/env bash
# SOMI-utrulling: bygger `nextjs-app` og ruller den ut til produksjon på samme server.
# Bruk:  bash deploy/release.sh      (stopper tjenesten ca. 3-5 min)
# Tar backup av .next, .env og databasen (EJSON), bygger, starter, verifiserer og ruller
# automatisk tilbake hvis bygg eller helsesjekk feiler. Se docs/DEPLOY.md.
set -uo pipefail

REPO=${SOMI_REPO:-/home/ubuntu/somi-klinikken}
TARGET_BRANCH=nextjs-app
TS=$(date -u +%Y%m%dT%H%M%SZ)
BK=${SOMI_BACKUPS:-/home/ubuntu/backups}/somi-deploy-$TS
LOG=$BK/deploy.log
SVC=somi-klinikken.service

mkdir -p "$BK" && chmod 700 "$BK"
exec > >(tee -a "$LOG") 2>&1
say() { echo "[$(date -u +%H:%M:%S)] $*"; }

cd "$REPO"
OLD_BRANCH=$(git rev-parse --abbrev-ref HEAD)
OLD_SHA=$(git rev-parse HEAD)
say "Gjeldende: $OLD_BRANCH @ ${OLD_SHA:0:7}; mål: origin/$TARGET_BRANCH"

rollback() {
  say "!!! ROLLBACK"
  sudo systemctl stop $SVC || true
  # Fjern det nye bygget bare når det forrige faktisk finnes.
  if [ -d "$BK/.next.old" ]; then rm -rf "$REPO/.next"; mv "$BK/.next.old" "$REPO/.next"; fi
  git -C "$REPO" checkout -q "$OLD_BRANCH" 2>&1 || git -C "$REPO" checkout -q "$OLD_SHA"
  sudo systemctl start $SVC
  sleep 8
  say "Tilbakeført til $OLD_BRANCH @ ${OLD_SHA:0:7}. HTTP lokalt: $(curl -s -o /dev/null -w '%{http_code}' -m 20 http://127.0.0.1:3002/)"
  exit 1
}

# 1. Preflight ---------------------------------------------------------------
say "1/7 Preflight"
git fetch -q origin || { say "git fetch feilet"; exit 1; }
git diff --quiet || { say "Urensede endringer i sporede filer – avbryter"; git status --short | head; exit 1; }
git merge-base --is-ancestor "$OLD_SHA" origin/$TARGET_BRANCH && say "(live HEAD er forfar til $TARGET_BRANCH)" \
  || say "NB: live-gren har commits som ikke er i $TARGET_BRANCH ($(git log --oneline origin/$TARGET_BRANCH..HEAD | wc -l) stk) – de blir liggende på grenen $OLD_BRANCH"
AVAIL=$(df --output=avail -BG / | tail -1 | tr -dc 0-9); [ "$AVAIL" -ge 5 ] || { say "For lite disk ($AVAIL GB)"; exit 1; }
if git diff --quiet "$OLD_SHA" origin/$TARGET_BRANCH -- package.json package-lock.json; then NEED_NPM=0; else NEED_NPM=1; say "package-lock endret – kjører npm ci"; fi

# 2. Backup -------------------------------------------------------------------
say "2/7 Backup til $BK"
echo "$OLD_BRANCH $OLD_SHA" > "$BK/previous-commit.txt"
cp "$REPO/.env" "$BK/env.copy" && chmod 600 "$BK/env.copy"
( cd "$REPO" && node -e '
const {MongoClient}=require("mongodb");const {EJSON}=require("bson");const fs=require("fs");
require("dotenv").config({path:".env"});
(async()=>{const c=await MongoClient.connect(process.env.DATABASE_URL);const db=c.db();
const out=process.argv[1];fs.mkdirSync(out,{recursive:true});let n=0;
for(const {name} of await db.listCollections().toArray()){const docs=await db.collection(name).find({}).toArray();fs.writeFileSync(out+"/"+name+".ejson",EJSON.stringify(docs));n+=docs.length}
console.log("DB-eksport:",n,"dokumenter");await c.close()})().catch(e=>{console.error("DB-eksport feilet",e.message);process.exit(2)})' "$BK/db" ) || { say "DB-backup feilet – avbryter (ingenting er endret)"; exit 1; }
chmod -R go-rwx "$BK"

# 3. Stopp og bytt kode -------------------------------------------------------
say "3/7 Stopper $SVC og bytter til $TARGET_BRANCH"
sudo systemctl stop $SVC || { say "Kunne ikke stoppe tjenesten"; exit 1; }
# Flyttes, ikke kopieres: forrige bygg er sikkerhetskopien.
mv "$REPO/.next" "$BK/.next.old" || { say "Kunne ikke flytte forrige bygg"; sudo systemctl start $SVC; exit 1; }
git checkout -q -B $TARGET_BRANCH origin/$TARGET_BRANCH || rollback
say "Kode: $(git log -1 --format='%h %s')"

# 4. Bygg ---------------------------------------------------------------------
say "4/7 Bygger (kan ta flere minutter)"
if [ "$NEED_NPM" = 1 ]; then npm ci || rollback; fi
npm run build || rollback

# 5. Start --------------------------------------------------------------------
say "5/7 Starter $SVC"
sudo systemctl start $SVC || rollback
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' -m 10 http://127.0.0.1:3002/ || true)
  [ "$code" = 200 ] && break; sleep 2
done
[ "$code" = 200 ] || { say "Lokal helsesjekk feilet ($code)"; rollback; }

# 6. Verifisering -------------------------------------------------------------
say "6/7 Verifiserer"
FAIL=0
chk() { local url=$1 pat=$2; local body; body=$(curl -s -m 30 "$url" || true); local c; c=$(curl -s -o /dev/null -w '%{http_code}' -m 30 "$url" || true)
  if [ "$c" = 200 ] && { [ -z "$pat" ] || grep -q -- "$pat" <<<"$body"; }; then say "OK   $url"; else say "FEIL $url ($c, mønster: ${pat:-ingen})"; FAIL=1; fi; }
chk https://somiklinikken.no/ "Hudklinikk i Sandnes"
chk https://somiklinikken.no/om "resepsjon"
chk https://somiklinikken.no/behandlinger/permanent-makeup "lipblush.mp4"
chk https://somiklinikken.no/behandlinger/medisinsk-hudpleie "microneedling-season-is-up.mp4"
chk https://somiklinikken.no/behandlinger/laser-harfjerning "soprano-ice-3-bolgelengder.mp4"
chk https://somiklinikken.no/behandlinger/vippeloft-sandnes "brynstyling.mp4"
chk https://somiklinikken.no/blogg ""
chk https://somiklinikken.no/booking ""
chk https://somiklinikken.no/priser ""
for f in /v/kort/hudpleie.mp4 /v/behandling/lipblush.mp4 /img/somi/resepsjon.webp /img/kategorier/hudpleie.webp; do
  c=$(curl -s -o /dev/null -w '%{http_code}' -m 30 "https://somiklinikken.no$f"); [ "$c" = 200 ] && say "OK   $f" || { say "FEIL $f ($c)"; FAIL=1; }; done
a=$(curl -s -o /dev/null -w '%{http_code}' -m 20 https://somiklinikken.no/admin/login); [ "$a" = 200 ] && say "OK   /admin/login" || { say "FEIL /admin/login ($a)"; FAIL=1; }
s=$(curl -s -o /dev/null -w '%{http_code}' -m 20 https://somiklinikken.no/api/somi/agent); [ "$s" = 401 ] && say "OK   /api/somi/agent 401 uten innlogging" || { say "FEIL /api/somi/agent ($s, forventet 401)"; FAIL=1; }
systemctl is-active --quiet $SVC || { say "FEIL tjenesten er ikke aktiv"; FAIL=1; }
[ "$FAIL" = 0 ] || rollback

# 7. Ferdig ---------------------------------------------------------------------
say "7/7 FERDIG. Nå: $(git log -1 --format='%h %s')"
say "Rollback senere: bash $BK/rollback.sh"
cat > "$BK/rollback.sh" <<EOF
#!/usr/bin/env bash
set -e
[ -d $BK/.next.old ] || { echo "Bygget i denne kopien er ryddet bort. Bygg commit $OLD_SHA på nytt."; exit 1; }
sudo systemctl stop $SVC
rm -rf $REPO/.next && cp -a $BK/.next.old $REPO/.next
git -C $REPO checkout -q $OLD_BRANCH
sudo systemctl start $SVC
sleep 8; curl -s -o /dev/null -w 'lokal HTTP %{http_code}\n' -m 20 http://127.0.0.1:3002/
EOF
chmod 700 "$BK/rollback.sh"

# Rydding: byggcachen trengs ikke for tilbakerulling, og bare de nyeste byggene beholdes.
# Database, .env og commit-nummer beholdes i alle kopier.
rm -rf "$BK/.next.old/cache"
KEEP=${SOMI_KEEP_BUILDS:-5}
ls -1d "$(dirname "$BK")"/somi-deploy-20[0-9][0-9][0-9][0-9][0-9][0-9]T*Z 2>/dev/null | sort -r | tail -n +$((KEEP + 1)) | while read -r old; do
  [ -d "$old/.next.old" ] || [ -d "$old/.next.copy" ] || continue
  # Eldre rollback.sh sletter .next før den kopierer, så den må ikke kunne kjøres uten bygg.
  [ -f "$old/rollback.sh" ] && mv "$old/rollback.sh" "$old/rollback.utgatt" && chmod 600 "$old/rollback.utgatt"
  rm -rf "$old/.next.old" "$old/.next.copy"
  say "Ryddet gammelt bygg i $(basename "$old") (database og .env er beholdt)"
done
