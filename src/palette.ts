/** Five hammer-tip zones, five stripes. Every view uses these colours for the same keys. */
export const ZONES = ['#d8452f', '#f0842f', '#f2bf4a', '#45b3a2', '#6f9be8'];
export const TIPS = ['30 durometer', '50 durometer', '70 durometer', '90 durometer', 'Wrapped wood'];
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const noteName = (m: number) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
