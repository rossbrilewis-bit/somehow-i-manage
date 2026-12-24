// Ten climbers. They all climb the same, so pick whoever you like the look of.
import type { Kit } from '../gfx/athlete';
export interface Star { id: string; name: string; line: string; kit: Kit }
export const STARS: Star[] = [
  { id: 'mia', name: 'Mia Santos', line: 'Reads a wall like a map.', kit: { shirt: '#16a3a0', legs: '#1f242c', shoes: '#f3c33c', trim: '#f5e9c8', style: 0 } },
  { id: 'kai', name: 'Kai Tanaka', line: 'Never in a hurry, never stuck.', kit: { shirt: '#6a3fc4', legs: '#2a2b33', shoes: '#ff6a2b', trim: '#ffffff', style: 4 } },
  { id: 'leo', name: 'Leo Marsh', line: 'Jumps first, looks after.', kit: { shirt: '#e8452c', legs: '#23303a', shoes: '#f4f4f4', trim: '#ffffff', style: 1 } },
  { id: 'isla', name: 'Isla Winter', line: 'Happiest with nothing under her feet.', kit: { shirt: '#c7e23b', legs: '#20262b', shoes: '#22b8e6', trim: '#20262b', style: 6 } },
  { id: 'dre', name: 'Dre Okoro', line: 'Skips holds other people need.', kit: { shirt: '#f0b41c', legs: '#2b3440', shoes: '#e8452c', trim: '#17181c', style: 2 } },
  { id: 'juno', name: 'Juno Hale', line: 'Up the wall in a sprint.', kit: { shirt: '#ff5fa2', legs: '#1c2430', shoes: '#ffd23c', trim: '#1c1c24', style: 6 } },
  { id: 'finn', name: 'Finn Adair', line: 'Long arms, longer reach.', kit: { shirt: '#f2f2ee', legs: '#214a86', shoes: '#e8452c', trim: '#214a86', style: 2 } },
  { id: 'theo', name: 'Theo Grant', line: 'Grew up on wet granite.', kit: { shirt: '#9c2734', legs: '#3a3a36', shoes: '#efe6d0', trim: '#efe6d0', style: 5 } },
  { id: 'zane', name: 'Zane Cole', line: 'Treats a rope as a suggestion.', kit: { shirt: '#1b6fd8', legs: '#1b2533', shoes: '#ffb13b', trim: '#ffffff', style: 1 } },
  { id: 'axel', name: 'Axel Berg', line: 'Crushes small holds for breakfast.', kit: { shirt: '#2a2f38', legs: '#5a6470', shoes: '#ff5a1f', trim: '#ff5a1f', style: 3 } },
];
export const star = (id: string) => STARS.find(s => s.id === id) || STARS[0];
export const RIVALS = [{ name: 'Beginner', pause: 0.62, doubt: 0.4 }, { name: 'Regular', pause: 0.36, doubt: 0.25 }, { name: 'Strong', pause: 0.18, doubt: 0.12 }, { name: 'World class', pause: 0.05, doubt: 0.04 }];
