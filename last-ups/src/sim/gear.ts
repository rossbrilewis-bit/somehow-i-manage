// Bats, and what players are good at.
import type { Bat } from './swing';
export const BATS: Bat[] = [
  { id: 'broom', name: 'Broom handle', line: 'Taped at one end. It was in the shed.', pop: 0, barrel: 0, quick: 0.9, price: 0, look: ['#b98a4e', '#2b2b2b', '#b98a4e'] },
  { id: 'ash', name: 'Corner Shop Ash', line: 'An honest bat for honest money.', pop: 0.2, barrel: 0.3, quick: 0.5, price: 150, look: ['#d8b67a', '#7a1f1f', '#d8b67a'] },
  { id: 'tin', name: 'Tin Whistle', line: 'Aluminium. Light, loud, forgiving.', pop: 0.25, barrel: 0.6, quick: 0.7, price: 450, look: ['#c7ced6', '#1f4fa3', '#e8ecf0'] },
  { id: 'hick', name: 'Old Hickory Lane', line: 'Heavy as a gate. When it hits, it hits.', pop: 0.55, barrel: 0.25, quick: 0.1, price: 700, look: ['#6d4322', '#161616', '#8a5a31'] },
  { id: 'maple', name: 'Red Maple 33', line: 'What the regional hitters carry.', pop: 0.5, barrel: 0.5, quick: 0.5, price: 1300, look: ['#9e3b26', '#1a1a1a', '#b9472d'] },
  { id: 'comp', name: 'Longwave', line: 'A barrel like a drainpipe.', pop: 0.4, barrel: 1, quick: 0.6, price: 2200, look: ['#1d2b46', '#f2b632', '#24508f'] },
  { id: 'birch', name: 'Night Birch', line: 'Black, quick and mean.', pop: 0.72, barrel: 0.6, quick: 0.7, price: 3600, look: ['#15161a', '#d8d2c2', '#24262c'] },
  { id: 'crown', name: 'The Long Goodbye', line: 'Balls do not come back.', pop: 1, barrel: 0.75, quick: 0.5, price: 6500, look: ['#e7dcc0', '#0e3b2e', '#c9a14a'] },
];
export const bat = (id: string) => BATS.find(b => b.id === id) ?? BATS[1];
export const HIT_SKILLS = [
  { id: 'power', name: 'Power', line: 'How far it goes.' }, { id: 'contact', name: 'Contact', line: 'A bigger barrel to hit it with.' },
  { id: 'eye', name: 'Eye', line: 'See sooner where the pitch is going.' }, { id: 'speed', name: 'Speed', line: 'Beat the throw.' }] as const;
export const ARM_SKILLS = [
  { id: 'arm', name: 'Arm', line: 'Throw harder.' }, { id: 'control', name: 'Control', line: 'It goes nearer to where you aim.' },
  { id: 'movement', name: 'Movement', line: 'Curves curve more.' }, { id: 'stamina', name: 'Stamina', line: 'Stay fresh for longer.' }] as const;
export type SkillId = (typeof HIT_SKILLS)[number]['id'] | (typeof ARM_SKILLS)[number]['id'];
export type Skills = Record<SkillId, number>;
export const flat = (n: number): Skills => ({ power: n, contact: n, eye: n, speed: n, arm: n, control: n, movement: n, stamina: n });
