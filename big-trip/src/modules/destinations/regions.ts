export const HOME_REGIONS = ['southeast-asia', 'east-asia', 'south-asia', 'central-asia', 'oceania'] as const;
export const FAR_REGIONS = ['africa', 'europe', 'north-america', 'south-america'] as const;
export type RegionId = (typeof HOME_REGIONS)[number] | (typeof FAR_REGIONS)[number];
export interface Region { id: RegionId; he: string }
export interface Country { code: string; he: string; region: RegionId }

const NAMES: Record<RegionId, string> = {
  'southeast-asia': 'דרום־מזרח אסיה', 'east-asia': 'מזרח אסיה', 'south-asia': 'דרום אסיה', 'central-asia': 'מרכז אסיה',
  oceania: 'אוסטרליה, ניו זילנד והאיים', africa: 'אפריקה', europe: 'אירופה',
  'north-america': 'צפון ומרכז אמריקה', 'south-america': 'דרום אמריקה',
};
export const REGIONS: Region[] = [...HOME_REGIONS, ...FAR_REGIONS].map((id) => ({ id, he: NAMES[id] }));
export const isRegion = (v: unknown): v is RegionId => typeof v === 'string' && v in NAMES;
export const isFar = (id: RegionId) => (FAR_REGIONS as readonly string[]).includes(id);

/** First list: names only. Entry rules, seasons and prices are added in stage 3, each with a source and a date. */
const LIST: Record<RegionId, [string, string][]> = {
  'southeast-asia': [['TH', 'תאילנד'], ['VN', 'וייטנאם'], ['LA', 'לאוס'], ['KH', 'קמבודיה'], ['ID', 'אינדונזיה'], ['PH', 'הפיליפינים'], ['MY', 'מלזיה'], ['SG', 'סינגפור'], ['MM', 'מיאנמר']],
  'east-asia': [['JP', 'יפן'], ['KR', 'דרום קוריאה'], ['CN', 'סין'], ['TW', 'טאיוואן'], ['MN', 'מונגוליה']],
  'south-asia': [['IN', 'הודו'], ['NP', 'נפאל'], ['LK', 'סרי לנקה'], ['BT', 'בהוטן'], ['MV', 'המלדיביים']],
  'central-asia': [['KZ', 'קזחסטן'], ['KG', 'קירגיזסטן'], ['UZ', 'אוזבקיסטן'], ['TJ', 'טג׳יקיסטן']],
  oceania: [['AU', 'אוסטרליה'], ['NZ', 'ניו זילנד'], ['FJ', 'פיג׳י'], ['PW', 'פלאו']],
  africa: [['KE', 'קניה'], ['TZ', 'טנזניה'], ['UG', 'אוגנדה'], ['RW', 'רואנדה'], ['NA', 'נמיביה'], ['BW', 'בוטסואנה'], ['ZA', 'דרום אפריקה'], ['MG', 'מדגסקר'], ['MA', 'מרוקו']],
  europe: [['IT', 'איטליה'], ['FR', 'צרפת'], ['ES', 'ספרד'], ['PT', 'פורטוגל'], ['GR', 'יוון'], ['CH', 'שווייץ'], ['AT', 'אוסטריה'], ['SI', 'סלובניה'], ['HR', 'קרואטיה'], ['NO', 'נורווגיה'], ['IS', 'איסלנד'], ['FI', 'פינלנד'], ['GB', 'בריטניה']],
  'north-america': [['US', 'ארצות הברית'], ['CA', 'קנדה'], ['MX', 'מקסיקו'], ['GT', 'גואטמלה'], ['CR', 'קוסטה ריקה']],
  'south-america': [['PE', 'פרו'], ['BO', 'בוליביה'], ['CL', 'צ׳ילה'], ['AR', 'ארגנטינה'], ['BR', 'ברזיל'], ['CO', 'קולומביה'], ['EC', 'אקוודור']],
};
export const COUNTRIES: Country[] = REGIONS.flatMap(({ id }) => LIST[id].map(([code, he]) => ({ code, he, region: id })));

/** Other continents appear only when the person asks for them. */
export const visibleRegions = (farContinents: boolean): Region[] => REGIONS.filter((r) => farContinents || !isFar(r.id));

export function countriesByRegion(ids: readonly RegionId[]): { region: Region; countries: Country[] }[] {
  return REGIONS.filter((r) => ids.includes(r.id)).map((region) => ({
    region,
    countries: COUNTRIES.filter((c) => c.region === region.id).sort((a, b) => a.he.localeCompare(b.he, 'he')),
  }));
}
