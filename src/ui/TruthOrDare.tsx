import { useEffect, useMemo, useState } from 'react';
import type { Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST } from '../data';
import { tripStatus } from '../engine/trip';
import { pickCard } from '../engine/tod';
import { SIZE_HE, type Size } from '../data/truthDare';
import { localKey } from '../engine/reminders';

type Mode = null | 'truth' | 'dare';

/** Ask how it went when closing a mission; keeps what was written before. */
function prompt_(prev?: string): string | null {
  const t = window.prompt('איך היה? (אפשר להשאיר ריק)', '');
  if (t === null) return null;
  return [prev, t.trim()].filter(Boolean).join('\n');
}

export function TruthOrDare({ store, plan, onClose }: { store: Store; plan: Plan | null; onClose: () => void }) {
  const { s, addJournal, putReminder, removeReminder, removeJournal } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const here = st.current ? DEST[st.current.id] ?? null : null;
  const date = localKey(new Date()).slice(0, 10);
  const [mode, setMode] = useState<Mode>(null);
  const [n, setN] = useState(0);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState<false | 'done' | 'taken'>(false);
  const [size, setSize] = useState<Size | 'all'>('all');
  const [items, setItems] = useState<string[]>([]);
  const route = useMemo(() => [...new Set((plan?.stops ?? []).map((x) => DEST[x.id]?.country).filter(Boolean) as string[])], [plan]);
  const card = useMemo(() => (mode ? pickCard(mode, date, n, here, s.profile.party === 'solo', size, route) : null), [mode, date, n, here, s.profile.party, size, route]);
  const prompt = card?.text ?? '';
  const open = s.journal.filter((j) => j.type === 'dare' && j.done === false);
  const daily = s.reminders.find((r) => r.kind === 'tod');
  const recent = s.journal.filter((j) => j.type !== 'note').slice(0, 5);
  // answers also appear in the full trip journal (יומן מסע)

  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => { setText(''); setSaved(false); setItems([]); }, [mode, n, size]);

  const body = () => [items.map((x, i) => (x.trim() ? `${i + 1}. ${x.trim()}` : '')).filter(Boolean).join('\n'), text.trim()].filter(Boolean).join('\n');
  const save = (done?: boolean) => {
    addJournal({ id: newId(), at: Date.now(), date, type: mode!, prompt, text: body(), place: here?.id, done });
    setSaved(done === false ? 'taken' : 'done');
  };
  const big = card?.size === 'day' || card?.size === 'multi';
  const toggleDaily = () => {
    if (daily) removeReminder(daily.id);
    else putReminder({ id: newId(), kind: 'tod', title: 'אמת או חובה של היום', repeat: 'daily', date, time: '12:00', on: true, createdAt: Date.now(), doneUntil: localKey(new Date()) });
  };

  return (
    <div className="tod-back" onClick={onClose}>
      <div className="tod" role="dialog" aria-modal="true" aria-label="אמת או חובה" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tod-x" onClick={onClose} aria-label="סגירה">✕</button>
        <h2>🎲 אמת או חובה</h2>
        <p className="fine">{here ? `ב${here.he}` : 'בכל מקום'} · {new Date(date + 'T12:00:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })}</p>

        {!mode && (
          <div className="tod-pick">
            <button type="button" id="tod-truth" className="tod-card t-truth" onClick={() => setMode('truth')}><span>💭</span><b>אמת</b><small>שאלה לכתוב עליה ביומן</small></button>
            <button type="button" id="tod-dare" className="tod-card t-dare" onClick={() => setMode('dare')}><span>⚡</span><b>חובה</b><small>אתגר למקום: לרגע, ליום או לכמה ימים</small></button>
            <button type="button" className="tod-card t-skip" onClick={onClose}><span>💤</span><b>דילוג</b><small>לא היום</small></button>
          </div>
        )}

        {mode && (
          <div className={`tod-flip on t-${mode}`} key={mode + n}>
            <div className="tod-face">
              {mode === 'dare' && (
                <div className="chips tod-sizes" role="group" aria-label="גודל האתגר">
                  {(['all', 'quick', 'day', 'multi'] as const).map((k) => (
                    <button key={k} type="button" className={`chip ${size === k ? 'on' : ''}`} aria-pressed={size === k} onClick={() => { setSize(k); setN(0); }}>{k === 'all' ? '🎲 הכל' : SIZE_HE[k]}</button>
                  ))}
                </div>
              )}
              <small>{mode === 'truth' ? '📖 לרשום ביומן ולענות:' : `⚡ חובה${card?.size ? ` · ${SIZE_HE[card.size]}` : ''}`}</small>
              <p className="tod-prompt" id="tod-prompt">{prompt}</p>
              {card?.safety && <p className="tod-safety">🛟 {card.safety}</p>}
              {!saved ? (
                <>
                  {card?.list && (
                    <ol className="tod-list">
                      {Array.from({ length: card.list }, (_, i) => (
                        <li key={i}><input value={items[i] ?? ''} aria-label={`פריט ${i + 1}`} placeholder={`${i + 1}…`} onChange={(e) => setItems((a) => { const b = [...a]; b[i] = e.target.value; return b; })} /></li>
                      ))}
                    </ol>
                  )}
                  <textarea id="tod-text" rows={mode === 'truth' ? 6 : 3} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === 'truth' ? 'לכתוב כאן בחופשיות…' : 'איך היה? (לא חובה)'} />
                  <div className="remind-actions">
                    {mode === 'truth'
                      ? <button type="button" className="btn primary" disabled={!text.trim()} onClick={() => save()}>שמירה ביומן</button>
                      : <>
                          {big && <button type="button" id="tod-take" className="btn primary" onClick={() => save(false)}>קיבלתי את האתגר 💪</button>}
                          <button type="button" className={`btn ${big ? '' : 'primary'}`} onClick={() => save(true)}>עשיתי! ✓</button>
                        </>}
                    <button type="button" className="btn" onClick={() => setN((x) => x + 1)}>🔄 אחר</button>
                    <button type="button" className="btn ghost" onClick={() => setMode(null)}>חזרה</button>
                  </div>
                </>
              ) : (
                <div className="tod-saved">
                  <b>{saved === 'taken' ? 'האתגר שלך! 💪 הוא מחכה למטה ב"אתגרים פתוחים", ושם מסמנים כשסיימת.' : 'נשמר ביומן 🌼'}</b>
                  <div className="remind-actions"><button type="button" className="btn" onClick={() => setMode(null)}>עוד סיבוב</button><button type="button" className="btn primary" onClick={onClose}>סגירה</button></div>
                </div>
              )}
            </div>
          </div>
        )}

        <label className="tod-daily"><input type="checkbox" id="tod-daily" checked={!!daily} onChange={toggleDaily} /> תזכורת כל יום ב־12:00 בצהריים (לפי השעון המקומי)</label>
        <p className="fine">האתגרים מותאמים למקום ולמסלול, ולאתגרים הגדולים יש הערת בטיחות. אם משהו לא מרגיש נכון: מדלגים, בלי הסברים.</p>

        {open.length > 0 && (
          <div className="tod-open">
            <h3>🎯 אתגרים פתוחים ({open.length})</h3>
            <ul>
              {open.map((j) => (
                <li key={j.id}>
                  <b>{j.prompt}</b>
                  {j.text && <p>{j.text}</p>}
                  <small>התקבל ב־{new Date(j.date + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}{j.place && DEST[j.place] ? ` · ${DEST[j.place].he}` : ''}</small>
                  <div className="remind-actions">
                    <button type="button" className="btn primary" onClick={() => { const t = prompt_(j.text); if (t !== null) addJournal({ ...j, done: true, text: t, at: Date.now() }); }}>עשיתי! ✓</button>
                    <button type="button" className="linkish danger" onClick={() => { if (confirm('לוותר על האתגר?')) removeJournal(j.id); }}>ויתור</button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recent.length > 0 && (
          <details className="tod-journal">
            <summary>מה כתבת לאחרונה ({s.journal.filter((j) => j.type !== 'note').length})</summary>
            <ul>
              {recent.map((j) => (
                <li key={j.id}>
                  <small>{j.type === 'truth' ? '📖' : j.done === false ? '🎯' : '⚡'} {new Date(j.date + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}{j.place && DEST[j.place] ? ` · ${DEST[j.place].he}` : ''}</small>
                  <b>{j.prompt}</b>
                  {j.text && <p>{j.text}</p>}
                  <button type="button" className="linkish danger" onClick={() => { if (confirm('למחוק מהיומן?')) removeJournal(j.id); }}>מחיקה</button>
                </li>
              ))}
            </ul>
          </details>
        )}
        <p className="fine">היומן נשמר רק בטלפון הזה.</p>
      </div>
    </div>
  );
}
