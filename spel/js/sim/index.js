// The simulation as the rest of the game knows it. See _verktyg/spel/KONTRAKT.md.
import { cmd as play } from './game.js';
import { buy, endReport, nextYear, undoBuy } from './year.js';

export { newGame, advance } from './game.js';
export { see } from './see.js';
export { save } from './save.js';
export const cmd = { ...play, buy, undoBuy, endReport, nextYear };
