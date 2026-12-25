#!/bin/bash
# Opens the app in a simulated iPhone, uses it, and prints pictures into the log. Example data only: the log is public.
set -u
APP=com.yl.thebigtrip; OUT=$PWD/simulator/out; mkdir -p "$OUT"
shot() { xcrun simctl io booted screenshot "$OUT/$1.png" >/dev/null 2>&1; echo "shot $1 $(date +%T)"; }
xcrun simctl launch booted $APP; sleep 12; shot start
DIR=$(xcrun simctl get_app_container booted $APP data)
DB=$(find "$DIR" -name ExpoSQLiteStorage -type f | head -1); echo "db: ${DB:+found}"
xcrun simctl terminate booted $APP
TODAY=$(date +%F) TOMORROW=$(date -v+1d +%F) node -e '
const p={id:"p1",name:"דוגמה",documents:[],have:{},reminders:[],packed:{},extraPacking:[],saved:[],taste:{},address:"f",passports:["il"]};
const s={v:1,started:true,current:"p1",people:[p],route:{stops:[["bangkok",3],["chiang-mai",4],["pai",3],["hanoi",3]].map(([id,days])=>({id,days})),start:process.env.TODAY,way:{}},favorites:[],expenses:[],budget:null,level:1,farRegions:false};
process.stdout.write(`INSERT INTO storage(key,value) VALUES("state",${"\x27"+JSON.stringify(s)+"\x27"}) ON CONFLICT(key) DO UPDATE SET value=excluded.value;`.replace("\"state\"","\x27state\x27"))' > "$OUT/seed.sql"
sqlite3 "$DB" < "$OUT/seed.sql" && echo seeded
# One session for every flow: starting the driver is the slow part. Each flow opens the app again, so one failure does not spoil the rest.
FLOWS=$OUT/flows; mkdir -p "$FLOWS"; ORDER=""
flow() { local n=$1; shift; ORDER="$ORDER\n    - $n"; printf 'appId: %s\n---\n- launchApp\n- extendedWaitUntil:\n    visible: "היום"\n    timeout: 90000\n%b\n- takeScreenshot: pic-%s\n' "$APP" "$*" "$n" > "$FLOWS/$n.yaml"; }
link() { flow "$1" "- openLink: thebigtrip://$2\n- tapOn:\n    text: \"Open|פתיחה\"\n    optional: true\n- extendedWaitUntil:\n    visible: \"$3\"\n    timeout: 40000"; }
find_() { echo "- scrollUntilVisible:\n    element: \"$1\"\n    timeout: 150000\n    speed: 25\n    visibilityPercentage: 60"; }
flow today '- assertVisible: "כאן עכשיו"'
flow route '- tapOn: "מסלול"\n- assertVisible: "המסלול"\n- tapOn: "עוד יום בבנגקוק"\n- assertVisible: "4 ימים"'
flow discover '- tapOn: "גילוי"\n- tapOn: "לחפש מדינה, מקום או אטרקציה"\n- inputText: "Tokyo"\n- assertVisible: "טוקיו.*"'
flow map '- tapOn: "מפה"\n- tapOn: "להתקרב"\n- swipe:\n    start: 70%, 50%\n    end: 40%, 60%\n- takeScreenshot: pic-map-moved\n- tapOn: "לוויין"\n- waitForAnimationToEnd:\n    timeout: 9000'
flow play '- tapOn: "אמת או חובה"\n- tapOn: "חובה"\n- takeScreenshot: pic-dare\n- tapOn: "חזרה"\n- assertVisible: "כאן עכשיו"'
flow yaruli '- tapOn: "יערולי"\n- tapOn: "איפה אוכלים?"\n- assertVisible: ".*בנגקוק.*"'
flow reminder '- tapOn: "תזכורות.*"\n- tapOn: "להתקשר הביתה"\n'"$(find_ לשמור)"'\n- tapOn: "לשמור"\n- tapOn:\n    text: "Allow|אפשר|אישור"\n    optional: true\n- assertVisible: "מה קרוב"'
flow document '- tapOn: "אני"\n'"$(find_ מסמכים)"'\n- tapOn: "מסמכים"\n- tapOn: "תמונה: דרכון"\n- waitForAnimationToEnd:\n    timeout: 8000\n- takeScreenshot: pic-picker\n- tapOn:\n    point: 20%, 45%\n- waitForAnimationToEnd:\n    timeout: 8000'
flow backup '- tapOn: "אני"\n'"$(find_ גיבוי)"'\n- tapOn: "גיבוי"\n- tapOn: "לשמור בלי מסמכים"\n- waitForAnimationToEnd:\n    timeout: 8000'
link place /place/pu-luong "פו לואנג"
link way /way/bangkok~chiang-mai ".*דלת.*"
link calendar /calendar ".*"
link share /share ".*"
printf 'flows: ["*"]\nexecutionOrder:\n  continueOnFailure: true\n  flowsOrder:%b\n' "$ORDER" > "$FLOWS/config.yaml"
touch "$OUT/before"; export MAESTRO_DRIVER_STARTUP_TIMEOUT=400000
( cd "$OUT" && for try in 1 2; do maestro test flows > "maestro-$try.log" 2>&1; echo "maestro end $try $(date +%T)"; grep -aE "Passed|Failed|Flows" "maestro-$try.log" && break; tail -25 "maestro-$try.log"; done )
find "$OUT" "$HOME/.maestro/tests" -name "*.png" -newer "$OUT/before" ! -path "$OUT/pic-*" | while read -r f; do n=$(basename "$f" .png); case "$n" in pic-*) ;; *) n="failed-$(echo "$n" | tr -cd 'a-z')";; esac; cp "$f" "$OUT/$n.png" 2>/dev/null; done
# How long a cold start takes, from launch to the first screen.
xcrun simctl terminate booted $APP; xcrun simctl launch booted $APP; for t in 2 4 7 11; do sleep $((t < 5 ? 2 : t < 8 ? 3 : 4)); shot "cold-$t"; done
xcrun simctl ui booted appearance dark; sleep 3; shot dark; xcrun simctl ui booted appearance light
ls "$(xcrun simctl get_app_container booted $APP)/PlugIns"
echo "saved in the phone:"; sqlite3 "$DB" "select value from storage where key='state'" | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const s=JSON.parse(t);console.log(JSON.stringify({days:s.route.stops.map(x=>x.days),reminders:s.people[0].reminders,documents:s.people[0].documents.map(d=>[d.type,d.size])}))})'
find "$DIR/Documents/documents" -type f -exec ls -l {} \; 2>/dev/null | awk '{print "document file",$5}'
xcrun simctl spawn booted log show --last 15m --style compact --predicate 'processImagePath CONTAINS "app.app" AND messageType == fault' 2>/dev/null | tail -8 | cut -c1-240
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "^app" | head
pictures() { for f in "$@"; do [ -f "$f" ] || continue; n=$(basename "$f" .png); sips -Z 1100 -s format jpeg -s formatOptions 45 "$f" --out "$OUT/$n.jpg" >/dev/null 2>&1; base64 -i "$OUT/$n.jpg" | tr -d '\n' | fold -w 6000 | awk -v n="$n" '{print "IMG|" n "|" NR "|" $0}'; echo; done; }
pictures "$OUT"/*.png
# Last: does it really ring. The app is closed and the clock moves to a minute before nine on the day of the reminder.
xcrun simctl terminate booted $APP; REAL=$(date +%s); NEXT=$(date -v+7d +%m%d)
sudo systemsetup -setusingnetworktime off >/dev/null 2>&1; sudo date "${NEXT}0859$(date -v+7d +%y).40" >/dev/null; sleep 45; xcrun simctl io booted screenshot "$OUT/ring.png" >/dev/null 2>&1
sudo date -r $((REAL + 47)) >/dev/null 2>&1; sudo sntp -sS time.apple.com >/dev/null 2>&1; date
pictures "$OUT/ring.png"
