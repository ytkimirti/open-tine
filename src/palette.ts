/** Five hammer-tip zones, five stripes. Every view uses these colours for the same keys. */
export const ZONES = ['#d8452f', '#f0842f', '#f2bf4a', '#45b3a2', '#6f9be8'];
/** The left hand and the right one, on white keys and on black keys: far from skin, from each other for any eye, and from the green of the keys you hold yourself. */
export const HANDS = [{ white: '#58baff', black: '#1f4dff' }, { white: '#ffb829', black: '#f8430c' }];
export const TIPS = ['30 durometer', '50 durometer', '70 durometer', '90 durometer', 'Wrapped wood'];
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
