export const POSITIONS = ['GK', 'DR', 'DC', 'DL', 'WBR', 'WBL', 'DM', 'MR', 'MC', 'ML', 'AMR', 'AMC', 'AML', 'ST'] as const;
export type Pos = typeof POSITIONS[number];

// Attribute order (all 1-99)
export const ATTRS = [
  ['fin', 'Finishing'], ['lon', 'Long Shots'], ['pas', 'Passing'], ['cro', 'Crossing'], ['dri', 'Dribbling'], ['fir', 'First Touch'],
  ['tec', 'Technique'], ['hea', 'Heading'], ['tck', 'Tackling'], ['mar', 'Marking'], ['set', 'Set Pieces'],
  ['vis', 'Vision'], ['dec', 'Decisions'], ['cmp', 'Composure'], ['ant', 'Anticipation'], ['pos', 'Positioning'], ['otb', 'Off the Ball'],
  ['wor', 'Work Rate'], ['tea', 'Teamwork'], ['ldr', 'Leadership'], ['agg', 'Aggression'], ['bra', 'Bravery'], ['fla', 'Flair'], ['det', 'Determination'],
  ['pac', 'Pace'], ['acc', 'Acceleration'], ['sta', 'Stamina'], ['str', 'Strength'], ['agi', 'Agility'], ['jum', 'Jumping Reach'], ['nat', 'Natural Fitness'],
  ['ref', 'Reflexes'], ['han', 'Handling'], ['one', 'One on Ones'], ['aer', 'Aerial Reach'], ['kic', 'Kicking'],
] as const;
export type AttrKey = typeof ATTRS[number][0];
export const A: Record<AttrKey, number> = Object.fromEntries(ATTRS.map((a, i) => [a[0], i])) as Record<AttrKey, number>;
export const ATTR_GROUPS: { name: string; keys: AttrKey[] }[] = [
  { name: 'Technical', keys: ['fin', 'lon', 'pas', 'cro', 'dri', 'fir', 'tec', 'hea', 'tck', 'mar', 'set'] },
  { name: 'Mental', keys: ['vis', 'dec', 'cmp', 'ant', 'pos', 'otb', 'wor', 'tea', 'ldr', 'agg', 'bra', 'fla', 'det'] },
  { name: 'Physical', keys: ['pac', 'acc', 'sta', 'str', 'agi', 'jum', 'nat'] },
  { name: 'Goalkeeping', keys: ['ref', 'han', 'one', 'aer', 'kic'] },
];

// Hidden attributes (1-99)
export const HIDDEN = ['consistency', 'bigMatch', 'injuryProne', 'professionalism', 'ambition', 'loyalty', 'temperament', 'pressure', 'adaptability', 'sportsmanship'] as const;
export const H = Object.fromEntries(HIDDEN.map((h, i) => [h, i])) as Record<typeof HIDDEN[number], number>;

export interface SeasonStats { apps: number; sub: number; gls: number; ast: number; rat: number; mom: number; yc: number; rc: number; cs: number; mins: number }

export interface Injury { name: string; days: number }

export interface Player {
  id: number;
  fn: string; ln: string;
  nat: string;
  dob: number;            // game-day of birth
  pos: Partial<Record<Pos, number>>; // familiarity 1-100
  best: Pos;
  a: number[];            // attributes 1-99
  h: number[];            // hidden 1-99
  pa: number;             // potential (max OVR)
  ovr: number;            // current overall at best position
  foot: 'R' | 'L' | 'B';
  ht: number;
  traits: number[];
  club: number;           // -1 = free agent
  wage: number;           // per week (GBP)
  until: number;          // contract ends 30 June of this year
  status: number;         // squad status index
  rc?: number;            // release clause
  morale: number;         // 0-100
  cond: number;           // condition 0-100
  sharp: number;          // match sharpness 0-100
  jaded: number;          // accumulated fatigue 0-100
  inj?: Injury;
  ban: number;
  yc: number;             // league yellow accumulation
  form: number[];         // last ratings (x10)
  st: SeasonStats;        // this season (all comps)
  hist: [number, number, number, number, number, number][]; // season, club, apps, goals, assists, avgRating*10
  rep: number;            // player reputation 0-100
  loan?: { from: number; until: number; wagePct: number; prevOvr: number; apps: number };
  youth?: boolean;        // in U18/U21 squad
  listed?: boolean;       // transfer listed
  loanListed?: boolean;
  focus?: string;         // individual training focus
  posTrain?: Pos;         // learning a new position
  caps: number; igls: number;
  value: number;
  real?: boolean;
  joined: number;
  gp: number;             // growth accumulator (fractional attribute points)
  prog: [number, number][]; // [day, ovr] snapshots for progress tracking
  happy?: number;         // cached happiness
  promise?: { kind: string; due: number };
  wantsAway?: boolean;
  talks?: { club: number; until: number };   // contract talks broke down: no new talks with this club until the day given
  school?: boolean;       // schoolboy in the youth centre: too young for a professional contract, never in the squad
  signBy?: number;        // schoolboy old enough to sign: day his offer must be made by
  gem?: boolean;          // generational talent: develops faster while young
  retiring?: boolean;
  lastMatchDay?: number;
}

export type StaffRole = 'ASS' | 'COA' | 'GKC' | 'FIT' | 'SCO' | 'PHY' | 'YTH' | 'ANA';
export interface Staff {
  id: number; name: string; nat: string; age: number; role: StaffRole; club: number; wage: number; until: number;
  coa: number; yth: number; jA: number; jP: number; phy: number; tac: number; mot: number; rep: number;
}

export interface Tactic {
  formation: string;
  mentality: number; // 0..4
  passing: number;   // 0 short .. 2 direct
  tempo: number;     // 0..2
  width: number;     // 0..2
  press: number;     // 0..2
  line: number;      // 0..2
  counter: boolean;
  timeWaste: boolean;
  style?: string;
}

export interface Finances {
  // season ledger (GBP)
  tv: number; gate: number; merch: number; spons: number; prize: number; transIn: number; other: number;
  wages: number; staff: number; facilities: number; transOut: number; youth: number; scouting: number; marketing: number; stadium: number;
}

export interface Club {
  id: number;
  name: string; short: string;
  nation: string;
  league: string;        // league id, '' for virtual / national
  rep: number;
  col: [string, string];
  stadium: string; cap: number; fans: number; // fans = supporter base
  bal: number;           // bank balance
  tBudget: number; wBudget: number;
  fac: { train: number; youth: number; recruit: number; medical: number }; // 1-10
  ticket: number; seasonTicket: number;
  tactic: Tactic;
  lineup?: number[];     // user-picked XI (player ids per slot)
  subs?: number[];
  captain?: number; pens?: number; fk?: number; corners?: number;
  fam: Record<string, number>; // tactical familiarity per formation/style
  wealthy?: boolean;
  mgr: { name: string; rep: number; since: number; nat: string };
  fin: Finances; finHist: { season: number; inc: number; exp: number; bal: number }[];
  isNat?: string;        // national team pseudo-club: nation code
  virtual?: boolean;     // a "domestic football" pool for nations without a loaded league
  sponsor: { name: string; value: number; until: number };
  kitDeal: { name: string; value: number; until: number };
  marketing: number;     // 0-3 campaign level
  fanMood: number;       // 0-100
  build?: { kind: 'expand' | 'facility'; what: string; done: number; seats?: number; cost: number };
  trophies: { comp: string; season: number }[];
  form: string;          // last results e.g. 'WDLWW'
  history: { season: number; league: string; pos: number }[];
  youthRating: number;   // 1-20 national-ish youth quality for intake
  together?: Record<string, number>; // chemistry pairs (user club)
  usual?: number[];      // habitual instructions [mentality, passing, tempo, width, press, line]
}

export interface TableRow { team: number; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number; form: string }

export interface Fixture {
  id: number;
  comp: string;
  stage: string;         // 'R1' / 'MD3' / 'QF L1' / 'Final' / 'GrpA MD2'
  day: number;
  h: number; a: number;
  hg?: number; ag?: number;
  et?: boolean; pens?: [number, number];
  played: boolean;
  tie?: number;          // knockout tie index
  leg?: 1 | 2;
  neutral?: boolean;
  scorers?: [number, number, number][]; // [playerId, minute, side 0 home 1 away]
  att?: number;
}

export interface Group { name: string; teams: number[]; table: TableRow[] }
export interface Tie { a: number; b: number; legs: 1 | 2; fixtures: number[]; winner?: number; seedOrder?: number }
export interface Stage {
  name: string;
  kind: 'league' | 'groups' | 'ko' | 'swiss';
  ties?: Tie[];
  groups?: Group[];
  done: boolean;
}

export interface Comp {
  id: string;
  kind: 'league' | 'cup' | 'cont' | 'intl' | 'playoff' | 'friendly';
  name: string;
  short: string;
  season: number;
  nation?: string;
  confed?: string;
  leagueId?: string;
  tier?: number;
  teams: number[];
  table?: TableRow[];
  stages: Stage[];
  stageIdx: number;
  winner?: number;
  runnerUp?: number;
  done: boolean;
  prize: number;         // base prize scale (GBP)
  koDays?: number[][];   // day sets per KO round [leg1, leg2]
  meta?: any;
}

export interface Message {
  id: number; day: number; from: string; subject: string; body: string; read?: boolean;
  kind?: 'offer' | 'board' | 'scout' | 'media' | 'job' | 'loan' | 'youth' | 'contract' | 'info' | 'match' | 'player';
  ref?: any;
  action?: string;       // action id handled by UI
  done?: boolean;
}

export interface TransferOffer {
  id: number;
  player: number;
  from: number;          // buying club
  to: number;            // selling club
  fee: number;
  loan?: boolean;
  loanWagePct?: number;
  sellOn?: number;       // %
  instalments?: number;  // years
  status: 'pending' | 'accepted' | 'rejected' | 'countered' | 'withdrawn' | 'agreed' | 'done' | 'collapsed';
  counterFee?: number;
  day: number;
  rounds: number;
  byUser: boolean;
  window: number;        // day by which to complete
  contract?: ContractOffer;
}

export interface ContractOffer { wage: number; years: number; status: number; bonus: number; rc?: number }

export interface ScoutAssignment { id: number; kind: 'player' | 'region' | 'opposition'; target: string | number; staff: number; until: number }
export interface ScoutReport { player: number; day: number; knowledge: number; ovrLo: number; ovrHi: number; paLo: number; paHi: number; grade: string; notes: string[]; fee: number; wage: number }

export interface Objective { id: string; text: string; kind: string; target: number; importance: 'Critical' | 'High' | 'Medium' | 'Low'; met?: boolean; progress?: string }

export interface Manager {
  name: string; nat: string; age: number; rep: number;
  style: string;         // preferred tactical style
  history: { club: number; from: number; to?: number; p: number; w: number; d: number; l: number; trophies: string[] }[];
  trophies: { comp: string; season: number; club: number }[];
  confBoard: number; confFans: number; confPlayers: number; // 0-100
  objectives: Objective[];
  unemployedSince?: number;
  natJob?: number;        // national team club id
  attrs: { tac: number; mot: number; man: number; youth: number; neg: number; media: number }; // 1-99
  xp: number;
}

export interface Settings {
  difficulty: 0 | 1 | 2 | 3; // Easy, Normal, Hard, Legendary
  currency: 'GBP' | 'EUR' | 'USD' | 'AUD' | 'NZD';
  matchSpeed: 0 | 1 | 2 | 3 | 4; // instant, 10s, 1min, 3min, 30s
  autoSave: boolean;
  boardPatience: number;     // 0.5-1.5
  budgetMult: number;
  realism: boolean;
  firstWindowFree: boolean;
}

export interface NewsItem { day: number; text: string; kind?: string }

/** A schoolboy found by youth scouts, not yet at any club. */
export interface YouthFind { id: number; fn: string; ln: string; nat: string; age: number; pos: Pos; ovr: number; pa: number; gem: boolean; fee: number; found: number; expires: number }

export interface Game {
  version: number;
  saveId: string;
  created: number;
  rng: number;
  day: number;
  season: number;
  settings: Settings;
  manager: Manager;
  userClub: number;          // -1 = unemployed
  players: Record<number, Player>;
  staff: Record<number, Staff>;
  clubs: Club[];
  comps: Record<string, Comp>;
  fixtures: Record<number, Fixture>;
  nextId: number;
  inbox: Message[];
  news: NewsItem[];
  offers: TransferOffer[];
  transferLog: { day: number; player: number; from: number; to: number; fee: number; loan?: boolean }[];
  youthScout?: { nation: string; done: number };
  youthFinds: YouthFind[];
  scouting: { assignments: ScoutAssignment[]; knowledge: Record<number, number>; reports: Record<number, ScoutReport>; shortlist: number[] };
  coef: Record<string, number>;   // nation coefficient
  natElo: Record<string, number>;
  champions: { season: number; comp: string; club: number; name: string }[];
  awards: { season: number; award: string; player: number; club: number }[];
  vacancies: { club: number; day: number }[];
  qualified: Record<string, number[]>; // next-season continental qualification
  training: { focus: string; intensity: number }; // user club
  pressPending?: { kind: 'pre' | 'post'; fixture: number };
  lastMatch?: number;
  calendar: { intl: number[][]; tournament?: string };
  tick?: number;
}
