#!/bin/bash
# Opens the app in a simulated iPhone, uses it, and prints pictures into the log. Example data only: the log is public.
set -u
APP=com.yl.thebigtrip; OUT=$PWD/simulator/out; mkdir -p "$OUT"
shot() { xcrun simctl io booted screenshot "$OUT/$1.png" >/dev/null 2>&1; echo "shot $1 $(date +%T)"; }
flow() { local n=$1; shift; printf 'appId: %s\n---\n%b\n' "$APP" "$*" > "$OUT/$n.yaml"; maestro test "$OUT/$n.yaml" > "$OUT/$n.log" 2>&1 && echo "PASS $n" || { echo "FAIL $n"; tail -25 "$OUT/$n.log"; }; shot "$n"; }
link() { xcrun simctl openurl booted "thebigtrip://$1"; sleep 4; }
xcrun simctl launch booted $APP; sleep 12; shot start
DIR=$(xcrun simctl get_app_container booted $APP data)
DB=$(find "$DIR" -name ExpoSQLiteStorage -type f | head -1); echo "db: ${DB:+found}"
xcrun simctl terminate booted $APP
TODAY=$(date +%F) TOMORROW=$(date -v+1d +%F) node -e '
const p={id:"p1",name:"דוגמה",documents:[],have:{},reminders:[],packed:{},extraPacking:[],saved:[],taste:{},address:"f",passports:["il"]};
const s={v:1,started:true,current:"p1",people:[p],route:{stops:[["bangkok",3],["chiang-mai",4],["pai",3],["hanoi",3]].map(([id,days])=>({id,days})),start:process.env.TODAY,way:{}},favorites:[],expenses:[],budget:null,level:1,farRegions:false};
process.stdout.write(`INSERT INTO storage(key,value) VALUES("state",${"\x27"+JSON.stringify(s)+"\x27"}) ON CONFLICT(key) DO UPDATE SET value=excluded.value;`.replace("\"state\"","\x27state\x27"))' > "$OUT/seed.sql"
sqlite3 "$DB" < "$OUT/seed.sql" && echo seeded
xcrun simctl launch booted $APP; sleep 8; shot today
flow route '- tapOn: "מסלול"\n- assertVisible: "המסלול"\n- tapOn: "עוד יום בבנגקוק"\n- assertVisible: "4 ימים"'
flow discover '- tapOn: "גילוי"\n- tapOn: "לחפש מדינה, מקום או אטרקציה"\n- inputText: "Tokyo"\n- hideKeyboard:\n    optional: true'
flow map '- tapOn: "מפה"\n- waitForAnimationToEnd\n- tapOn: "להתקרב"\n- swipe:\n    start: 70%, 50%\n    end: 40%, 60%'
flow satellite '- tapOn: "לוויין"\n- waitForAnimationToEnd:\n    timeout: 9000'
flow me '- tapOn: "אני"\n- scrollUntilVisible:\n    element: "מסמכים"'
flow play '- tapOn: "אמת או חובה"\n- tapOn: "חובה"'
flow back '- tapOn: "חזרה"\n- assertVisible: "כל מה ששייך לי"'
flow yaruli '- tapOn: "יערולי"\n- tapOn: "איפה אוכלים?"\n- assertVisible: ".*בנגקוק.*"'
flow reminder '- tapOn: "תזכורות.*"\n- tapOn: "להתקשר הביתה"\n- scrollUntilVisible:\n    element: "לשמור"\n- tapOn: "לשמור"\n- tapOn:\n    text: "Allow|אפשר|אישור"\n    optional: true\n- waitForAnimationToEnd'
xcrun simctl terminate booted $APP; xcrun simctl launch booted $APP; sleep 6
flow document '- tapOn: "אני"\n- scrollUntilVisible:\n    element: "מסמכים"\n- tapOn: "מסמכים"\n- tapOn: "תמונה: דרכון"\n- waitForAnimationToEnd:\n    timeout: 6000\n- tapOn:\n    point: 20%, 45%\n- waitForAnimationToEnd:\n    timeout: 5000'
xcrun simctl terminate booted $APP; xcrun simctl launch booted $APP; sleep 6
flow backup '- tapOn: "אני"\n- scrollUntilVisible:\n    element: "גיבוי"\n- tapOn: "גיבוי"\n- tapOn: "לשמור בלי מסמכים"\n- waitForAnimationToEnd:\n    timeout: 6000'
xcrun simctl terminate booted $APP; xcrun simctl launch booted $APP; sleep 6
xcrun simctl ui booted appearance dark; sleep 2; shot dark
link "/place/chiang-mai"; shot place; link "/way/bangkok~chiang-mai"; shot way; link "/next"; shot next; link "/calendar"; shot calendar; link "/share"; shot share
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
