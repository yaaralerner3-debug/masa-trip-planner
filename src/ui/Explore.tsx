import { useEffect, useMemo, useState } from 'react';
import type { Choice, Destination, Interest, Kind, Plan, Region } from '../types';
import type { Store } from '../store';
import { COUNTRIES, DEST, KIND_HE, REGION_HE, childrenOf, personDayCost, COMFORT_HE, INTEREST_HE, INTEREST_EMOJI, LEVEL_HE, DEFAULT_REGIONS, flagEmoji, IL_PASSPORT_BLOCKED } from '../data';
import { coverImage } from '../services/media';
import { COVER_PHOTOS } from '../data/covers';
import { gygUrl, mizrahnikLinks } from '../services/sources';
import { deckScorer, rankDeck, seasonFitInWindow } from '../engine/discover';
import { interestWeight } from '../engine/persona';
import { flowCheck, type FlowCheck, type Tip } from '../engine/flow';
import { MODE_HE } from '../engine/transport';
import { hours, money, monthsList } from '../engine/geo';
import { Discover } from './Discover';
import { Duo } from './DuoIcons';
import { Burst, Daisy, Sprig, Tulip, Wobbly } from './Bloom';
import { Hills } from './Art';

const SEASON_HE = { best: 'בעונה', ok: 'עונה סבירה', bad: 'לא בעונה' } as const;

function Photo({ d, className = '' }: { d: Destination; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let on = true; coverImage(d).then((m) => on && setUrl(m?.thumb ?? null)); return () => { on = false; }; }, [d]);
  return url ? <img className={`ph ${className}`} src={url} alt="" loading="lazy" /> : <div className={`ph ph-empty ${className}`}><Hills seed={d.lat + d.lng} trail={false} /></div>;
}

export function Explore({ store, plan, country, setCountry, onOpen, goRoute }: {
  store: Store; plan: Plan | null; country: string | null; setCountry: (c: string | null) => void; onOpen: (id: string) => void; goRoute: () => void;
}) {
  if (country && DEST[country]) return <CountryPage key={country} store={store} plan={plan} c={DEST[country]} back={() => setCountry(null)} onOpen={onOpen} goRoute={goRoute} />;
  return <Countries store={store} pick={setCountry} />;
}

const ACCESS_HE = { 1: 'קשה להגיע', 2: 'דורש מאמץ', 3: 'בינונית', 4: 'קלה', 5: 'קלה מאוד' } as const;
/** English search words for GetYourGuide (its search does not understand Hebrew activity names). */
const TAG_EN: Record<Interest, string> = {
  nature: 'nature tour', trekking: 'trekking', beach: 'beach', party: 'nightlife', culture: 'culture tour', food: 'food tour',
  adventure: 'adventure', diving: 'diving snorkeling', wildlife: 'wildlife', relax: 'spa', spiritual: 'temple tour', city: 'city tour',
  history: 'history tour', surf: 'surf lesson', cooking: 'cooking class', courses: 'class', motorbike: 'motorbike tour', unique: 'experience',
};

// ---------------------------------------------------------------- step 1: countries

function Countries({ store, pick }: { store: Store; pick: (id: string) => void }) {
  const { s } = store;
  const [region, setRegion] = useState<Region | 'all'>('all');
  const active = s.profile.regions ?? DEFAULT_REGIONS;
  // "My countries": a country you said yes/must to, or one where you marked a place.
  const mineIds = useMemo(() => {
    const ids = new Set<string>();
    for (const [id, ch] of Object.entries(s.choices)) {
      const d = DEST[id]; if (!d || (ch !== 'like' && ch !== 'must')) continue;
      ids.add(d.kind === 'country' ? d.id : d.country);
    }
    return ids;
  }, [s.choices]);
  const [view, setView] = useState<'mine' | 'all'>(() => (mineIds.size ? 'mine' : 'all'));
  const showMine = view === 'mine';
  const list = useMemo(() => {
    const l = rankDeck(s, COUNTRIES).filter((c) => (showMine ? mineIds.has(c.id) : region === 'all' ? active.includes(c.region) : c.region === region));
    return [...l.filter((c) => !IL_PASSPORT_BLOCKED.has(c.id)), ...l.filter((c) => IL_PASSPORT_BLOCKED.has(c.id))];
  }, [s, region, active, showMine, mineIds]);
  return (
    <section className="countries">
      <div className="seg c-view" role="tablist" aria-label="אילו מדינות">
        <button role="tab" aria-selected={showMine} className={showMine ? 'on' : ''} onClick={() => setView('mine')}>המדינות שלי{mineIds.size ? ` (${mineIds.size})` : ''}</button>
        <button role="tab" aria-selected={!showMine} className={!showMine ? 'on' : ''} onClick={() => setView('all')}>כל המדינות</button>
      </div>
      {showMine && !mineIds.size && (
        <div className="c-empty">
          <p><b>עוד לא בחרתם מדינות.</b><br />ב"כל המדינות" לוחצים על מדינה ומסמנים "כן" או "חובה", או מסמנים בה מקומות. היא תופיע כאן.</p>
          <button type="button" className="pq-main" onClick={() => setView('all')}>לכל המדינות</button>
        </div>
      )}
      {!showMine && <div className="pills" role="radiogroup" aria-label="אזור">
        {([['all', 'הכל'], ...Object.entries(REGION_HE).filter(([k]) => active.includes(k as Region) && COUNTRIES.some((c) => c.region === k))] as [Region | 'all', string][]).map(([k, t]) => (
          <button key={k} role="radio" aria-checked={region === k} className={region === k ? 'on' : ''} onClick={() => setRegion(k)}>{t}</button>
        ))}
      </div>}
      <ul className="c-grid">
        {list.map((c, i) => {
          const kids = childrenOf(c.id);
          const marked = kids.filter((d) => s.choices[d.id] === 'like' || s.choices[d.id] === 'must').length;
          const season = seasonFitInWindow(c, s);
          return (
            <li key={c.id} style={{ ['--tilt' as string]: `${[-1.2, 0.8, -0.5, 1.1][i % 4]}deg` }}>
              <button className="c-card" onClick={() => pick(c.id)} aria-label={`${c.he}: ${kids.length} מקומות`}>
                <Photo d={c} />
                {IL_PASSPORT_BLOCKED.has(c.id) && <span className="c-badge c-warn">⛔ בעייתי בדרכון ישראלי</span>}
                {marked > 0 && <span className="c-badge"><Daisy size={20} /> {marked} סימנת</span>}
                <span className="c-body">
                  <span className="c-title">{flagEmoji(c.id) && <span className="c-flag" aria-hidden>{flagEmoji(c.id)}</span>}<Wobbly text={c.he} className="c-name" /></span>
                  <small className="c-en">{c.en}</small>
                  <span className="c-facts">
                    <span className={`dot se-${season}`}>{SEASON_HE[season]}</span>
                    <span>{money(personDayCost(c, s.profile))} ליום</span>
                    <span>{kids.length} מקומות</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- step 2: inside a country

function CountryPage({ store, plan, c, back, onOpen, goRoute }: { store: Store; plan: Plan | null; c: Destination; back: () => void; onOpen: (id: string) => void; goRoute: () => void }) {
  const { s, choose, clearChoice } = store;
  const [mode, setMode] = useState<'list' | 'swipe'>('list');
  const [fire, setFire] = useState(0);
  const places = useMemo(() => rankDeck(s, childrenOf(c.id)), [s.profile, s.persona, c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Fit 1–5 inside this country, from the same score that orders the list.
  const fit = useMemo(() => {
    const sc = deckScorer(s); const v = places.map(sc); const lo = Math.min(...v), hi = Math.max(...v);
    return new Map(places.map((d, i) => [d.id, hi === lo ? 5 : Math.round(1 + ((v[i] - lo) / (hi - lo)) * 4)]));
  }, [places]); // eslint-disable-line react-hooks/exhaustive-deps
  const kinds = useMemo(() => [...new Set(places.map((d) => d.kind))], [places]);
  const [kind, setKind] = useState<Kind | 'all'>('all');
  const shown = kind === 'all' ? places : places.filter((d) => d.kind === kind);
  const top3 = new Set(places.filter((d) => !s.choices[d.id]).slice(0, 3).map((d) => d.id));
  const classics = new Set(c.core ?? []);
  const flow = useMemo(() => flowCheck(s, c.id), [s.choices, s.profile, s.activities, c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const season = seasonFitInWindow(c, s);
  const mark = (id: string, ch: Choice) => {
    if (s.choices[id] === ch) clearChoice(id);
    else { choose(id, ch); if (ch === 'like' || ch === 'must') setFire((f) => f + 1); }
  };

  return (
    <section className="country-page">
      <button className="back" onClick={back}>→ כל המדינות</button>
      <header className="cp-hero">
        <Photo d={c} className="cp-ph" />
        {COVER_PHOTOS[c.id] && <a className="cp-credit" href={COVER_PHOTOS[c.id].page} target="_blank" rel="noreferrer">📷 {COVER_PHOTOS[c.id].author} · {COVER_PHOTOS[c.id].license} · Wikimedia Commons</a>}
        <div className="cp-title">
          <Wobbly as="h2" text={c.he} />
          <p>{c.en}{c.languages ? ` · ${c.languages}` : ''}</p>
        </div>
        <Tulip size={58} className="cp-f1" />
        <Daisy size={44} className="cp-f2" petal="var(--fl-c)" />
      </header>
      <p className="cp-blurb">{c.blurb}</p>
      <dl className="cp-facts">
        <div><dt>עונה מומלצת</dt><dd>{monthsList(c.best)}<small className={`se-${season}`}> · בתאריכים שלך: {SEASON_HE[season]}</small></dd></div>
        <div><dt>עלות ליום</dt><dd>{money(personDayCost(c, s.profile))}<small> ({COMFORT_HE[s.profile.comfort]})</small></dd></div>
        <div><dt>זמן טיפוסי</dt><dd>{c.stay.ideal} ימים<small> ({c.stay.min}–{c.stay.max})</small></dd></div>
        {c.visaIL && <details className="wide visa"><summary>כניסה לישראלים (ויזה)</summary><p>{c.visaIL}</p></details>}
        {mizrahnikLinks(c.id).length > 0 && (
          <details className="wide mz"><summary>מה אומרים הישראלים — מזרחניק</summary>
            <p className="mz-links">{mizrahnikLinks(c.id).map((l) => <a key={l.url} href={l.url} target="_blank" rel="noreferrer">{l.name} ↗</a>)}</p>
            <small className="fine">קישורים לאתר <a href="https://mizrahnik.co.il/" target="_blank" rel="noreferrer">מזרחניק</a>. התוכן שלהם מוגן בזכויות יוצרים, ולכן מוצג שם ולא מועתק לכאן.</small>
          </details>
        )}
      </dl>

      <div className="seg" role="tablist" aria-label="תצוגה">
        <button role="tab" aria-selected={mode === 'list'} className={mode === 'list' ? 'on' : ''} onClick={() => setMode('list')}>רשימת מקומות</button>
        <button role="tab" aria-selected={mode === 'swipe'} className={mode === 'swipe' ? 'on' : ''} onClick={() => setMode('swipe')}>החלקה</button>
      </div>

      {mode === 'list' ? (
        <>
        {kinds.length > 1 && (
          <div className="pills" role="radiogroup" aria-label="סוג מקום">
            {(['all', ...kinds] as (Kind | 'all')[]).map((k) => (
              <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                {k === 'all' ? `הכל (${places.length})` : `${KIND_HE[k]} (${places.filter((d) => d.kind === k).length})`}
              </button>
            ))}
          </div>
        )}
        <p className="fine rank-note">מסודר לפי מה שמתאים לך: תחומי העניין{s.persona ? ', השאלון האישי' : ''}, העונה בתאריכים שלך והתקציב.</p>
        <ol className="places ranked">
          {shown.map((d) => {
            const ch = s.choices[d.id];
            const se = seasonFitInWindow(d, s);
            const f = fit.get(d.id) ?? 3;
            const why = d.interests.filter((i) => interestWeight(s, i) > 0).sort((a, b) => interestWeight(s, b) - interestWeight(s, a));
            const acts = [...d.activities].sort((a, b) => Number(!!b.core) - Number(!!a.core));
            return (
              <li key={d.id} className={`place ${ch ? 'p-' + ch : ''}`}>
                <button className="p-main" onClick={() => onOpen(d.id)}>
                  <Photo d={d} />
                  <span className="p-txt">
                    <span className="p-tags">
                      <span className="p-rank">#{places.indexOf(d) + 1}</span>
                      <span className="p-kind"><Duo name={d.kind} size={16} />{KIND_HE[d.kind]}</span>
                      {classics.has(d.id) && <span className="tag classic">קלאסיקה</span>}
                      {top3.has(d.id) && <span className="tag rec">מומלץ לך</span>}
                    </span>
                    <b>{d.he}</b>
                    <span className="p-fit" aria-label={`התאמה לך: ${f} מתוך 5`}><span aria-hidden="true">{'●'.repeat(f)}<i>{'●'.repeat(5 - f)}</i></span> התאמה לך</span>
                    <span className="p-theme">{d.vibe.slice(0, 3).join(' · ')}</span>
                    {why.length > 0 && <span className="p-why">למה לך: {why.slice(0, 3).map((i) => `${INTEREST_EMOJI[i]} ${INTEREST_HE[i]}`).join(', ')}</span>}
                    <small>{d.stay.ideal} ימים · {money(personDayCost(d, s.profile))} ליום · <span className={`se-${se}`}>{SEASON_HE[se]}</span></small>
                  </span>
                </button>
                <div className="p-acts">
                  <button className={`heart${ch === 'like' || ch === 'must' ? ' on' : ''}`} onClick={() => mark(d.id, ch === 'must' ? 'must' : 'like')} aria-pressed={ch === 'like' || ch === 'must'} aria-label={`רוצה ל${d.he}`}>
                    {ch === 'must' ? '★' : '♥'}
                  </button>
                  <button className={`mby${ch === 'maybe' ? ' on' : ''}`} onClick={() => mark(d.id, 'maybe')} aria-pressed={ch === 'maybe'} aria-label={`אולי ${d.he}`}>אולי</button>
                </div>
                <div className="p-more">
                  <p className={`p-access a-${d.access.score}`}>
                    <b>🚌 תחבורה: {ACCESS_HE[d.access.score]}</b> <span className="p-dots5" aria-hidden="true">{'●'.repeat(d.access.score)}<i>{'●'.repeat(5 - d.access.score)}</i></span>
                    <small>{d.access.note}{d.islandAccess ? ` · סירה/מעבורת כ־${d.islandAccess.hours} שעות` : ''}</small>
                  </p>
                  <details className="p-attr">
                    <summary>אטרקציות ({acts.length})</summary>
                    <ul>
                      {acts.map((a) => (
                        <li key={a.id}>
                          <span><b>{a.he}</b><small>{a.days < 1 ? 'חצי יום' : a.days === 1 ? 'יום' : `${a.days} ימים`}{a.cost ? ` · ~$${a.cost}` : ''}{a.level ? ` · ${LEVEL_HE[a.level]}` : ''}</small></span>
                          <a href={gygUrl(`${d.en} ${a.tags[0] ? TAG_EN[a.tags[0]] : ''}`.trim(), 'masa-country')} target="_blank" rel="noreferrer sponsored" aria-label={`${a.he} ב־GetYourGuide`}>GYG ↗</a>
                        </li>
                      ))}
                    </ul>
                    <a className="p-gyg" href={gygUrl(d.en, 'masa-country')} target="_blank" rel="noreferrer sponsored">כל הסיורים והאטרקציות ב{d.he} ב־GetYourGuide ↗</a>
                    <small className="fine">קישור שותף: אם מזמינים דרכו, האפליקציה מקבלת עמלה קטנה. המחירים והביקורות נמצאים באתר שלהם.</small>
                  </details>
                </div>
              </li>
            );
          })}
        </ol>
        </>
      ) : (
        <Discover store={store} plan={plan} onOpen={onOpen} country={c.id} />
      )}
      <Burst fire={fire} />

      <FlowPanel f={flow} store={store} onOpen={onOpen} goRoute={goRoute} country={c} />
    </section>
  );
}

// ---------------------------------------------------------------- step 3: does it flow?

function FlowPanel({ f, store, onOpen, goRoute, country }: { f: FlowCheck | null; store: Store; onOpen: (id: string) => void; goRoute: () => void; country: Destination }) {
  const { choose } = store;
  if (!f) {
    return (
      <section className="flowcheck empty" id="flowcheck">
        <Sprig size={48} />
        <h3>המסלול שלך ב{country.he}</h3>
        <p>סמני ♥ על מקומות שבא לך, ואראה לך מיד את הסדר המומלץ, כמה ימים בכל מקום, איך עוברים ביניהם וכמה זה עולה.</p>
      </section>
    );
  }
  return (
    <section className={`flowcheck v-${f.verdict}`} id="flowcheck" aria-label={`המסלול המומלץ ב${country.he}`}>
      <header>
        <h3>המסלול המומלץ ב{country.he}</h3>
        <span className="verdict">{f.verdictText}</span>
      </header>
      <ul className="fc-stats">
        <li><b>{f.stops.length}</b><small>יעדים</small></li>
        <li><b>{f.days}</b><small>ימים</small></li>
        <li><b>{hours(f.transitHours)}</b><small>בדרכים</small></li>
        <li><b>{money(f.transitCost + f.stayCost)}</b><small>בערך, לאדם</small></li>
      </ul>
      <ul className="fc-why">{f.why.map((w) => <li key={w}>{w}</li>)}</ul>

      <ol className="fc-path">
        {f.stops.map((st, i) => {
          const leg = f.legs[i];
          const d = DEST[st.id];
          return (
            <li key={st.id}>
              <div className="fc-stop">
                <span className="fc-dot"><Daisy size={30} petal={i % 2 ? 'var(--fl-c)' : 'var(--fl-a)'} /></span>
                <button className="fc-name" onClick={() => onOpen(st.id)}><b>{d.he}</b><small>{KIND_HE[d.kind]}</small></button>
                <span className="fc-days">{st.days} ימים</span>
                <details className="fc-more">
                  <summary>למה {st.days} ימים?</summary>
                  <p>{st.why}</p>
                  <p className="muted">שהייה: בערך {money(st.cost)} · {SEASON_HE[st.season]}</p>
                </details>
              </div>
              {leg && (
                <div className={`fc-leg m-${leg.opt.mode}`}>
                  <Duo name={leg.opt.mode} size={22} />
                  <span><b>{MODE_HE[leg.opt.mode]}</b> · {hours(leg.opt.hours)} · {money(leg.opt.price)}</span>
                  {leg.opt.operators[0] && <small>{leg.opt.operators.slice(0, 2).join(', ')}</small>}
                  {leg.alts.length > 0 && <small className="alts">או: {leg.alts.slice(0, 2).map((a) => `${MODE_HE[a.mode]} ${hours(a.hours)} ${money(a.price)}`).join(' · ')}</small>}
                  <a href={leg.opt.bookUrl} target="_blank" rel="noreferrer">מחירים והזמנה ↗</a>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {f.tips.length > 0 && (
        <div className="fc-tips">
          <h4>המלצות לשיפור</h4>
          <ul>
            {f.tips.map((t: Tip, i) => (
              <li key={i} className={`tip t-${t.kind}`}>
                <span className="t-ic">{{ cheaper: '💸', faster: '⚡', drop: '✂️', add: '🌼', maybe: '🤔', days: '📅', season: '🌧️' }[t.kind]}</span>
                <span className="t-txt"><b>{t.text}</b>{t.delta && <small>{t.delta}</small>}</span>
                {t.id && t.act && (
                  <button onClick={() => choose(t.id!, t.act!)}>{t.act === 'like' ? 'להוסיף' : 'להעביר ל"אולי"'}</button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="fc-note">זמנים ומחירים הם הערכה לפי מרחק וממוצעים באזור. המחיר העדכני מופיע בקישור של כל מעבר.</p>
      <button className="bloom-btn small" onClick={goRoute}>לתכנון כל הטיול, עם כל המדינות ←</button>
    </section>
  );
}
