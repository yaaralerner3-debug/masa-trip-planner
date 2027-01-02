#!/bin/bash
# Opens the app in a simulated iPhone, uses it, and prints pictures into the log. Example data only: the log is public.
set -u
APP=com.yl.thebigtrip; OUT=$PWD/simulator/out; mkdir -p "$OUT"
shot() { xcrun simctl io booted screenshot "$OUT/$1.png" >/dev/null 2>&1; echo "shot $1 $(date +%T)"; }
MAIN="$OUT/watch"; mkdir -p "$MAIN"
# A picture with nothing but the opening screen, or a black one, packs into a small file.
size() { xcrun simctl io booted screenshot "$MAIN/$1.png" >/dev/null 2>&1; stat -f %z "$MAIN/$1.png" 2>/dev/null || echo 0; }
# Why the app is stuck: how busy the computer is, and what the main thread is doing.
why() { echo "STUCK $1 $(date +%T) $(uptime | sed 's/.*load/load/')"; ps -Aro %cpu,comm | head -7; local p; p=$(pgrep -f "app.app/app$" | head -1); echo "pid ${p:-none}"; [ -n "$p" ] && { sample "$p" 3 -file "$MAIN/s.txt" >/dev/null 2>&1; grep -A45 "Call graph" "$MAIN/s.txt" | cut -c1-170; }; }
# Seconds from launch to a screen with content. Settings, made by Apple, is the comparison.
cold() { for k in $(seq 1 "$3"); do xcrun simctl terminate booted "$2" 2>/dev/null; sleep 3; local a; a=$(date +%s); xcrun simctl launch booted "$2" >/dev/null; local z=0 t=0 told=; while [ $t -lt 100 ]; do z=$(size cold); t=$(($(date +%s) - a)); [ "$z" -gt "$4" ] && break; [ $t -gt 35 ] && [ -z "$told" ] && { told=1; why "$1"; }; sleep 1; done; echo "COLD $1 $k: ${t}s size $z"; done; }
cold settings-before com.apple.Preferences 2 180000
xcrun simctl launch booted $APP; sleep 12; shot start; echo "start size $(stat -f %z "$OUT/start.png")"
DIR=$(xcrun simctl get_app_container booted $APP data)
# A slow machine can need a minute to open the app the first time, and the database appears only then.
DB=; for k in $(seq 1 60); do DB=$(find "$DIR" -name ExpoSQLiteStorage -type f | head -1); [ -n "$DB" ] && sqlite3 "$DB" "select 1 from storage limit 1" >/dev/null 2>&1 && break; sleep 5; done; echo "db: ${DB:+found} after $k tries"
xcrun simctl terminate booted $APP
TODAY=$(date +%F) TOMORROW=$(date -v+1d +%F) node -e '
const p={id:"p1",name:"דוגמה",documents:[],have:{},reminders:[],packed:{},extraPacking:[],saved:[],taste:{},address:"f",passports:["il"]};
const s={v:1,started:true,current:"p1",people:[p],route:{stops:[["bangkok",3],["chiang-mai",4],["pai",3],["hanoi",3]].map(([id,days])=>({id,days})),start:process.env.TODAY,way:{}},favorites:[],expenses:[],budget:null,level:1,farRegions:false};
process.stdout.write(`INSERT INTO storage(key,value) VALUES("state",${"\x27"+JSON.stringify(s)+"\x27"}) ON CONFLICT(key) DO UPDATE SET value=excluded.value;`.replace("\"state\"","\x27state\x27"))' > "$OUT/seed.sql"
sqlite3 "$DB" < "$OUT/seed.sql" && echo seeded || { echo "the example trip did not load, so nothing below would mean anything"; shot no-database; exit 1; }
cold app-before $APP 5 700000
# One session for every flow: starting the driver is the slow part. Each flow opens the app again, so one failure does not spoil the rest.
FLOWS=$OUT/flows; mkdir -p "$FLOWS"; ORDER=""
flow() { local n=$1; shift; ORDER="$ORDER\n    - $n"; printf 'appId: %s\n---\n- launchApp\n- extendedWaitUntil:\n    visible: "היום"\n    timeout: 150000\n%b\n- takeScreenshot: pic-%s\n' "$APP" "$*" "$n" > "$FLOWS/$n.yaml"; }
link() { flow "$1" "- openLink: thebigtrip://$2\n- tapOn:\n    text: \"Open|פתיחה\"\n    optional: true\n- extendedWaitUntil:\n    visible: \"$3\"\n    timeout: 40000"; }
find_() { echo "- scrollUntilVisible:\n    element: \"$1\"\n    timeout: 150000\n    speed: 25\n    visibilityPercentage: 60"; }
flow today '- assertVisible: "כאן עכשיו"'
flow route '- tapOn: "מסלול"\n- assertVisible: "המסלול"\n'"$(find_ "עוד יום בבנגקוק")"'\n- tapOn: "עוד יום בבנגקוק"\n- extendedWaitUntil:\n    visible: "4 ימים"\n    timeout: 40000'
flow discover '- tapOn: "גילוי"\n- tapOn: "לחפש מדינה, מקום או אטרקציה"\n- inputText: "Tokyo"\n- extendedWaitUntil:\n    visible: "טוקיו"\n    timeout: 60000'
flow map '- tapOn: "מפה"\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-map-streets\n- tapOn: "להראות אוכל"\n- tapOn: "כל הסוגים"\n- tapOn: "רומנטי"\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-map-romantic\n- tapOn: "הכול"\n- tapOn: "ללוויין"\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-map-satellite\n- tapOn: "למפה מצוירת"\n- tapOn: "להתקרב"\n- swipe:\n    start: 70%, 50%\n    end: 40%, 60%\n- takeScreenshot: pic-map-moved\n- tapOn: "למפת רחובות"\n- waitForAnimationToEnd:\n    timeout: 15000'
flow city '- openLink: thebigtrip://map?at=bangkok\n- tapOn:\n    text: "Open|פתיחה"\n    optional: true\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-city-streets\n- tapOn:\n    text: ".*נקודות ליד.*"\n    index: 0\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-city-closer\n- doubleTapOn:\n    point: 50%, 50%\n- waitForAnimationToEnd:\n    timeout: 15000\n- takeScreenshot: pic-city-street'
flow play '- tapOn: "אמת או חובה"\n- tapOn: "חובה"\n- takeScreenshot: pic-dare\n- tapOn: "חזרה"\n- assertVisible: "כאן עכשיו"'
flow yaruli '- tapOn: "יערולי"\n- tapOn: "איפה אוכלים?"\n- assertVisible: ".*בנגקוק.*"'
flow reminder '- tapOn: "תזכורות.*"\n- tapOn: "להתקשר הביתה"\n'"$(find_ לשמור)"'\n- tapOn: "לשמור"\n- tapOn:\n    text: "Allow|אפשר|אישור"\n    optional: true\n- assertVisible: "מה קרוב"'
flow document '- tapOn: "אני"\n'"$(find_ מסמכים)"'\n- tapOn: "מסמכים"\n- tapOn: "תמונה: דרכון"\n- extendedWaitUntil:\n    visible: "Photos"\n    timeout: 90000\n- waitForAnimationToEnd:\n    timeout: 9000\n- takeScreenshot: pic-picker\n- tapOn:\n    point: 20%, 40%\n- extendedWaitUntil:\n    visible: "חובה לפני שיוצאים"\n    timeout: 90000\n- waitForAnimationToEnd:\n    timeout: 9000'
flow backup '- tapOn: "אני"\n'"$(find_ גיבוי)"'\n- tapOn: "גיבוי"\n- tapOn: "לשמור בלי מסמכים"\n- waitForAnimationToEnd:\n    timeout: 8000'
link place /place/pu-luong "פו לואנג"
link way /way/bangkok~chiang-mai ".*דלת.*"
link calendar /calendar "יום אחרי יום"
link share /share "הטלפון השני"
printf 'flows: ["*"]\nexecutionOrder:\n  continueOnFailure: true\n  flowsOrder:%b\n' "$ORDER" > "$FLOWS/config.yaml"
( while [ ! -f "$OUT/done" ]; do sleep 25; a=$(size w); sleep 20; b=$(size w); [ "$a" -lt 400000 ] && [ "$b" -lt 400000 ] && [ "$(cat "$OUT/told" 2>/dev/null | wc -l)" -lt 4 ] && { echo x >> "$OUT/told"; why "during the flows"; }; done ) &
touch "$OUT/before"; export MAESTRO_DRIVER_STARTUP_TIMEOUT=400000
( cd "$OUT" && for try in 1 2; do maestro test flows > "maestro-$try.log" 2>&1; echo "maestro end $try $(date +%T)"; grep -aE "Passed|Failed|Flows" "maestro-$try.log" && break; tail -25 "maestro-$try.log"; done )
find "$OUT" "$HOME/.maestro/tests" -name "*.png" -newer "$OUT/before" ! -path "$OUT/pic-*" | while read -r f; do n=$(basename "$f" .png); case "$n" in pic-*) ;; *) n="failed-$(echo "$n" | tr -cd 'a-z')";; esac; cp "$f" "$OUT/$n.png" 2>/dev/null; done
touch "$OUT/done"; pkill -f maestro; sleep 5
cold settings-after com.apple.Preferences 2 180000
cold app-after $APP 4 700000; shot after
xcrun simctl ui booted appearance dark; sleep 6; shot dark; xcrun simctl openurl booted 'thebigtrip://map?at=bangkok'; sleep 15; shot dark-map; xcrun simctl ui booted appearance light
ls "$(xcrun simctl get_app_container booted $APP)/PlugIns"
echo "saved in the phone:"; sqlite3 "$DB" "select value from storage where key='state'" | node -e 'let t="";process.stdin.on("data",d=>t+=d).on("end",()=>{const s=JSON.parse(t);console.log(JSON.stringify({days:s.route.stops.map(x=>x.days),reminders:s.people[0].reminders,documents:s.people[0].documents.map(d=>[d.type,d.size])}))})'
find "$DIR/Documents/documents" -type f -exec ls -l {} \; 2>/dev/null | awk '{print "document file",$5}'
xcrun simctl spawn booted log show --last 15m --style compact --predicate 'processImagePath CONTAINS "app.app" AND messageType == fault' 2>/dev/null | tail -8 | cut -c1-240
ls ~/Library/Logs/DiagnosticReports 2>/dev/null | grep -i "^app" | head
pictures() { for f in "$@"; do [ -f "$f" ] || continue; n=$(basename "$f" .png); sips -Z 1100 -s format jpeg -s formatOptions 45 "$f" --out "$OUT/$n.jpg" >/dev/null 2>&1; base64 -i "$OUT/$n.jpg" | tr -d '\n' | fold -w 6000 | awk -v n="$n" '{print "IMG|" n "|" NR "|" $0}'; echo; done; }
pictures "$OUT"/*.png
# Last: does it really ring. The clock moves to four minutes before nine on the day of the reminder, and then time runs by itself.
# The app is opened once to renew the plan and closed. A banner stays about five seconds, so there is a picture every two.
find "$(cd "$DIR/../../../.." && pwd)" -path "*UserNotifications*" -name "*.plist" 2>/dev/null | head -5 | sed 's/.*UserNotifications/waiting file/'
xcrun simctl terminate booted $APP; REAL=$(date +%s); NEXT=$(date -v+7d +%m%d)
sudo systemsetup -setusingnetworktime off >/dev/null 2>&1; sudo date "${NEXT}0856$(date -v+7d +%y).00" >/dev/null
xcrun simctl launch booted $APP >/dev/null; sleep 60; xcrun simctl terminate booted $APP; sleep 5; size quiet
while [ "$(date +%H%M%S)" -lt 085957 ]; do sleep 1; done
for k in $(seq -w 1 14); do xcrun simctl io booted screenshot "$OUT/ring-$k.png" >/dev/null 2>&1; echo "ring $k $(date +%T) $(stat -f %z "$OUT/ring-$k.png")"; sleep 1; done
sudo date -r $((REAL + 260)) >/dev/null 2>&1; sudo sntp -sS time.apple.com >/dev/null 2>&1; date
pictures "$OUT/ring-04.png" "$OUT/ring-07.png" "$OUT/ring-12.png"
