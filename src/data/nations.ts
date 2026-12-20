export type Confed = 'UEFA' | 'CONMEBOL' | 'CONCACAF' | 'AFC' | 'CAF' | 'OFC';

export interface NationDef {
  code: string;
  name: string;
  confed: Confed;
  /** National team strength / talent production 0-100 */
  str: number;
  /** Level of the domestic game where no league is loaded (used for "domestic pool" clubs) */
  dom: number;
}

// code, name, confed, strength, domestic level
const RAW: [string, string, Confed, number, number][] = [
  ['ENG', 'England', 'UEFA', 90, 60], ['FRA', 'France', 'UEFA', 93, 60], ['ESP', 'Spain', 'UEFA', 94, 60], ['GER', 'Germany', 'UEFA', 88, 60],
  ['ITA', 'Italy', 'UEFA', 85, 60], ['POR', 'Portugal', 'UEFA', 89, 60], ['NED', 'Netherlands', 'UEFA', 87, 60], ['BEL', 'Belgium', 'UEFA', 84, 60],
  ['CRO', 'Croatia', 'UEFA', 83, 55], ['SUI', 'Switzerland', 'UEFA', 79, 55], ['DEN', 'Denmark', 'UEFA', 79, 55], ['AUT', 'Austria', 'UEFA', 79, 55],
  ['TUR', 'Türkiye', 'UEFA', 78, 55], ['SCO', 'Scotland', 'UEFA', 73, 50], ['WAL', 'Wales', 'UEFA', 70, 42], ['NOR', 'Norway', 'UEFA', 80, 52],
  ['SWE', 'Sweden', 'UEFA', 74, 50], ['POL', 'Poland', 'UEFA', 74, 52], ['CZE', 'Czechia', 'UEFA', 73, 52], ['SRB', 'Serbia', 'UEFA', 74, 50],
  ['UKR', 'Ukraine', 'UEFA', 75, 52], ['RUS', 'Russia', 'UEFA', 70, 55], ['HUN', 'Hungary', 'UEFA', 72, 48], ['ROU', 'Romania', 'UEFA', 71, 48],
  ['GRE', 'Greece', 'UEFA', 73, 52], ['IRL', 'Republic of Ireland', 'UEFA', 66, 40], ['NIR', 'Northern Ireland', 'UEFA', 62, 36],
  ['SVK', 'Slovakia', 'UEFA', 70, 44], ['SVN', 'Slovenia', 'UEFA', 69, 42], ['BIH', 'Bosnia & Herzegovina', 'UEFA', 66, 42], ['ISL', 'Iceland', 'UEFA', 63, 38],
  ['FIN', 'Finland', 'UEFA', 63, 40], ['GEO', 'Georgia', 'UEFA', 70, 42], ['ALB', 'Albania', 'UEFA', 67, 40], ['MKD', 'North Macedonia', 'UEFA', 60, 38],
  ['MNE', 'Montenegro', 'UEFA', 60, 38], ['ISR', 'Israel', 'UEFA', 64, 48], ['BUL', 'Bulgaria', 'UEFA', 60, 44], ['KOS', 'Kosovo', 'UEFA', 61, 36],
  ['BRA', 'Brazil', 'CONMEBOL', 92, 60], ['ARG', 'Argentina', 'CONMEBOL', 95, 60], ['URU', 'Uruguay', 'CONMEBOL', 86, 50], ['COL', 'Colombia', 'CONMEBOL', 85, 52],
  ['ECU', 'Ecuador', 'CONMEBOL', 81, 50], ['CHI', 'Chile', 'CONMEBOL', 72, 50], ['PAR', 'Paraguay', 'CONMEBOL', 77, 48], ['PER', 'Peru', 'CONMEBOL', 69, 46],
  ['VEN', 'Venezuela', 'CONMEBOL', 70, 44], ['BOL', 'Bolivia', 'CONMEBOL', 60, 42],
  ['USA', 'United States', 'CONCACAF', 79, 55], ['MEX', 'Mexico', 'CONCACAF', 80, 58], ['CAN', 'Canada', 'CONCACAF', 77, 50], ['CRC', 'Costa Rica', 'CONCACAF', 68, 44],
  ['PAN', 'Panama', 'CONCACAF', 70, 42], ['JAM', 'Jamaica', 'CONCACAF', 66, 38], ['HON', 'Honduras', 'CONCACAF', 63, 42], ['HAI', 'Haiti', 'CONCACAF', 58, 32],
  ['JPN', 'Japan', 'AFC', 83, 56], ['KOR', 'South Korea', 'AFC', 79, 54], ['AUS', 'Australia', 'AFC', 75, 50], ['IRN', 'Iran', 'AFC', 77, 50],
  ['KSA', 'Saudi Arabia', 'AFC', 70, 55], ['QAT', 'Qatar', 'AFC', 68, 50], ['UAE', 'United Arab Emirates', 'AFC', 65, 50], ['IRQ', 'Iraq', 'AFC', 66, 44],
  ['UZB', 'Uzbekistan', 'AFC', 70, 46], ['JOR', 'Jordan', 'AFC', 66, 40], ['CHN', 'China PR', 'AFC', 60, 50], ['IND', 'India', 'AFC', 50, 40], ['OMA', 'Oman', 'AFC', 60, 40],
  ['MAR', 'Morocco', 'CAF', 86, 50], ['SEN', 'Senegal', 'CAF', 82, 40], ['EGY', 'Egypt', 'CAF', 77, 50], ['NGA', 'Nigeria', 'CAF', 78, 40],
  ['CIV', "Côte d'Ivoire", 'CAF', 79, 40], ['ALG', 'Algeria', 'CAF', 77, 46], ['TUN', 'Tunisia', 'CAF', 74, 46], ['CMR', 'Cameroon', 'CAF', 75, 38],
  ['GHA', 'Ghana', 'CAF', 72, 38], ['MLI', 'Mali', 'CAF', 74, 36], ['RSA', 'South Africa', 'CAF', 71, 48], ['BFA', 'Burkina Faso', 'CAF', 70, 34],
  ['COD', 'DR Congo', 'CAF', 73, 38], ['CPV', 'Cape Verde', 'CAF', 68, 34], ['GUI', 'Guinea', 'CAF', 66, 34],
  ['GAM', 'Gambia', 'CAF', 62, 30], ['MOZ', 'Mozambique', 'CAF', 58, 32], ['ZIM', 'Zimbabwe', 'CAF', 58, 32], ['TOG', 'Togo', 'CAF', 58, 30],
  ['ANG', 'Angola', 'CAF', 62, 36], ['ZAM', 'Zambia', 'CAF', 60, 34], ['GAB', 'Gabon', 'CAF', 62, 30], ['BEN', 'Benin', 'CAF', 60, 30],
  ['ARM', 'Armenia', 'UEFA', 58, 36], ['LUX', 'Luxembourg', 'UEFA', 57, 32], ['EST', 'Estonia', 'UEFA', 54, 32],
  ['NZL', 'New Zealand', 'OFC', 64, 38],
];

export const NATIONS: NationDef[] = RAW.map(([code, name, confed, str, dom]) => ({ code, name, confed, str, dom }));
export const NATION_BY_CODE: Record<string, NationDef> = Object.fromEntries(NATIONS.map(n => [n.code, n]));

/** Two-letter flag emoji from ISO-ish code; football nations like ENG/SCO/WAL get special flags. */
const ISO2: Record<string, string> = {
  FRA: 'FR', ESP: 'ES', GER: 'DE', ITA: 'IT', POR: 'PT', NED: 'NL', BEL: 'BE', CRO: 'HR', SUI: 'CH', DEN: 'DK', AUT: 'AT', TUR: 'TR', NOR: 'NO',
  SWE: 'SE', POL: 'PL', CZE: 'CZ', SRB: 'RS', UKR: 'UA', RUS: 'RU', HUN: 'HU', ROU: 'RO', GRE: 'GR', IRL: 'IE', SVK: 'SK', SVN: 'SI', BIH: 'BA',
  ISL: 'IS', FIN: 'FI', GEO: 'GE', ALB: 'AL', MKD: 'MK', MNE: 'ME', ISR: 'IL', BUL: 'BG', KOS: 'XK', BRA: 'BR', ARG: 'AR', URU: 'UY', COL: 'CO',
  ECU: 'EC', CHI: 'CL', PAR: 'PY', PER: 'PE', VEN: 'VE', BOL: 'BO', USA: 'US', MEX: 'MX', CAN: 'CA', CRC: 'CR', PAN: 'PA', JAM: 'JM', HON: 'HN',
  HAI: 'HT', JPN: 'JP', KOR: 'KR', AUS: 'AU', IRN: 'IR', KSA: 'SA', QAT: 'QA', UAE: 'AE', IRQ: 'IQ', UZB: 'UZ', JOR: 'JO', CHN: 'CN', IND: 'IN',
  OMA: 'OM', MAR: 'MA', SEN: 'SN', EGY: 'EG', NGA: 'NG', CIV: 'CI', ALG: 'DZ', TUN: 'TN', CMR: 'CM', GHA: 'GH', MLI: 'ML', RSA: 'ZA', BFA: 'BF',
  COD: 'CD', CPV: 'CV', GUI: 'GN', NZL: 'NZ', NIR: 'GB', GAM: 'GM', MOZ: 'MZ', ZIM: 'ZW', TOG: 'TG', ANG: 'AO', ZAM: 'ZM', GAB: 'GA', BEN: 'BJ', ARM: 'AM', LUX: 'LU', EST: 'EE',
};
const SUBDIVISION: Record<string, string> = {
  ENG: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
  SCO: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
  WAL: '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}',
};
export function flag(code: string): string {
  if (SUBDIVISION[code]) return SUBDIVISION[code];
  const iso = ISO2[code];
  if (!iso) return '🏳️';
  return String.fromCodePoint(...[...iso].map(c => 0x1f1e6 + c.charCodeAt(0) - 65));
}
export const nationName = (code: string) => NATION_BY_CODE[code]?.name ?? code;
