// Match speeds. The numbers are what saves store, so they never change meaning:
// 0 instant, 1 = 10 sec, 2 = 1 min, 3 = 3 min, 4 = 30 sec (added later, shown in time order).
export const SPEEDS = [{ v: 0, l: 'Instant' }, { v: 1, l: '10 sec' }, { v: 4, l: '30 sec' }, { v: 2, l: '1 min' }, { v: 3, l: '3 min' }];
/** Milliseconds per simulated minute (about 96 steps a match). */
export const TICK_MS: Record<number, number> = { 0: 0, 1: 100, 4: 310, 2: 620, 3: 1870 };
/** Attacking moments are offered at every speed slower than 10 seconds. */
export const hasMoments = (s: number) => s === 2 || s === 3 || s === 4;
/** At 1 min and 3 min you run the touchline yourself: you make the subs and the game pauses at half-time and for injuries or red cards. */
export const youManage = (s: number) => s === 2 || s === 3;
