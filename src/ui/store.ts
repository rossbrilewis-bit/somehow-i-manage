// Tiny UI store: route stack, refresh subscription, busy flag, toasts.
import { useEffect, useState } from 'preact/hooks';

export interface Route { name: string; p?: any; y?: number }
type Listener = () => void;
const listeners = new Set<Listener>();
export const ui = {
  stack: [{ name: 'home' }] as Route[],
  busy: '' as string,
  toast: '' as string,
  matchFixture: -1 as number,
  inGame: false,
};
let toastTimer: any;
export function refresh() { for (const l of Array.from(listeners)) l(); }
export function useStore(): number {
  const [, set] = useState(0);
  useEffect(() => { const l = () => set(x => x + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  return 0;
}
export function nav(name: string, p?: any) { const cur = ui.stack[ui.stack.length - 1]; if (cur) cur.y = window.scrollY; ui.stack.push({ name, p }); refresh(); window.scrollTo(0, 0); }
export function tab(name: string, p?: any) { ui.stack = [{ name, p }]; refresh(); window.scrollTo(0, 0); }
/** Go back, returning to where the previous screen was scrolled. */
export function back() { if (ui.stack.length > 1) ui.stack.pop(); refresh(); const y = route()?.y ?? 0; requestAnimationFrame(() => window.scrollTo(0, y)); }
export function route(): Route { return ui.stack[ui.stack.length - 1]; }
export function toast(t: string) { ui.toast = t; refresh(); clearTimeout(toastTimer); toastTimer = setTimeout(() => { ui.toast = ''; refresh(); }, 3200); }
export function busy(label: string, fn: () => void | Promise<void>) {
  ui.busy = label; refresh();
  setTimeout(async () => { try { await fn(); } catch (e: any) { console.error(e); toast('Error: ' + (e?.message ?? e)); } ui.busy = ''; refresh(); }, 30);
}
