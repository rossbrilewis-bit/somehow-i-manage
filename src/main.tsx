import { render } from 'preact';
import { App } from './ui/app';
import { ui, route, back } from './ui/store';
import { save } from './ui/game';
import './ui/styles.css';
import './ui/press';

ui.stack = [{ name: 'start' }];
render(<App />, document.getElementById('app')!);

// Ask the browser to keep our saves (IndexedDB) even under storage pressure.
try { (navigator as any).storage?.persist?.(); } catch { /* ignore */ }

// ---- Platform glue -------------------------------------------------------
const cap = (window as any).Capacitor;
const inMatch = () => route()?.name === 'match';

// Autosave quietly whenever the app is backgrounded (phone lock, app switch, window hidden).
document.addEventListener('visibilitychange', () => {
  if (document.hidden && ui.inGame && !inMatch()) save(true);
});

// Android hardware back button: step back through screens instead of closing the game.
const capApp = cap?.Plugins?.App;
if (capApp) {
  capApp.addListener('backButton', () => {
    if (ui.stack.length > 1 && !inMatch()) back();
    else capApp.minimizeApp();
  });
}

// Offline cache when served over https (GitHub Pages / installed web app). Not needed inside the native shells.
if ('serviceWorker' in navigator && location.protocol === 'https:' && !cap) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* offline cache is optional */ });
}
