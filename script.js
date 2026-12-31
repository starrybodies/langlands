// The film's script. Times are seconds of film. The pictures run on story time, which stands still while a scene of its own plays.
const REEL = [ // film, story
  [0, 0], [3, 3], [16.9, 3], /* one clock */ [18.5, 5.4], [28.1, 14], [39.2, 21.6], [46.4, 29], [61.2, 44.65], [72, 44.65], /* turning the glass */ [81.4, 50.6], [85.5, 53], [97.4, 65], [118.9, 65], /* two roads */
  [132, 80.2], [142.4, 80.2], /* the letter */ [154.2, 85], [155.8, 86.3], [160.8, 88.8], [162.9, 90.9], [173, 101], [180, 104]];
export const END = 180, BOOM = 90.9, AFTER = 101; // BOOM and AFTER are story time: the sky catches; the sky is yours

const pace = REEL.map(([, t], i) => { if (!i || i === REEL.length - 1) return 0; const a = (t - REEL[i - 1][1]) / (REEL[i][0] - REEL[i - 1][0]), b = (REEL[i + 1][1] - t) / (REEL[i + 1][0] - REEL[i][0]); return a * b > 0 ? 2 * a * b / (a + b) : 0 });
export function story(s) { // a smooth climb through the points, never overshooting
  if (s <= 0) return 0; if (s >= END) return REEL.at(-1)[1]; let i = 0; while (s > REEL[i + 1][0]) i++;
  const [s0, t0] = REEL[i], [s1, t1] = REEL[i + 1], h = s1 - s0, k = (s - s0) / h, k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * t0 + (k3 - 2 * k2 + k) * h * pace[i] + (3 * k2 - 2 * k3) * t1 + (k3 - k2) * h * pace[i + 1];
}

export const CHAPTERS = [['Count', 0], ['Waves', 28.2], ['Window', 46.5], ['Break', 81.5], ['Ask', 97.6], ['Sky', 119.1], ['Yours', 176.2]];

// ---------- scenes that run on film time ----------
export const TRIES = [[5.8, 2, true], [12.4, 0], [13.4, 1], [14.4, 3], [15.6, 4]]; // start, the hour tried, slowly?
export const MOVES = [[64.1, 66.7, 'turn'], [67.5, 70.3, 'roll']]; // from, to, how the glass is moved
export const ASKS = [[104.1, 59, 2.4], [108, 1013, 1.9], [111.8, 1000033, 3.5]]; // start, prime, seconds the equation needs
export const PLACE = { clock: [0, 18.1], guess: [18.5, 24], sum: [39.2, 46.4], pane: [53.4, 81.4], hair: [71.9, 76.4], spoil: [81.4, 97], ask: [97.6, 118.9], letter: [137, 142.6], years: [142.4, 154.2], yours: [176.2, 1e9] };
export const LIE = 85.5, HEALED = 95.2, LOCK = 61; // one count is changed; the glass is whole again after it; every prime is in

const YEARS = [[142.4, 1967], [143.8, 1981], [146, 1981.9], [146.7, 1989], [148.7, 1989.9], [149.3, 1994], [151.8, 1994.9], [153.8, 2026.5]];
export const yearAt = s => { if (s <= YEARS[0][0]) return 1967; for (let i = 1; i < YEARS.length; i++) if (s < YEARS[i][0]) { const [a, y] = YEARS[i - 1], [b, z] = YEARS[i]; return y + (z - y) * (s - a) / (b - a) } return 2026 };
export const MILESTONES = [[1981, 'every equation that starts with x<sup>4</sup>'], [1989, 'every equation like x<sup>7</sup> = 2'], [1994, 'Andrew Wiles finds waves for another kind of equation, and Fermat’s Last Theorem falls']];

// ---------- words ----------
export const sup = s => s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, d => `<sup>${[...d].map(c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')}</sup>`); // the fonts have no raised digits of their own
const nb = s => s.replace(/ (?=[=+] )|(?<=[=+]) /g, '\u00a0'); // equations stay on one line
export const CAPS = [
  [.6, 5.3, 'Here is an equation, x³ = x + 1, and a clock with five hours.'],
  [5.5, 12.1, 'Try x = 2. Then x³ is 8, and 8 hours round the clock lands on 3. So does x + 1. It works.'],
  [12.3, 16.9, 'No other hour works. On this clock the equation has one solution.'],
  [17.9, 22.9, 'Now count on a clock for every prime number. All other clocks follow from these.'],
  [23.2, 27.9, 'The counts jump about. Can you guess the next one?'],
  [28.8, 33.1, 'There is a pattern. To see it, give every clock a wave.'],
  [33.3, 39, 'The average count is one. The further a count is from one, the stronger its wave.'],
  [39.5, 45.8, 'Add them up. The low note under this film is the sound of x³ = x + 1.'],
  [47.2, 52.6, 'Paint that sum onto a disc, and it becomes a stained-glass window.'],
  [53, 60.4, 'The glass stays loose until its bottom half matches its top half. Every prime brings them closer.'],
  [61.2, 63.5, 'With every prime in, it locks.'],
  [63.8, 67.1, 'Turn it upside down, and nothing changes.'],
  [67.3, 72.1, 'Roll it round the dark eye at the top, and it lands on itself.'],
  [72.4, 76.6, 'Each filament is one solution, on one clock. They follow no visible order.'],
  [76.8, 81.3, 'The glass is the wave they add up to. It has endlessly many symmetries.'],
  [81.9, 86.5, 'Now tell one lie. Say the clock with 5 hours has three solutions, not one.'],
  [86.8, 91.6, 'One wrong count, and the halves no longer match. The glass comes apart.'],
  [91.9, 97.2, 'Only the true counts hold it together.'],
  [98, 102.9, 'A second recipe makes the same wave, without the equation and without a single clock.'],
  [103.1, 107.7, 'Ask them both about the clock with 59 hours, the one you had to guess.'],
  [107.9, 111.4, 'Ask about 1,013.'],
  [111.6, 115.6, 'Ask about 1,000,033. The clock has a million hours to try.'],
  [115.8, 118.9, 'The wave knew after 341 steps.'],
  [120.7, 126, 'This equation is not special. Others have waves too, each with a window of its own.'],
  [126.2, 131.6, 'Every star around them is another equation. Only the lit ones were known to have a wave.'],
  [132, 137.4, 'In January 1967 Robert Langlands, aged 30, wrote a letter asking whether every equation has a wave.'],
  [143, 153.6, 'Proofs came slowly. Most of the sky stayed dark.'],
  [169.4, 176, 'Every equation has a wave. What is hard to count on one side can be read off on the other.']].map(([a, b, s]) => [a, b, nb(s)]);
export const BIG = [ // the few words that get the whole screen
  [137.7, 142.1, '“I am sure you have a waste basket handy.”<small>from the note he sent with the letter</small>', 'quote'],
  [155.8, 161, '29 December 2026<small>A proof appears: eighteen million lines, checked by computer, signed by no one.</small>', 'date'],
  [164.05, 168, 'All of them.', 'all']];
export const STILLS = [...[...CAPS, ...BIG].map(c => c[1] - .4).sort((a, b) => a - b), END]; // one picture for every line, for people who prefer no motion
