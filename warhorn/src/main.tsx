import '@fontsource/alegreya-sans/500.css'; import '@fontsource/alegreya-sans/700.css'; import '@fontsource/alegreya-sans/800.css'; import '@fontsource-variable/grenze-gotisch/index.css';
import './ui/style.css'; import './ui/press';
import { App as Cap } from '@capacitor/app';
import { render } from 'preact';
import { Game } from './app/game';
import { App } from './ui/App';
(window as any).__errs = []; addEventListener('error', e => (window as any).__errs.push(e.message)); addEventListener('unhandledrejection', e => (window as any).__errs.push(String(e.reason?.message ?? e.reason)));
const dead = (e: any) => { document.body.insertAdjacentHTML('beforeend', `<p class="dead">The game could not start on this phone.<br>${String(e?.message ?? e).replace(/</g, '&lt;')}</p>`); };
try {
  const game = new Game(document.getElementById('c') as HTMLCanvasElement, document.getElementById('play')!); (window as any).__game = game;
  render(<App game={game} />, document.getElementById('ui')!); void Cap.addListener('backButton', () => document.dispatchEvent(new Event('appback'))).catch(() => 0); void game.boot().catch(dead);
} catch (e) { dead(e); }
