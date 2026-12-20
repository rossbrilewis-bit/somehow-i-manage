// Season calendar: works out which days are used for league rounds, cups, continental nights,
// international windows and tournaments. Every competition in the world shares this one plan.
import { dayOf, weekday } from './util';

export interface SeasonPlan {
  season: number;
  sats: number[];          // league Saturdays (international weekends removed)
  intl: [number, number][];// international windows [match day 1, match day 2]: Sep, Oct, Nov, Mar
  junWindow: [number, number];
  cont: number[];          // 16 continental Tuesdays (Thursday comps add 2)
  freeWeds: number[];      // Wednesdays with no continental / international football
  cupFinal: number;
  contFinal: number;
  lastLeague: number;
  endOfSeason: number;     // awards, promotion & relegation, qualification
  tournamentStart: number;
  winterOpen: number; winterClose: number; summerOpen: number; summerClose: number;
}

/** First day on/after y-m-d that falls on weekday wd (0 Sun..6 Sat). */
export function snap(y: number, m: number, d: number, wd: number): number {
  let day = dayOf(y, m, d);
  while (weekday(day) !== wd) day++;
  return day;
}
const mondayOf = (day: number) => day - ((weekday(day) + 6) % 7);

const plans = new Map<number, SeasonPlan>();

export function seasonPlan(s: number): SeasonPlan {
  const cached = plans.get(s);
  if (cached) return cached;
  const y1 = s, y2 = s + 1;
  const intl: [number, number][] = [
    [snap(y1, 9, 3, 4), 0], [snap(y1, 10, 8, 4), 0], [snap(y1, 11, 12, 4), 0], [snap(y2, 3, 25, 4), 0],
  ].map(([t]) => [t, t + 3] as [number, number]);
  const intlWeeks = new Set(intl.map(w => mondayOf(w[0])));
  const contTargets: [number, number, number][] = [
    [y1, 9, 15], [y1, 9, 29], [y1, 10, 20], [y1, 11, 3], [y1, 11, 24], [y1, 12, 8], [y2, 1, 19], [y2, 1, 26],
    [y2, 2, 16], [y2, 2, 23], [y2, 3, 9], [y2, 3, 16], [y2, 4, 6], [y2, 4, 13], [y2, 4, 27], [y2, 5, 4],
  ];
  const cont = contTargets.map(([y, m, d]) => {
    let t = snap(y, m, d, 2);
    while (intlWeeks.has(mondayOf(t))) t += 7;
    return t;
  });
  const contWeeks = new Set(cont.map(mondayOf));
  const first = snap(y1, 8, 8, 6), lastSat = (() => { let d = dayOf(y2, 5, 16); while (weekday(d) !== 6) d--; return d; })();
  const sats: number[] = [];
  for (let d = first; d <= lastSat; d += 7) if (!intlWeeks.has(mondayOf(d))) sats.push(d);
  const freeWeds: number[] = [];
  for (let d = snap(y1, 8, 12, 3); d <= dayOf(y2, 5, 6); d += 7) {
    const mon = mondayOf(d);
    if (intlWeeks.has(mon) || contWeeks.has(mon)) continue;
    if (weekday(d) === 3) freeWeds.push(d);
  }
  const cupFinal = lastSat + 7;
  const contFinal = cupFinal + 7;
  const plan: SeasonPlan = {
    season: s, sats, intl, junWindow: [snap(y2, 6, 4, 4), snap(y2, 6, 4, 4) + 4], cont, freeWeds, cupFinal, contFinal, lastLeague: lastSat,
    endOfSeason: dayOf(y2, 6, 2), tournamentStart: snap(y2, 6, 11, 4),
    summerOpen: dayOf(y1, 6, 10), summerClose: dayOf(y1, 9, 1), winterOpen: dayOf(y2, 1, 1), winterClose: dayOf(y2, 2, 2),
  };
  plans.set(s, plan);
  return plan;
}

/** Evenly pick n items from a sorted list (always includes first & last when n>1). */
export function spread<T>(arr: T[], n: number): T[] {
  if (n >= arr.length) return arr.slice();
  if (n <= 0) return [];
  if (n === 1) return [arr[arr.length - 1]];
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(arr[Math.round(i * (arr.length - 1) / (n - 1))]);
  return out;
}

export function isTransferWindow(day: number, season: number): boolean {
  const p = seasonPlan(season);
  const prev = seasonPlan(season - 1);
  return (day >= p.summerOpen && day <= p.summerClose) || (day >= p.winterOpen && day <= p.winterClose) || (day >= dayOf(season + 1, 6, 10)) || day <= prev.summerClose && day >= prev.summerOpen;
}

/** Year has a World Cup in June? */
export const isWorldCupYear = (y: number) => y % 4 === 2;
/** Year has continental championships (Euros, Copa América, AFCON, Asian Cup, Gold Cup) in June? */
export const isContinentalYear = (y: number) => y % 4 === 0;
