import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import type Anthropic from '@anthropic-ai/sdk';
import type { Plan } from '../types';
import type { useAppState } from '../store';
import { AssistantError, getKey, runTurn, setKey, tripBrief, type ToolEvent } from '../services/assistant';
import { Duo } from './DuoIcons';
import { IconClose } from './Icons';

type Store = ReturnType<typeof useAppState>;
interface Bubble { role: 'user' | 'ai'; text: string; tools: ToolEvent[]; error?: boolean }

const SUGGEST = [
  'איזה יעדים מתאימים לנו בפברואר–מרץ?',
  'למה היעדים שאהבתי נפסלו מהמסלול?',
  'איך להוריד את המסלול בתקציב?',
  'תמליץ על 3 איים שקטים בדרום־מזרח אסיה',
  'מה ההבדל בין שלוש החלופות של המסלול?',
];

/** Tiny, safe markdown: **bold**, _italic_, `- ` bullets, line breaks. No HTML injection. */
function Md({ text }: { text: string }) {
  const inline = (s: string, k: string): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*|_[^_]+_)/g).filter(Boolean).map((p, i) =>
      p.startsWith('**') ? <b key={k + i}>{p.slice(2, -2)}</b> : p.startsWith('_') && p.endsWith('_') && p.length > 2 ? <i key={k + i}>{p.slice(1, -1)}</i> : <Fragment key={k + i}>{p}</Fragment>);
  const out: ReactNode[] = [];
  let list: ReactNode[] = [];
  const flush = () => { if (list.length) { out.push(<ul key={'u' + out.length}>{list}</ul>); list = []; } };
  text.split('\n').forEach((line, i) => {
    const m = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)/);
    if (m) { list.push(<li key={i}>{inline(m[1], 'l' + i)}</li>); return; }
    flush();
    const hd = line.match(/^#{1,4}\s+(.*)/);
    if (hd) out.push(<p key={i} className="md-h">{inline(hd[1], 'h' + i)}</p>);
    else if (line.trim()) out.push(<p key={i}>{inline(line, 'p' + i)}</p>);
  });
  flush();
  return <>{out}</>;
}

function KeySetup({ onSaved, hasKey, brief }: { onSaved: () => void; hasKey: boolean; brief: () => string }) {
  const [v, setV] = useState('');
  const [copied, setCopied] = useState(false);
  return (
    <div className="ai-setup">
      <div className="ai-setup-art"><Duo name="bot" size={56} /></div>
      <h3>מחברים את העוזר</h3>
      <div className="ai-free">
        <b>חינם, עם המנוי שכבר יש לך</b>
        <p>מעתיקים את כל הטיול שלך (מסלול, בחירות, תקציב והעדפות) ופותחים את Claude. מדביקים, מוסיפים שאלה — וזהו. בלי מפתח ובלי תשלום נוסף. ההבדל: שם Claude לא יכול לשנות את המסלול באפליקציה בעצמו.</p>
        <button type="button" className="primary" onClick={async () => { try { await navigator.clipboard.writeText(brief()); setCopied(true); } catch { setCopied(false); } window.open('https://claude.ai/new', '_blank', 'noopener'); }}>{copied ? 'הועתק ✓ — הדביקי ב־Claude' : 'העתקת הטיול ופתיחת Claude'}</button>
      </div>
      <h4>או: חיבור מלא בתוך האפליקציה (בתשלום לפי שימוש)</h4>
      <p>העוזר רץ על Claude ישירות מהדפדפן שלכם, עם מפתח API משלכם. המפתח נשמר <b>רק עד שסוגרים את האפליקציה</b> — לא בזיכרון הקבוע של הטלפון, לא בקובץ השיתוף ולא בגיבוי. הדרך המאובטחת יותר (שרת קטן שמחזיק את המפתח) מתוארת ב־INTEGRATIONS.md.</p>
      <ol className="fine">
        <li>נכנסים ל-<a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer">Claude Console</a> ויוצרים מפתח.</li>
        <li>מדביקים כאן. השימוש מחויב בחשבון שלכם לפי צריכה.</li>
      </ol>
      <form onSubmit={(e) => { e.preventDefault(); if (v.trim().length > 10) { setKey(v); onSaved(); } }} className="row">
        <input id="ai-key" type="password" autoComplete="off" placeholder="sk-ant-…" value={v} onChange={(e) => setV(e.target.value)} />
        <button className="primary" disabled={v.trim().length <= 10}>שמירה</button>
      </form>
      {hasKey && <button className="linkish" onClick={() => { setKey(''); onSaved(); }}>מחיקת המפתח השמור</button>}
    </div>
  );
}

export function Chat({ store, plans, onOpen }: { store: Store; plans: Plan[]; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [hasKey, setHasKey] = useState(() => !!getKey());
  const [setup, setSetup] = useState(false);
  const [msgs, setMsgs] = useState<Bubble[]>([]);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<null | 'thinking' | 'writing' | 'tool'>(null);
  const history = useRef<Anthropic.Beta.Messages.BetaMessageParam[]>([]);
  const abort = useRef<AbortController | null>(null);
  const live = useRef({ store, plans, onOpen });
  live.current = { store, plans, onOpen };
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: Event) => { setOpen(true); const q = (e as CustomEvent<string>).detail; if (q) setInput(q); };
    window.addEventListener('masa-chat', h); return () => window.removeEventListener('masa-chat', h);
  }, []);
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }); }, [msgs, status]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);

  const patchLast = (f: (b: Bubble) => Bubble) => setMsgs((m) => [...m.slice(0, -1), f(m[m.length - 1])]);

  async function send(text: string) {
    text = text.trim();
    if (!text || status) return;
    setInput('');
    setMsgs((m) => [...m, { role: 'user', text, tools: [] }, { role: 'ai', text: '', tools: [] }]);
    const snapshot = history.current.length;
    history.current.push({ role: 'user', content: text });
    const ctl = new AbortController(); abort.current = ctl;
    setStatus('thinking');
    try {
      await runTurn(history.current, {
        state: () => live.current.store.s,
        plans: () => live.current.plans,
        choose: (id, c) => live.current.store.choose(id, c),
        clear: (id) => live.current.store.clearChoice(id),
        open: (id) => { live.current.onOpen(id); if (window.innerWidth <= 760) setOpen(false); },
      }, {
        onText: (d) => patchLast((b) => ({ ...b, text: b.text + d })),
        onTool: (e) => patchLast((b) => ({ ...b, tools: [...b.tools, e] })),
        onStatus: setStatus,
      }, ctl.signal);
    } catch (e) {
      // Roll the API history back to before this turn so the next question starts from a valid state.
      history.current.length = snapshot;
      const msg = e instanceof AssistantError ? e.message : `משהו השתבש: ${(e as Error).message}`;
      patchLast((b) => ({ ...b, text: b.text ? `${b.text}\n\n${msg}` : msg, error: true }));
      if (/המפתח לא תקין/.test(msg)) setSetup(true);
    } finally {
      setStatus(null); abort.current = null;
    }
  }

  const statusHe = status === 'tool' ? 'בודק בנתונים…' : status === 'writing' ? 'כותב…' : 'חושב…';

  return (
    <>
      {!open && (
        <button className="ai-fab" onClick={() => setOpen(true)} aria-label="פתיחת עוזר AI">
          <Duo name="bot" size={30} />
          <span>שאלו את מסעי</span>
        </button>
      )}
      {open && (
        <section className="ai-panel" role="dialog" aria-label="עוזר AI">
          <header className="ai-head">
            <div className="ai-avatar"><Duo name="sparkle" size={22} /></div>
            <div>
              <b>מסעי</b>
              <small>עוזר תכנון · Claude</small>
            </div>
            <div className="ai-head-btns">
              {msgs.length > 0 && <button className="linkish" onClick={() => { abort.current?.abort(); history.current = []; setMsgs([]); }}>שיחה חדשה</button>}
              <button className="icon-btn" aria-label="הגדרות מפתח" onClick={() => setSetup((x) => !x)}>⚙︎</button>
              <button className="icon-btn" aria-label="סגירה" onClick={() => setOpen(false)}><IconClose /></button>
            </div>
          </header>

          {!hasKey || setup ? (
            <KeySetup hasKey={hasKey} brief={() => tripBrief(live.current.store.s, live.current.plans)} onSaved={() => { setHasKey(!!getKey()); setSetup(false); }} />
          ) : (
            <>
              <div className="ai-list" ref={listRef} aria-live="polite">
                {msgs.length === 0 && (
                  <div className="ai-empty">
                    <Duo name="compass" size={48} />
                    <p>היי{store.s.me?.name ? ` ${store.s.me.name}` : ''}! אני מכיר את היעדים, הבחירות שלכם והמסלול. אפשר לבקש ממני גם לסמן יעדים.</p>
                    <div className="ai-suggest">
                      {SUGGEST.map((q) => <button key={q} className="chip toggle" onClick={() => send(q)}>{q}</button>)}
                    </div>
                  </div>
                )}
                {msgs.map((m, i) => (
                  <div key={i} className={`bubble b-${m.role}${m.error ? ' b-err' : ''}`}>
                    {m.tools.length > 0 && (
                      <div className="ai-tools">{m.tools.map((t, j) => <span key={j} className={t.ok ? '' : 'bad'}>{t.ok ? '✓' : '!'} {t.label}</span>)}</div>
                    )}
                    {m.text ? <Md text={m.text} /> : i === msgs.length - 1 && status ? <span className="typing"><i /><i /><i /> {statusHe}</span> : null}
                  </div>
                ))}
              </div>
              <form className="ai-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
                <textarea
                  id="ai-input" rows={1} placeholder="שאלו כל דבר על הטיול…" value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
                />
                {status
                  ? <button type="button" className="ai-send stop" onClick={() => abort.current?.abort()} aria-label="עצירה">■</button>
                  : <button className="ai-send" disabled={!input.trim()} aria-label="שליחה">➤</button>}
              </form>
              <p className="ai-fine">העוזר לא ממציא ביקורות; מחירים ואשרות — לאמת במקור רשמי.</p>
            </>
          )}
        </section>
      )}
    </>
  );
}
