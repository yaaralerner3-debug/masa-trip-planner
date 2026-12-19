import { useEffect, useMemo, useState } from 'react';
import type { Plan } from '../types';
import type { Store } from '../store';
import { newId } from '../store';
import { DEST } from '../data';
import { tripStatus } from '../engine/trip';
import { pick } from '../engine/tod';
import { localKey } from '../engine/reminders';

type Mode = null | 'truth' | 'dare';

export function TruthOrDare({ store, plan, onClose }: { store: Store; plan: Plan | null; onClose: () => void }) {
  const { s, addJournal, putReminder, removeReminder, removeJournal } = store;
  const st = tripStatus(plan, s.profile.startDate);
  const here = st.current ? DEST[st.current.id] ?? null : null;
  const date = localKey(new Date()).slice(0, 10);
  const [mode, setMode] = useState<Mode>(null);
  const [n, setN] = useState(0);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const prompt = useMemo(() => (mode ? pick(mode, date, n, here, s.profile.party === 'solo') : ''), [mode, date, n, here, s.profile.party]);
  const daily = s.reminders.find((r) => r.kind === 'tod');
  const recent = s.journal.filter((j) => j.type !== 'note').slice(0, 5);

  useEffect(() => { const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => { setText(''); setSaved(false); }, [mode, n]);

  const save = (done?: boolean) => {
    addJournal({ id: newId(), at: Date.now(), date, type: mode!, prompt, text: text.trim(), place: here?.id, done });
    setSaved(true);
  };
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
            <button type="button" id="tod-truth" className="tod-card t-truth" onClick={() => setMode('truth')}><span>💭</span><b>אמת</b><small>שאלה אישית ליומן</small></button>
            <button type="button" id="tod-dare" className="tod-card t-dare" onClick={() => setMode('dare')}><span>⚡</span><b>חובה</b><small>אתגר קטן ובטוח, מותאם למקום</small></button>
            <button type="button" className="tod-card t-skip" onClick={onClose}><span>💤</span><b>דילוג</b><small>לא היום</small></button>
          </div>
        )}

        {mode && (
          <div className={`tod-flip on t-${mode}`} key={mode + n}>
            <div className="tod-face">
              <small>{mode === 'truth' ? '💭 אמת' : '⚡ חובה'}</small>
              <p className="tod-prompt" id="tod-prompt">{prompt}</p>
              {!saved ? (
                <>
                  <textarea id="tod-text" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === 'truth' ? 'לכתוב כאן…' : 'איך היה? (לא חובה)'} />
                  <div className="remind-actions">
                    {mode === 'truth'
                      ? <button type="button" className="btn primary" disabled={!text.trim()} onClick={() => save()}>שמירה ביומן</button>
                      : <button type="button" className="btn primary" onClick={() => save(true)}>עשיתי! ✓</button>}
                    <button type="button" className="btn" onClick={() => setN((x) => x + 1)}>🔄 אחר</button>
                    <button type="button" className="btn ghost" onClick={() => setMode(null)}>חזרה</button>
                  </div>
                </>
              ) : (
                <div className="tod-saved">
                  <b>נשמר ביומן 🌼</b>
                  <div className="remind-actions"><button type="button" className="btn" onClick={() => setMode(null)}>עוד סיבוב</button><button type="button" className="btn primary" onClick={onClose}>סגירה</button></div>
                </div>
              )}
            </div>
          </div>
        )}

        <label className="tod-daily"><input type="checkbox" id="tod-daily" checked={!!daily} onChange={toggleDaily} /> תזכורת כל יום ב־12:00 בצהריים (לפי השעון המקומי)</label>
        <p className="fine">האתגרים בטוחים ומתאימים לסוג המקום. אם משהו לא מרגיש נכון: מדלגים, בלי הסברים.</p>

        {recent.length > 0 && (
          <details className="tod-journal">
            <summary>מה כתבת לאחרונה ({s.journal.filter((j) => j.type !== 'note').length})</summary>
            <ul>
              {recent.map((j) => (
                <li key={j.id}>
                  <small>{j.type === 'truth' ? '💭' : '⚡'} {new Date(j.date + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })}{j.place && DEST[j.place] ? ` · ${DEST[j.place].he}` : ''}</small>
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
