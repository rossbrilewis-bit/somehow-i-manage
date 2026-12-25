import { useEffect, useRef, useState } from 'preact/hooks';
import { medalOf, type Game, type Over } from '../app/game';
import { RIVALS, STARS, star } from '../play/roster';
import { PLACES, ROUTES, routeById, type PlaceId } from '../play/routes';
import { fresh, save, store } from '../save';
import { Btn, Head, Medal, Seg, Slide, Switch, medalName, tap } from './bits';
type Scr = 'home' | 'routes' | 'race' | 'who' | 'set' | 'play';
const TIPS = ['Push a stick to move that hand. Let go of it to grip.', 'Always keep one hand on. Move your only hand and you fall.', 'Two hands on a big hold is the best rest there is.', 'Wind up a jump longer to fly further.', 'In the air, push both sticks at the hold, then let go of both. Whichever hand can reach will catch.', 'Push a stick half way for a near hold, all the way for a far one.', 'Slide your thumb off Jump while you wind up to aim the leap.', 'Small holds tire you three times as fast as big ones.', 'On a ledge you can run, slide and jump.', 'A cracked block only holds for a moment. Do not stop to think.', 'Falling only costs time.', 'You can skip holds. The longest reach is not always the fastest.', 'Hanging still from one arm wears it out. Moving is easier.'];
const secs = (t: number) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}` : t.toFixed(2));

export function App({ game }: { game: Game }) {
  const [scr, go] = useState<Scr>('home'), [, bump] = useState(0), redraw = () => bump(n => n + 1), [load, setLoad] = useState<string | null>('boot'), [tip, setTip] = useState(TIPS[0]), [paused, setPaused] = useState(false), [over, setOver] = useState<Over | null>(null), [note, setNote] = useState(''), [spot, setSpot] = useState<PlaceId>('gym');
  const again = useRef<() => void>(() => {}), from = useRef<Scr>('home');
  const home = (s: Scr = 'home') => { setOver(null); setPaused(false); game.menu(); go(s); };
  useEffect(() => {
    game.onLoad = (on, n) => { if (on) setTip(TIPS[Math.floor(Math.random() * TIPS.length)]); setLoad(on ? n : null); }; game.onPause = () => setPaused(true); game.onOver = o => { setPaused(false); setOver(o); };
    const t = setInterval(() => { if (game.ready) { clearInterval(t); setLoad(null); } }, 80); return () => clearInterval(t);
  }, []);
  // the phone's Back button
  useEffect(() => { const f = () => { if (load) return; if (note) setNote(''); else if (scr === 'play') { if (over) home(from.current); else if (paused) { setPaused(false); game.resume(); } else game.pause(); } else if (scr !== 'home') go('home'); }; document.addEventListener('appback', f); return () => document.removeEventListener('appback', f); });
  const run = (f: () => Promise<void>) => { if (scr !== 'play') from.current = scr; again.current = () => run(f); setOver(null); setPaused(false); go('play'); void f().catch(e => { console.error(e); setNote('That did not load. Try again.'); home(); }); };
  const route = (id: string) => run(() => game.startRoute(id)), race = (l: number) => { save.level = l; store(); run(() => game.startRace(l)); }, tide = () => run(() => game.startTide()), lesson = () => run(() => game.startLesson());
  const next = over?.k === 'route' ? ROUTES[ROUTES.findIndex(r => r.id === over.id) + 1] : undefined;
  const retry = () => { if (game.mode === 'route') { setOver(null); setPaused(false); if (game.paused) game.resume(); game.restart(); } else again.current(); };

  let view = null;
  if (scr === 'home') view = <Home go={go} lesson={lesson} tide={tide} />;
  else if (scr === 'routes') view = <Routes at={spot} set={setSpot} back={() => go('home')} play={route} />;
  else if (scr === 'race') view = <section class="scr"><Head title="Race" back={() => go('home')} /><main><p class="say">Two identical walls, side by side. First to hit the bell wins.</p><div class="list">{RIVALS.map((r, i) => <button key={i} onClick={tap(() => race(i), 1)}><Medal n={save.race[i] ? 1 : 0} /><b>{r.name}</b><span>{save.race[i] ? secs(save.race[i]) : ''}</span><small>{save.race[i] ? 'Beaten. That is your best time' : ['Stops to look at every hold', 'Steady, with few mistakes', 'Hardly pauses', 'Never lets up'][i]}</small></button>)}</div></main></section>;
  else if (scr === 'who') view = <section class="scr"><Head title="Climber" back={() => go('home')} /><main><p class="say">They all climb the same. Pick whoever you like.</p><div class="stars" role="radiogroup" aria-label="Climbers">{STARS.map(s => <button key={s.id} role="radio" aria-checked={s.id === save.me} class={s.id === save.me ? 'on' : ''} onClick={tap(() => { save.me = s.id; store(); redraw(); game.dress(); })}><i style={{ background: s.kit.shirt }} /><b>{s.name}</b><small>{s.line}</small></button>)}</div></main></section>;
  else if (scr === 'set') view = <Settings game={game} back={() => go('home')} redraw={redraw} />;
  return <>
    {!load && view}
    {scr === 'play' && paused && !over && <div class="veil"><div class="box pause" role="dialog" aria-label="Paused"><h2>Paused</h2><Btn kind="go" on={() => { setPaused(false); game.resume(); }}>Carry on</Btn>{game.mode !== 'lesson' && <Btn on={retry}>Start again</Btn>}<Btn on={() => home(from.current)}>Leave</Btn></div></div>}
    {scr === 'play' && over && !load && <Done over={over} again={retry} next={next && (() => { setSpot(next.place); route(next.id); })} nextName={next?.name} out={() => home(from.current)} routes={() => home('routes')} />}
    {load && <div class={'load' + (load === 'boot' ? ' boot' : '')}><b>CRUX</b>{load === 'boot' ? <p>Loading</p> : <><h2>{load}</h2><p>{tip}</p></>}<i><u /></i></div>}
    {note && <div class="veil" onClick={() => setNote('')}><div class="box" role="alert"><p>{note}</p><Btn kind="go" on={() => setNote('')}>OK</Btn></div></div>}
  </>;
}

function Home(p: { go: (s: Scr) => void; lesson: () => void; tide: () => void }) {
  const done = ROUTES.filter(r => save.best[r.id]).length, it = (f: () => void, t: string, d: string, big = false) => <button class={big ? 'main' : ''} onClick={tap(f, 1)}><b>{t}</b><span>{d}</span></button>;
  return <section class="scr home"><div class="logo"><b>CRUX</b><span>Left stick, right stick, jump.</span></div><nav>{!save.learned && it(p.lesson, 'Learn to climb', 'Two minutes on the practice wall', true)}{it(() => p.go('routes'), 'Routes', done ? `${done} of ${ROUTES.length} climbed` : `${ROUTES.length} climbs in ${PLACES.length} places`, save.learned)}{it(() => p.go('race'), 'Race', 'Side by side to the bell')}{it(p.tide, 'High water', save.tide ? `Best ${save.tide.toFixed(0)} m` : 'The sea is rising. How high can you go?')}{it(() => p.go('who'), 'Climber', star(save.me).name)}{it(() => p.go('set'), 'Settings', 'Controls and sound')}{save.learned && it(p.lesson, 'Practice wall', 'The basics again')}</nav></section>;
}

function Routes(p: { at: PlaceId; set: (id: PlaceId) => void; back: () => void; play: (id: string) => void }) {
  const at = PLACES.find(x => x.id === p.at)!;
  return <section class="scr"><Head title="Routes" back={p.back} /><main><div class="places" role="radiogroup" aria-label="Places">{PLACES.map(x => <button key={x.id} role="radio" aria-checked={x.id === p.at} class={x.id === p.at ? 'on' : ''} style={{ '--ac': x.accent }} onClick={tap(() => p.set(x.id))}><img src={`a/shots/${x.id}.webp`} alt="" /><b>{x.name}</b></button>)}</div><p class="say">{at.blurb}.</p><div class="list">{ROUTES.filter(r => r.place === p.at).map(r => { const b = save.best[r.id], m = b ? medalOf(r, b.t) : 0, want = m === 1 ? 0 : m ? m - 1 : 3; return <button key={r.id} onClick={tap(() => p.play(r.id), 1)}><Medal n={m} /><b>{r.name}</b><span>{b ? secs(b.t) : ''}</span><em>{r.grade}</em><small>{r.line}{b && want ? ` ${medalName[want]} is ${r.medals[want - 1]} s.` : ''}</small></button>; })}</div></main></section>;
}

function Settings({ game, back, redraw }: { game: Game; back: () => void; redraw: () => void }) {
  const s = save.set, set = (o: Partial<typeof s>) => { Object.assign(s, o); store(); game.settings(); redraw(); }, [sure, ask] = useState(false);
  return <section class="scr"><Head title="Settings" back={back} /><main class="form"><Slide label="Effects" v={s.fx} set={v => set({ fx: v })} /><Slide label="Wind and sea" v={s.around} set={v => set({ around: v })} /><Slide label="Menu music" v={s.music} set={v => set({ music: v })} /><Switch label="Vibration" v={s.buzz} set={v => set({ buzz: v })} /><Slide label="Stick size" min={0.8} max={1.25} v={s.size} set={v => set({ size: v })} /><Switch label="Jump on the left" note="When the phone is on its side" v={s.left} set={v => set({ left: v })} /><Slide label="Camera speed" min={0.4} max={2} v={s.sens} set={v => set({ sens: v })} /><Switch label="Hand rings" note="Show the hold each hand would grip" v={s.aim} set={v => set({ aim: v })} /><Switch label="Button hints" note="Name what each button does right now" v={s.hints} set={v => set({ hints: v })} /><Switch label="Ghost" note="Your best climb, climbing beside you" v={s.ghost} set={v => set({ ghost: v })} /><Seg label="Picture" of={[['auto', 'Auto'], ['high', 'High'], ['low', 'Low']] as ['auto' | 'high' | 'low', string][]} v={s.fine} set={v => set({ fine: v })} /><h3>Keyboard and mouse</h3><p class="dim">WASD moves your left hand and walks, the arrow keys move your right hand. Let go to grip. With a mouse, hold the left or right button and drag. Space jumps, Shift drops, Escape pauses. On a gamepad each stick is a hand, and any shoulder button jumps.</p><div class="row"><label>Start over<small>Forget every time and medal</small></label><Btn kind={sure ? 'bad' : ''} on={() => { if (!sure) { ask(true); return; } const f = fresh(); Object.assign(save, { best: f.best, tide: 0, race: {}, learned: false, stats: f.stats }); store(); ask(false); redraw(); }}>{sure ? 'Yes, wipe it' : 'Wipe'}</Btn></div></main></section>;
}

function Done(p: { over: Over; again: () => void; next?: () => void; nextName?: string; out: () => void; routes: () => void }) {
  const o = p.over; let title = '', body = null, go = null;
  if (o.k === 'route') { const r = routeById(o.id), want = o.medal === 1 ? 0 : o.medal ? o.medal - 1 : 3; title = r.name; body = <><div class="time"><Medal n={o.medal} /><b>{secs(o.t)}</b></div><p class={o.isBest ? 'good' : 'dim'}>{o.isBest ? 'Your best time' : `Your best is ${secs(o.best)}`}</p><p class="dim">{o.falls ? `${o.falls} ${o.falls === 1 ? 'fall' : 'falls'}. ` : 'No falls. '}{want ? `${medalName[want]} is ${r.medals[want - 1]} s.` : 'Nothing left to win here but time.'}</p></>; go = <><Btn on={p.out}>Leave</Btn><Btn kind={p.next ? '' : 'go'} on={p.again}>Again</Btn>{p.next && <Btn kind="go" on={p.next}>Next route</Btn>}</>; }
  else if (o.k === 'race') { title = o.won ? 'You win' : 'Beaten'; body = <><div class="time"><b>{o.t ? secs(o.t) : 'No time'}</b></div><p class="dim">{o.them ? `They took ${secs(o.them)}.` : 'They were still climbing.'}{o.best ? ` Your best is ${secs(o.best)}.` : ''}</p></>; go = <><Btn on={p.out}>Leave</Btn><Btn kind="go" on={p.again}>Again</Btn></>; }
  else if (o.k === 'tide') { title = 'High water'; body = <><div class="time"><b>{o.m.toFixed(0)} m</b></div><p class={o.isBest ? 'good' : 'dim'}>{o.isBest ? 'Your highest yet' : o.best >= 1 ? `Your best is ${o.best.toFixed(0)} m` : 'Get on the rock before the water does.'}</p></>; go = <><Btn on={p.out}>Leave</Btn><Btn kind="go" on={p.again}>Again</Btn></>; }
  else { title = 'You can climb'; body = <p class="say">Everything else is the same moves on worse holds. Start in the gym.</p>; go = <><Btn on={p.out}>Menu</Btn><Btn kind="go" on={p.routes}>Routes</Btn></>; }
  return <div class="veil end"><div class="box res" role="dialog" aria-label={title}><h2>{title}</h2>{body}<div class="btns">{go}</div></div></div>;
}
