import type Anthropic from '@anthropic-ai/sdk';
import type { AppState, Choice, Destination, Plan } from '../types';
import { ALL, DEST, KIND_HE, INTEREST_HE, REGION_HE } from '../data';
import { money } from '../engine/geo';
import { flowCheck } from '../engine/flow';
import { personaLine } from '../engine/persona';

/**
 * AI travel assistant ("מסעי") — Claude via the official SDK.
 * Two modes:
 *  1. Proxy (recommended): VITE_AI_PROXY points at a small server (see server/ai-proxy-worker.js) that holds
 *     the API key as a server-side secret. The browser never sees a key.
 *  2. Personal key: the user pastes a key that is kept ONLY for the current session (sessionStorage) — it is
 *     never written to localStorage, the repo, share bundles or backups, and is gone when the app is closed.
 */

type Beta = Anthropic.Beta.Messages.BetaMessageParam;
type BetaTool = Anthropic.Beta.Messages.BetaTool;

export const MODEL = 'claude-opus-5-5';
const KEY_STORE = 'trip-planner-ai-key';

export const PROXY_URL: string = (import.meta.env.VITE_AI_PROXY as string | undefined) ?? '';
// One-time cleanup: older versions kept the key in localStorage.
try { localStorage.removeItem(KEY_STORE); } catch { /* private mode */ }
export const getKey = () => { if (PROXY_URL) return 'proxy'; try { return sessionStorage.getItem(KEY_STORE) ?? ''; } catch { return ''; } };
export const setKey = (k: string) => { try { if (k) sessionStorage.setItem(KEY_STORE, k.trim()); else sessionStorage.removeItem(KEY_STORE); } catch { /* private mode */ } };

export interface ToolCtx {
  state: () => AppState;
  plans: () => Plan[];
  choose: (id: string, c: Choice) => void;
  clear: (id: string) => void;
  open: (id: string) => void;
}

export interface ToolEvent { name: string; label: string; ok: boolean }

const CHOICE_HE: Record<Choice, string> = { like: 'אהבתי', nope: 'לא בשבילי', maybe: 'אולי', must: 'חובה' };

// ---------------------------------------------------------------- tools

const TOOLS: BetaTool[] = [
  {
    name: 'search_destinations',
    description: 'Search the app\'s destination catalog (countries, cities, villages, islands, reserves, beaches, treks, attractions in South-East, South, East and Central Asia, Oceania, Europe (treks) and South America). Returns ids, names, a blurb, best months, daily cost and the user\'s current choice. Use before referring to any destination id.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Free text matched against Hebrew/English names, country, blurb and vibe tags. Optional.' },
        region: { type: 'string', enum: ['sea', 'sas', 'ea', 'ca', 'oc'], description: 'sea = South-East Asia, sas = South Asia (India, Nepal, Sri Lanka), ea = East Asia, ca = Central Asia, oc = Australia & New Zealand' },
        kind: { type: 'string', enum: Object.keys(KIND_HE) },
        interest: { type: 'string', enum: Object.keys(INTEREST_HE) },
        month: { type: 'integer', minimum: 1, maximum: 12, description: 'Only places whose best or shoulder season includes this month' },
        limit: { type: 'integer', minimum: 1, maximum: 25 },
      },
      additionalProperties: false,
    },
    eager_input_streaming: true,
  },
  {
    name: 'get_destination',
    description: 'Full editorial details for one destination id: pros, cons, seasons, costs, stay length and reasoning, activities, access, visa notes, plus the travelers\' own reviews of it. This is editorial data, not traveler reviews.',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    eager_input_streaming: true,
  },
  {
    name: 'set_choice',
    description: 'Mark a destination for the user: like, nope (reject), maybe, must, or clear. Only do this when the user asked you to. The route optimizer recalculates automatically.',
    input_schema: {
      type: 'object',
      properties: { id: { type: 'string' }, choice: { type: 'string', enum: ['like', 'nope', 'maybe', 'must', 'clear'] } },
      required: ['id', 'choice'], additionalProperties: false,
    },
    eager_input_streaming: true,
  },
  {
    name: 'open_destination',
    description: 'Open the destination\'s detail sheet on the user\'s screen (photos, videos, reviews, days).',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'], additionalProperties: false },
    eager_input_streaming: true,
  },
  {
    name: 'get_plan',
    description: 'The route alternatives the optimizer currently computed: per plan the totals, and for the selected (or requested) plan the ordered stops with dates, days and reasons, transport legs, maybe-destinations with add cost, and excluded destinations with reasons.',
    input_schema: { type: 'object', properties: { plan: { type: 'string', description: 'Plan key; omit for the selected plan' } }, additionalProperties: false },
    eager_input_streaming: true,
  },
  {
    name: 'check_country_flow',
    description: 'For ONE country: takes the places the user marked (like/must) there and returns the recommended order, stay days per place, the transfer between each pair (mode, hours, USD, alternatives), a verdict on whether it flows, and concrete tips (cheaper/faster transfers, a place that forces a big detour, places on the way, cost of maybe-places). Use for "does my route in X flow?" questions.',
    input_schema: { type: 'object', properties: { country: { type: 'string', description: 'Country destination id, e.g. "vietnam"' } }, required: ['country'], additionalProperties: false },
    eager_input_streaming: true,
  },
];

type Input = Record<string, unknown>;
class BadInput extends Error {}
const str = (v: unknown, name: string, opt = false): string | undefined => {
  if (v === undefined && opt) return undefined;
  if (typeof v !== 'string' || !v.trim()) throw new BadInput(`"${name}" must be a non-empty string`);
  return v.trim();
};
const oneOf = <T extends string>(v: unknown, name: string, allowed: readonly T[], opt = false): T | undefined => {
  if (v === undefined && opt) return undefined;
  if (typeof v !== 'string' || !allowed.includes(v as T)) throw new BadInput(`"${name}" must be one of ${allowed.join(', ')}`);
  return v as T;
};
const int = (v: unknown, name: string, lo: number, hi: number): number | undefined => {
  if (v === undefined) return undefined;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < lo || v > hi) throw new BadInput(`"${name}" must be an integer ${lo}-${hi}`);
  return v;
};
const destId = (v: unknown): string => {
  const id = str(v, 'id')!;
  if (!DEST[id]) throw new BadInput(`unknown destination id "${id}" — call search_destinations first`);
  return id;
};
function onlyKeys(i: Input, keys: string[]) {
  if (!i || typeof i !== 'object' || Array.isArray(i)) throw new BadInput('input must be an object');
  const extra = Object.keys(i).filter((k) => !keys.includes(k));
  if (extra.length) throw new BadInput(`unexpected field(s): ${extra.join(', ')}`);
}

const name = (id: string) => (id === 'home' ? 'הבית' : DEST[id]?.he ?? id);
const brief = (d: Destination, s: AppState) => ({
  id: d.id, he: d.he, en: d.en, kind: KIND_HE[d.kind], country: d.kind === 'country' ? undefined : DEST[d.country]?.he,
  region: REGION_HE[d.region], blurb: d.blurb, vibe: d.vibe, best_months: d.best, usd_per_day: d.cost,
  stay_ideal_days: d.stay.ideal, choice: s.choices[d.id] ?? null,
});

function runTool(nameT: string, raw: unknown, ctx: ToolCtx): { out: unknown; label: string } {
  const i = (raw ?? {}) as Input;
  const s = ctx.state();
  switch (nameT) {
    case 'search_destinations': {
      onlyKeys(i, ['query', 'region', 'kind', 'interest', 'month', 'limit']);
      const q = str(i.query, 'query', true)?.toLowerCase();
      const region = oneOf(i.region, 'region', ['sea', 'sas', 'ea', 'ca', 'oc'] as const, true);
      const kind = oneOf(i.kind, 'kind', Object.keys(KIND_HE), true);
      const interest = oneOf(i.interest, 'interest', Object.keys(INTEREST_HE), true);
      const month = int(i.month, 'month', 1, 12);
      const limit = int(i.limit, 'limit', 1, 25) ?? 12;
      const words = q ? q.split(/\s+/).filter(Boolean) : [];
      const hits = ALL.filter((d) => {
        if (region && d.region !== region) return false;
        if (kind && d.kind !== kind) return false;
        if (interest && !d.interests.includes(interest as never)) return false;
        if (month && !d.best.includes(month) && !d.ok.includes(month)) return false;
        if (!words.length) return true;
        const hay = [d.he, d.en, d.id, DEST[d.country]?.he, DEST[d.country]?.en, d.blurb, ...d.vibe].join(' ').toLowerCase();
        return words.every((w) => hay.includes(w));
      });
      return { out: { total: hits.length, results: hits.slice(0, limit).map((d) => brief(d, s)) }, label: `חיפוש: ${q ?? kind ?? region ?? 'יעדים'} (${hits.length})` };
    }
    case 'get_destination': {
      onlyKeys(i, ['id']);
      const d = DEST[destId(i.id)];
      const ours = s.reviews.filter((r) => r.destId === d.id).map((r) => ({ author: r.author, rating: r.rating, text: r.text, visited: r.visited }));
      const friends = Object.values(s.friends).map((f) => ({ name: f.name, choice: f.choices[d.id] ?? null })).filter((f) => f.choice);
      return {
        out: {
          ...brief(d, s), ok_months: d.ok, strict_season: !!d.strictSeason, season_note: d.seasonNote,
          stay: d.stay, pros: d.pros, cons: d.cons, activities: d.activities, access_1to5: d.access, social_1to5: d.social, safety_1to5: d.safety,
          base: d.base ? name(d.base) : undefined, island_access: d.islandAccess, airport: d.airport, visa_for_israelis: d.visaIL,
          core: d.core?.map(name), lock: s.locks[d.id], our_reviews: ours, friends_choices: friends,
          note: 'Editorial catalog data. It contains no third-party traveler reviews; do not present it as quotes.',
        },
        label: `קראתי על ${d.he}`,
      };
    }
    case 'set_choice': {
      onlyKeys(i, ['id', 'choice']);
      const id = destId(i.id);
      const c = oneOf(i.choice, 'choice', ['like', 'nope', 'maybe', 'must', 'clear'] as const)!;
      if (c === 'clear') ctx.clear(id); else ctx.choose(id, c);
      return { out: { ok: true, id, choice: c }, label: c === 'clear' ? `ניקיתי את ${name(id)}` : `${name(id)} ← ${CHOICE_HE[c]}` };
    }
    case 'open_destination': {
      onlyKeys(i, ['id']);
      const id = destId(i.id);
      ctx.open(id);
      return { out: { ok: true }, label: `פתחתי את ${name(id)}` };
    }
    case 'get_plan': {
      onlyKeys(i, ['plan']);
      const plans = ctx.plans();
      if (!plans.length) return { out: { error: 'No plan yet — the user has not liked enough destinations, or the optimizer is still computing.' }, label: 'המסלול עוד לא מוכן' };
      const key = str(i.plan, 'plan', true);
      const p = key ? plans.find((x) => x.key === key) : plans[Math.min(s.selectedPlan, plans.length - 1)];
      if (!p) throw new BadInput(`unknown plan "${key}"; valid: ${plans.map((x) => x.key).join(', ')}`);
      return {
        out: {
          alternatives: plans.map((x) => ({ key: x.key, name: x.name, tagline: x.tagline, days: x.totalDays, total_usd: x.cost.total, travel_hours: Math.round(x.travelHours), flights: x.flights, season_score: x.seasonScore, stops: x.stops.length })),
          plan: p.key,
          stops: p.stops.map((st) => ({ id: st.id, he: name(st.id), arrive: st.arrive, leave: st.leave, days: st.days, season: st.season, cost_usd: st.cost, why: st.why, why_days: st.whyDays, day_trips: st.dayTrips.map(name), locked: !!st.locked })),
          legs: p.legs.map((l) => ({ from: name(l.from), to: name(l.to), km: Math.round(l.km), mode: l.chosen.mode, hours: Math.round(l.chosen.hours * 10) / 10, usd: l.chosen.price, operators: l.chosen.operators })),
          maybes: p.maybes.map((m) => ({ id: m.id, he: name(m.id), add_days: m.addDays, add_usd: m.addCost, season: m.season })),
          excluded: p.excluded.map((e) => ({ id: e.id, he: name(e.id), reasons: e.reasons, needs: e.needs })),
          warnings: p.warnings,
          budget_usd: s.profile.budget,
        },
        label: `קראתי את המסלול (${p.name})`,
      };
    }
    case 'check_country_flow': {
      onlyKeys(i, ['country']);
      const c = destId(i.country);
      if (DEST[c].kind !== 'country') throw new BadInput(`"${c}" is not a country id`);
      const f = flowCheck(s, c);
      if (!f) return { out: { error: `The user has not marked any place in ${DEST[c].en} yet.` }, label: `אין עדיין מקומות מסומנים ב${name(c)}` };
      return {
        out: {
          verdict: f.verdict, verdict_he: f.verdictText, why: f.why, total_days: f.days, transit_hours: Math.round(f.transitHours * 10) / 10,
          transit_usd: f.transitCost, stay_usd: Math.round(f.stayCost),
          stops: f.stops.map((x) => ({ id: x.id, he: name(x.id), days: x.days, season: x.season, why_days: x.why, day_trips: x.dayTrips.map(name) })),
          legs: f.legs.map((l) => ({ from: name(l.from), to: name(l.to), mode: l.opt.mode, hours: l.opt.hours, usd: l.opt.price, alternatives: l.alts.map((a) => ({ mode: a.mode, hours: a.hours, usd: a.price })) })),
          tips: f.tips.map((t) => ({ kind: t.kind, text: t.text, detail: t.delta, id: t.id })),
          note: 'Times and prices are distance-based estimates, not live quotes.',
        },
        label: `בדקתי את הזרימה ב${name(c)}`,
      };
    }
  }
  throw new BadInput(`unknown tool ${nameT}`);
}

// ---------------------------------------------------------------- prompt

const SYSTEM_STATIC = `את/ה "מסעי" — עוזר/ת התכנון בתוך אפליקציית "מסע", שעוזרת לשני חברים לגלות יעדים ולבנות את המסלול האידיאלי לטיול הגדול (אסיה ואוקיאניה).

איך לעבוד:
- ענה/י תמיד בעברית, בגובה העיניים, קצר ומעשי. תבליטים קצרים כשזה עוזר. בלי הקדמות.
- כשמדברים על יעד מסוים — חפש/י אותו עם search_destinations / get_destination ואל תנחש/י מזהים.
- מותר לשנות בחירות (set_choice) רק כשהמשתמש ביקש במפורש. אחרי שינוי, ספר/י מה שינית.
- שאלות על המסלול, תקציב, ימים או למה יעד נפסל — קרא/י קודם get_plan ותסביר/י לפי הנתונים של המנוע.
- "זה זורם?" / סדר / מעברים בתוך מדינה — קרא/י check_country_flow והסבר/י לפי התוצאה.
- כשמתאים, פתח/י למשתמש את כרטיס היעד (open_destination) כדי שיראה תמונות וסרטונים.

כנות — חשוב מאוד:
- לעולם אל תמציא/י ביקורות, ציטוטים של מטיילים, שמות של אנשים, דירוגים או מקורות. הנתונים בקטלוג הם תיאור עריכתי, לא ביקורות.
- ביקורות "שלנו" הן של המשתמשים עצמם — אפשר לצטט אותן ולציין מי כתב.
- מחירים, אשרות ושעות הם הערכות. כשזה חשוב (אשרה, בטיחות, מחיר מדויק) — אמור/י שצריך לאמת במקור רשמי.
- אם אינך יודע/ת — אמור/י זאת.`;

/** Free path: a copy-paste brief for the user's own Claude/ChatGPT subscription (no API, no key). */
export function tripBrief(s: AppState, plans: Plan[]): string {
  return ['אתה מסעי, סוכן טיולים ישראלי מקצועי, ישיר וכנה, שמתמחה בטיול הגדול באסיה ובאוקיאניה.',
    'אל תמציא מחירים, ביקורות, זמני מעבר או זמינות — סמן מה מאומת, מה הערכה ומה צריך לבדוק. אל תסכים אוטומטית; הסבר עלות, זמן ומה מפסידים.',
    'זה הטיול שלי, מתוך האפליקציה "מסע":', '', contextBlock(s, plans), '', 'השאלה שלי:'].join('\n');
}

function contextBlock(s: AppState, plans: Plan[]): string {
  const p = s.profile;
  const by = (c: Choice) => Object.entries(s.choices).filter(([, v]) => v === c).map(([id]) => name(id));
  const plan = plans[Math.min(s.selectedPlan, plans.length - 1)];
  const lines = [
    `היום: ${new Date().toISOString().slice(0, 10)}`,
    `המשתמש: ${s.me?.name || 'לא ידוע'}${Object.values(s.friends).length ? ` · חברים מחוברים: ${Object.values(s.friends).map((f) => f.name).join(', ')}` : ''}`,
    `פרופיל: יציאה ${p.startDate}, ${p.tripDays} ימים, תקציב ${money(p.budget)} לאדם, מ-${p.home.name}, הרכב ${p.party}, נוחות ${p.comfort}, קצב ${p.pace}, תחומי עניין: ${p.interests.map((x) => INTEREST_HE[x]).join(', ') || '—'}`,
    personaLine(s.persona),
    `חובה: ${by('must').join(', ') || '—'}`,
    `אהבתי: ${by('like').join(', ') || '—'}`,
    `אולי: ${by('maybe').join(', ') || '—'}`,
    `לא בשבילי: ${by('nope').length} יעדים`,
    plan ? `מסלול נבחר: ${plan.name} — ${plan.stops.length} עצירות, ${plan.totalDays} ימים, ${money(plan.cost.total)}: ${plan.stops.map((x) => name(x.id)).join(' → ')}` : 'מסלול: עוד לא חושב',
    `ביקורות שלנו: ${s.reviews.length}`,
  ];
  return `<app_state>\n${lines.filter(Boolean).join('\n')}\n</app_state>`;
}

// ---------------------------------------------------------------- loop

export interface TurnHandlers {
  onText: (delta: string) => void;
  onTool: (e: ToolEvent) => void;
  onStatus: (s: 'thinking' | 'writing' | 'tool') => void;
}

export class AssistantError extends Error {}

/**
 * Runs one user turn: streams Claude's answer, executes any client tools, and loops until Claude
 * finishes. `history` is mutated in place (full content blocks, so thinking/tool state is preserved).
 */
export async function runTurn(history: Beta[], ctx: ToolCtx, h: TurnHandlers, signal: AbortSignal): Promise<void> {
  const key = getKey();
  if (!key) throw new AssistantError('צריך להגדיר מפתח API קודם.');
  const { default: AnthropicSDK } = await import('@anthropic-ai/sdk');
  const client = PROXY_URL
    // The proxy injects the real key server-side; the placeholder never leaves as a usable credential.
    ? new AnthropicSDK({ apiKey: 'proxy', baseURL: PROXY_URL, dangerouslyAllowBrowser: true, maxRetries: 2 })
    : new AnthropicSDK({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 2 });

  for (let round = 0; round < 8; round++) {
    const system = [
      { type: 'text' as const, text: SYSTEM_STATIC, cache_control: { type: 'ephemeral' as const } },
      { type: 'text' as const, text: contextBlock(ctx.state(), ctx.plans()) },
    ];
    h.onStatus('thinking');
    let msg: Anthropic.Beta.Messages.BetaMessage;
    try {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 8000,
        output_config: { effort: 'medium' },
        system,
        tools: TOOLS,
        tool_choice: { type: 'auto' },
        messages: history,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      }, { signal });
      for await (const ev of stream) {
        if (ev.type === 'content_block_start' && ev.content_block.type === 'tool_use') h.onStatus('tool');
        if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { h.onStatus('writing'); h.onText(ev.delta.text); }
      }
      msg = await stream.finalMessage();
    } catch (e) {
      throw explain(e, AnthropicSDK);
    }

    history.push({ role: 'assistant', content: msg.content as unknown as Anthropic.Beta.Messages.BetaContentBlockParam[] });

    if (msg.stop_reason === 'refusal') { h.onText('\n\n_הבקשה נדחתה על ידי מסנני הבטיחות של המודל. נסו לנסח אחרת._'); return; }
    const uses = msg.content.filter((b): b is Anthropic.Beta.Messages.BetaToolUseBlock => b.type === 'tool_use');
    if (msg.stop_reason === 'max_tokens') {
      // A tool call cut off mid-input is not safe to run; answer every block so history stays valid.
      if (uses.length) history.push({ role: 'user', content: uses.map((u) => ({ type: 'tool_result' as const, tool_use_id: u.id, is_error: true, content: 'Response was cut off (max_tokens); tool not run.' })) });
      h.onText('\n\n_התשובה נקטעה כי הייתה ארוכה מדי. בקשו "תמשיך" או שאלה ממוקדת יותר._');
      return;
    }
    if (msg.stop_reason !== 'tool_use' || !uses.length) return;

    const results = uses.map((u) => {
      try {
        const { out, label } = runTool(u.name, u.input, ctx);
        h.onTool({ name: u.name, label, ok: true });
        return { type: 'tool_result' as const, tool_use_id: u.id, content: JSON.stringify(out) };
      } catch (e) {
        if (!(e instanceof BadInput)) throw e;
        h.onTool({ name: u.name, label: `קלט לא תקין ל-${u.name}`, ok: false });
        return { type: 'tool_result' as const, tool_use_id: u.id, is_error: true, content: JSON.stringify({ INVALID_JSON: e.message }) };
      }
    });
    history.push({ role: 'user', content: results });
    h.onText('\n\n');
  }
  h.onText('\n\n_עצרתי אחרי הרבה צעדים — שאלו שוב אם צריך להמשיך._');
}

function explain(e: unknown, SDK: typeof Anthropic): Error {
  if (e instanceof SDK.APIUserAbortError) return new AssistantError('נעצר.');
  if (e instanceof SDK.AuthenticationError) return new AssistantError('המפתח לא תקין או שבוטל. בדקו אותו בהגדרות הצ׳אט.');
  if (e instanceof SDK.PermissionDeniedError) return new AssistantError('למפתח הזה אין הרשאה למודל. בדקו את החשבון ב-Claude Console.');
  if (e instanceof SDK.RateLimitError) return new AssistantError('יותר מדי בקשות כרגע (או שנגמרה המכסה). נסו שוב בעוד דקה.');
  if (e instanceof SDK.APIConnectionError) return new AssistantError('אין חיבור לשרת של Claude. בדקו את האינטרנט.');
  if (e instanceof SDK.BadRequestError && /credit|balance|billing/i.test(e.message)) return new AssistantError('אין מספיק קרדיט בחשבון ה-API.');
  if (e instanceof SDK.APIError) return new AssistantError(`שגיאה מהשרת (${e.status ?? '?'}): ${e.message}`);
  return e instanceof Error ? e : new Error(String(e));
}
