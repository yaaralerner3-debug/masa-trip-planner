import money from '../data/money.json';

export const RATES = money.rates as Record<string, number>;
export const RATES_DATE = money.date;

export const CURRENCY_NAMES: Record<string, string> = {
  ILS: 'שקל', USD: 'דולר', EUR: 'אירו', THB: 'באט תאילנדי', VND: 'דונג וייטנאמי', LAK: 'קיפ לאי', KHR: 'ריאל קמבודי', IDR: 'רופיה אינדונזית',
  MYR: 'רינגיט מלזי', SGD: 'דולר סינגפורי', PHP: 'פזו פיליפיני', JPY: 'ין יפני', KRW: 'וון קוריאני', CNY: 'יואן סיני', TWD: 'דולר טאיוואני',
  MNT: 'טוגרוג מונגולי', KGS: 'סום קירגיזי', UZS: 'סום אוזבקי', KZT: 'טנגה קזחי', TJS: 'סומוני טג׳יקי', NPR: 'רופי נפאלי', LKR: 'רופי סרי לנקי',
  AUD: 'דולר אוסטרלי', NZD: 'דולר ניו זילנדי', MMK: 'קיאט', BND: 'דולר ברוניי', BTN: 'נגולטרום', MVR: 'רופיה מלדיבית', BDT: 'טאקה',
  PKR: 'רופי פקיסטני', TMT: 'מנאט', FJD: 'דולר פיג׳י',
};

export function convert(amount: number, from: string, to: string): number {
  if (!RATES[from] || !RATES[to]) throw new Error(`No rate for ${from} or ${to}`);
  return (amount / RATES[from]) * RATES[to];
}
export const toShekels = (amount: number, from: string) => convert(amount, from, 'ILS');
export const formatNumber = (n: number, digits = 0) => n.toFixed(digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** Reads what people really type: "1,200", "12.5", "₪40". Anything else is null. */
export function parseAmount(text: string): number | null {
  const t = text.replace(/[,\s₪$€]/g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 && n < 1e10 ? n : null;
}
