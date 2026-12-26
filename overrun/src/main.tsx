import '@fontsource-variable/archivo';
import './ui/style.css';
import './ui/press';
import { Game } from './app/game';
const G = new Game(document.getElementById('c') as HTMLCanvasElement, document.getElementById('play')!); (window as any).game = G;
