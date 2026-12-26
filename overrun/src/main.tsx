import '@fontsource-variable/archivo';
import './ui/style.css';
import './ui/press';
import { App as Cap } from '@capacitor/app';
import { render } from 'preact';
import { Game } from './app/game';
import { App } from './ui/App';
const w = window as any; w.__errs = []; addEventListener('error', e => w.__errs.push(e.message)); addEventListener('unhandledrejection', e => w.__errs.push(String(e.reason?.message ?? e.reason)));
const dead = (e: unknown) => document.body.insertAdjacentHTML('beforeend', `<p class="dead">The game could not start on this phone.<br>${String((e as Error)?.message ?? e).replace(/</g, '&lt;')}</p>`);
try {
  const G = new Game(document.getElementById('c') as HTMLCanvasElement, document.getElementById('play')!); w.game = G;
  render(<App game={G} />, document.getElementById('ui')!);
  void Cap.addListener('backButton', () => document.dispatchEvent(new Event('appback'))).catch(() => 0);
  // In Chrome the phone's Back would leave the page: keep one step in hand and hand it to the game
  if (!w.Capacitor?.isNativePlatform?.()) { history.replaceState(0, ''); addEventListener('pointerdown', () => { if (history.state !== 1) history.pushState(1, ''); }, { capture: true }); addEventListener('popstate', () => { if (history.state !== 1) document.dispatchEvent(new Event('appback')); }); }
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !w.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register('./sw.js').catch(() => 0);
} catch (e) { dead(e); }
