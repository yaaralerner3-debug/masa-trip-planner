import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/icon';
import { Bullets, Button, Card, Progress, T } from '@/components/ui';
import { space, useColors } from '@/theme';

/** Every part of the app, one page each, in the order of the bar at the bottom. */
const PAGES: { icon: Parameters<typeof Icon>[0]['name']; title: string; where: string; items: string[] }[] = [
  { icon: 'route', title: 'ברוכים הבאים', where: 'סיור קצר על כל מה שיש כאן', items: ['בונים את השלד של הטיול, ובדרך מוצאים מה לעשות בכל מקום.', 'רוב הדברים עובדים בלי אינטרנט.', 'אפשר לדלג, ולחזור לסיור מהמסך "אני".'] },
  { icon: 'day', title: 'היום', where: 'הלשונית "היום"', items: ['מה קורה עכשיו ומה התחנה הבאה.', 'לפני היציאה: תאריך, ומה דחוף לסדר.'] },
  { icon: 'route', title: 'מסלול', where: 'הלשונית "מסלול"', items: ['התחנות, כמה ימים בכל אחת ואיך עוברים ביניהן.', '"לבנות לי מסלול" מציע חלופות לפי הזמן והעונות.', '"לוח הטיול" מראה יום אחרי יום, כולל חגים.'] },
  { icon: 'discover', title: 'גילוי', where: 'הלשונית "גילוי"', items: ['חיפוש מדינות, מקומות ואטרקציות.', '"כן או לא?": מחליקים בין מקומות ובוחרים.', 'לווייטנאם יש "המדריך": מה מומלץ, למה, ומה עושים בכל יום.'] },
  { icon: 'heart', title: 'דף של מקום', where: 'לוחצים על כל מקום', items: ['למי זה מתאים, טיפים, ועונות מומלצות בגרף.', 'אטרקציות, אוכל, לינה, איך מגיעים וסרטונים.', 'סימן שאלה: לפי השאלון לא בדיוק בשבילך, אבל רבים אומרים שחובה.'] },
  { icon: 'map', title: 'מפה', where: 'הלשונית "מפה"', items: ['"הכול" מראה את כולם יחד. שאר השכבות משאירות רק סוג אחד: המסלול, אהובים, רומנטי או שמורים.', 'שלוש מפות: רחובות, לוויין ומצוירת. הכפתור ליד הכותרת מחליף ביניהן. רק המצוירת עובדת בלי אינטרנט.'] },
  { icon: 'check', title: 'הזמנות', where: '"אני" ← "הזמנות"', items: ['מה כבר סגור ומה חסר, לכל תחנה.', 'כפתורי חיפוש לטיסות וללינה. ההזמנה עצמה נעשית באתר שלהם.'] },
  { icon: 'lock', title: 'ניירת', where: 'במסך "אני"', items: ['"ויזות וכניסה": מה צריך בכל מדינה ומתי.', '"מסמכים": דרכון, ביטוח וכרטיסים, נשמרים רק בטלפון.', '"תזכורות": ימי הולדת, פרחים וכל דבר אחר.'] },
  { icon: 'day', title: 'בדרך', where: 'במסך "אני"', items: ['מה יש סביבי, ומזג אוויר.', 'משפטים בשפה המקומית עם השמעה, ואפליקציות נסיעה.', 'חירום: משטרה ואמבולנס לפי מדינה.'] },
  { icon: 'cards', title: 'שלי', where: 'במסך "אני"', items: ['יומן עם תמונות, רשימת ציוד, כסף ותקציב.', '"אמת או חובה" לאוטובוס או לערב.', 'צבע, ובהיר או כהה, לפי הטעם שלך.'] },
  { icon: 'me', title: 'שני טלפונים', where: '"אני" ← "הטלפון השני"', items: ['המסלול, ההזמנות, ההוצאות והאהובים מסתנכרנים.', 'מסמכים, יומן ומה ששמרתם לבד נשארים בטלפון שלכם.'] },
  { icon: 'bell', title: 'יערולי', where: 'העיגול בראש המסך', items: ['שואלים אותה על הטיול, והיא עונה ממה ששמור בטלפון.', 'לשאלה מורכבת אפשר להתייעץ עם קלוד, בחשבון שלך.'] },
];

export function Tour() {
  const { first } = useLocalSearchParams<{ first?: string }>(), c = useColors(), inset = useSafeAreaInsets(), [i, setI] = useState(0), page = PAGES[i], last = i === PAGES.length - 1;
  const done = () => (first ? router.replace('/quiz') : router.back());
  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: inset.top + space.l, paddingBottom: inset.bottom + space.m }}>
      <View style={{ paddingHorizontal: space.l, gap: space.s }}><Progress part={(i + 1) / PAGES.length} label={`עמוד ${i + 1} מתוך ${PAGES.length}`} /><T kind="tiny" color="soft" center>{`${i + 1} מתוך ${PAGES.length}`}</T></View>
      <ScrollView key={i} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: space.l }}>
        <Card style={{ gap: space.m, alignItems: 'stretch' }}>
          <View style={{ alignSelf: 'center', width: 76, height: 76, borderRadius: 38, backgroundColor: c.deep, alignItems: 'center', justifyContent: 'center' }}><Icon name={page.icon} color={c.onDeep} size={36} /></View>
          <T kind="h2" center>{page.title}</T>
          <T kind="small" color="soft" center>{page.where}</T>
          <Bullets items={page.items} />
        </Card>
      </ScrollView>
      <View style={{ paddingHorizontal: space.l, gap: space.s }}>
        <Button title={last ? (first ? 'לשאלון ההיכרות' : 'סיימתי') : 'הבא'} onPress={last ? done : () => setI(i + 1)} />
        <View style={{ flexDirection: 'row', gap: space.s }}>
          {i ? <Button soft small title="הקודם" onPress={() => setI(i - 1)} style={{ flex: 1 }} /> : null}
          {last ? null : <Button soft small title="לדלג" onPress={done} style={{ flex: 1 }} />}
        </View>
      </View>
    </View>
  );
}
