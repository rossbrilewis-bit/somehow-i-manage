import { Capacitor, registerPlugin } from '@capacitor/core';
type Off = { remove: () => void };
/** What the phone's native side offers (native/android/LanPlugin.java). Browsers cannot open sockets like this, so there it is absent. */
export interface LanApi {
  address(): Promise<{ ip: string }>; host(o: { info: string }): Promise<{ ip: string; port: number }>; join(o: { ip: string; port: number }): Promise<{ id: number }>;
  setInfo(o: { info: string }): Promise<void>; scan(): Promise<void>; stopScan(): Promise<void>; stop(): Promise<void>; kick(o: { id: number }): Promise<void>; send(o: { to: number; data: string; fast: boolean }): unknown;
  addListener(ev: 'open' | 'close' | 'msg' | 'found', fn: (d: any) => void): Promise<Off> | Off;
}
let api: LanApi | null = null;
/** null where WiFi play is not possible. Tests plug real sockets in through window.__lan. */
export const lan = (): LanApi | null => (api ??= (window as any).__lan ?? (Capacitor.isNativePlatform() ? registerPlugin<LanApi>('Lan') : null));
export const PORT = 47930;
