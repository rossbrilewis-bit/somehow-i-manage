import '@fontsource/lilita-one/400.css'; import '@fontsource/nunito/600.css'; import '@fontsource/nunito/700.css'; import '@fontsource/nunito/800.css';
import './ui/style.css'; import './ui/press';
import { App as Cap } from '@capacitor/app';
import { render } from 'preact';
import { Game } from './app/game';
import { App } from './ui/App';
(window as any).__errs = []; addEventListener('error', e => (window as any).__errs.push(e.message)); addEventListener('unhandledrejection', e => (window as any).__errs.push(String((e.reason as Error)?.message ?? e.reason))); addEventListener('contextmenu', e => e.preventDefault());
const fail = (e: any) => document.body.insertAdjacentHTML('beforeend', `<p class="dead">The game could not start here.<br>${String(e?.message ?? e).replace(/</g, '&lt;')}</p>`);
try {
  const game = new Game(document.getElementById('c') as HTMLCanvasElement); (window as any).__game = game; render(<App g={game} />, document.getElementById('ui')!);
  void Cap.addListener('backButton', () => { if (!game.back()) { game.hide(true); void Cap.minimizeApp().catch(() => 0); } }).catch(() => 0); void Cap.addListener('appStateChange', s => game.hide(!s.isActive)).catch(() => 0);
  void game.boot().catch(fail);
} catch (e) { fail(e); }
