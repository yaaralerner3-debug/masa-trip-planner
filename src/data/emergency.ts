// Local emergency numbers, from public lists (Wikipedia "List of emergency telephone numbers",
// official tourism sites). Numbers change — the card tells you to verify before you go.
// noIsrael = no diplomatic relations with Israel: no embassy to turn to; call the MFA situation room.

export interface Sos { police: string; ambulance: string; fire?: string; general?: string; tourist?: string; noIsrael?: boolean; note?: string }

export const SOS: Record<string, Sos> = {
  thailand: { police: '191', ambulance: '1669', fire: '199', tourist: '1155' },
  vietnam: { police: '113', ambulance: '115', fire: '114' },
  cambodia: { police: '117', ambulance: '119', fire: '118' },
  laos: { police: '1191', ambulance: '1195', fire: '1190' },
  myanmar: { police: '199', ambulance: '192', fire: '191' },
  malaysia: { general: '999', police: '999', ambulance: '999', fire: '994', noIsrael: true, note: 'מטלפון נייד אפשר גם 112' },
  singapore: { police: '999', ambulance: '995', fire: '995' },
  indonesia: { general: '112', police: '110', ambulance: '118', fire: '113', noIsrael: true },
  philippines: { general: '911', police: '911', ambulance: '911', fire: '911' },
  brunei: { police: '993', ambulance: '991', fire: '995', noIsrael: true },
  'timor-leste': { general: '112', police: '112', ambulance: '112', note: 'השירותים מוגבלים מחוץ לדילי' },
  india: { general: '112', police: '100', ambulance: '108', fire: '101', tourist: '1363' },
  nepal: { police: '100', ambulance: '102', fire: '101', tourist: '1144', note: 'בטרקים: חילוץ דרך חברת הביטוח או הסוכנות' },
  'sri-lanka': { police: '119', ambulance: '1990', fire: '110', tourist: '1912' },
  bhutan: { police: '113', ambulance: '112', fire: '110' },
  maldives: { police: '119', ambulance: '102', fire: '118', noIsrael: true },
  bangladesh: { general: '999', police: '999', ambulance: '999', fire: '999', noIsrael: true },
  pakistan: { police: '15', ambulance: '1122', fire: '16', noIsrael: true },
  japan: { police: '110', ambulance: '119', fire: '119' },
  'south-korea': { police: '112', ambulance: '119', fire: '119', tourist: '1330' },
  china: { police: '110', ambulance: '120', fire: '119' },
  taiwan: { police: '110', ambulance: '119', fire: '119' },
  mongolia: { police: '102', ambulance: '103', fire: '101' },
  kazakhstan: { general: '112', police: '102', ambulance: '103', fire: '101' },
  kyrgyzstan: { general: '112', police: '102', ambulance: '103', fire: '101' },
  uzbekistan: { police: '102', ambulance: '103', fire: '101' },
  tajikistan: { police: '102', ambulance: '103', fire: '101' },
  turkmenistan: { police: '02', ambulance: '03', fire: '01' },
  australia: { general: '000', police: '000', ambulance: '000', fire: '000', note: 'מטלפון נייד אפשר גם 112' },
  'new-zealand': { general: '111', police: '111', ambulance: '111', fire: '111' },
  fiji: { police: '917', ambulance: '911', fire: '911' },
};

/** Israel's Foreign Ministry situation room (24/7), for Israelis in trouble abroad. */
export const MFA_PHONE = '+972-2-5303155';
export const SOS_SOURCE = 'https://en.wikipedia.org/wiki/List_of_emergency_telephone_numbers';
