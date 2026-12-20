import { W, fmtDay } from '../engine/util';
import { userFixtureToday } from '../engine/season';
import { ui, useStore, route, back, tab, nav } from './store';
import { continueGame } from './game';
import { Start, NewGame } from './screens/start';
import { Home, Inbox, MsgView, NewsScreen } from './screens/home';
import { Squad, PlayerView } from './screens/squad';
import { Tactics } from './screens/tactics';
import { PreMatch, LiveMatch, PostMatch } from './screens/match';
import { Comps, CompView, Fixtures } from './screens/comps';
import { Transfers, Scouting } from './screens/transfers';
import { ClubScreen, ClubInfo, Training } from './screens/club';
import { YouthCentre } from './screens/youth';
import { ManagerScreen, Jobs } from './screens/manager';
import { World } from './screens/world';
import { SettingsScreen, More } from './screens/settings';

const TITLES: Record<string, string> = {
  home: 'Home', inbox: 'Inbox', msg: 'Message', news: 'News', squad: 'Squad', player: 'Player', tactics: 'Tactics', prematch: 'Match preview', match: 'Match', postmatch: 'Match report',
  comps: 'Competitions', comp: 'Competition', fixtures: 'Fixtures', transfers: 'Transfers', scouting: 'Scouting', club: 'Club', clubinfo: 'Club', training: 'Training', youth: 'Youth centre',
  manager: 'Manager', jobs: 'Jobs', world: 'World football', settings: 'Settings', more: 'More',
};
const NAV: [string, string, string][] = [['home', '🏠', 'Home'], ['squad', '👥', 'Squad'], ['tactics', '📋', 'Tactics'], ['comps', '🏆', 'Comps'], ['transfers', '💱', 'Transfers'], ['more', '☰', 'More']];

function Screen() {
  const r = route();
  const p = r.p;
  switch (r.name) {
    case 'home': return <Home />;
    case 'inbox': return <Inbox />;
    case 'msg': return <MsgView id={p} />;
    case 'news': return <NewsScreen />;
    case 'squad': return <Squad tab0={p} />;
    case 'player': return <PlayerView id={p} key={p} />;
    case 'tactics': return <Tactics clubId={p} />;
    case 'prematch': return <PreMatch fid={p} key={p} />;
    case 'match': return <LiveMatch fid={p.fid} speed={p.speed} />;
    case 'postmatch': return <PostMatch fid={p} key={p} />;
    case 'comps': return <Comps />;
    case 'comp': return <CompView id={p} key={p} />;
    case 'fixtures': return <Fixtures />;
    case 'transfers': return <Transfers tab0={p} />;
    case 'scouting': return <Scouting />;
    case 'club': return <ClubScreen tab0={p} />;
    case 'clubinfo': return <ClubInfo id={p} key={p} />;
    case 'training': return <Training />;
    case 'youth': return <YouthCentre />;
    case 'manager': return <ManagerScreen />;
    case 'jobs': return <div class="main"><Jobs /></div>;
    case 'world': return <World />;
    case 'settings': return <SettingsScreen />;
    case 'more': return <More />;
  }
  return <Home />;
}

export function App() {
  useStore();
  const r = route();
  if (!ui.inGame) {
    return <>
      {r.name === 'newgame' ? <NewGame /> : <Start />}
      {ui.busy && <div class="busy"><div class="spin" /><div>{ui.busy}</div></div>}
      {ui.toast && <div class="toast" style={{ bottom: '20px' }}>{ui.toast}</div>}
    </>;
  }
  const g = W.g;
  const inMatch = r.name === 'match';
  const matchToday = !!userFixtureToday();
  const unread = g.inbox.filter(m => !m.read).length;
  const root = NAV.find(n => n[0] === ui.stack[0]?.name)?.[0];
  return <>
    <div class="hdr">
      {ui.stack.length > 1 && !inMatch ? <button class="back" onClick={back}>‹</button> : null}
      <div class="ttl"><b>{TITLES[r.name] ?? ''}</b><small>{fmtDay(g.day)}</small></div>
      {!inMatch && <button class="back" style={{ position: 'relative' }} onClick={() => tab('inbox')}>✉️{unread > 0 && <span class="dot" style={{ position: 'absolute', top: '-4px', right: '-4px', background: 'var(--bad)', color: '#fff', fontSize: '10px', borderRadius: '9px', minWidth: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>{unread > 99 ? '99+' : unread}</span>}</button>}
      {!inMatch && <button class={`cont${matchToday ? ' match' : ''}`} onClick={continueGame}>{matchToday ? 'Match day ›' : 'Continue ›'}</button>}
    </div>
    <Screen />
    {!inMatch && <nav class="nav">{NAV.map(([id, ic, l]) => <button class={root === id ? 'on' : ''} onClick={() => tab(id)}><span class="ic">{ic}</span>{l}{id === 'home' && unread > 0 ? null : null}</button>)}</nav>}
    {ui.busy && <div class="busy"><div class="spin" /><div>{ui.busy}</div></div>}
    {ui.toast && <div class="toast">{ui.toast}</div>}
  </>;
}
export { nav };
