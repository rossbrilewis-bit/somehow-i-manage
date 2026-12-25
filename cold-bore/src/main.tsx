import './ui/style.css'; import './ui/menu.css'; import './ui/press'; import { render } from 'preact'; import { Stage } from './game/stage'; import { Hud } from './ui/hud'; import { initInput } from './input'; import { hush, wake } from './audio'; import { Menu, type App } from './ui/menu'; import { store } from './save';
const st = new Stage(document.getElementById('game') as HTMLCanvasElement), hud = new Hud(); initInput(); addEventListener('pointerdown', wake); addEventListener('keydown', wake);
const app: App = { st, hud, game: null }; if (import.meta.env.DEV) { (window as any).cb = app; }
render(<Menu app={app} />, document.getElementById('menu')!);
document.addEventListener('visibilitychange', () => { hush(document.hidden); if (document.hidden) { store(); app.game?.pause(true); dispatchEvent(new Event('cb-pause')); } });
// a phone may throw away graphics memory while the app is out of sight; start again from the title rather than show black
const cv = document.getElementById('game')!; cv.addEventListener('webglcontextlost', e => { e.preventDefault(); store(); st.play(false); }); cv.addEventListener('webglcontextrestored', () => location.reload());
