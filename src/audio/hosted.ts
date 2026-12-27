/** Whether the page is open inside the plugin, and its line to it. */
type Backend = { emitEvent: (name: string, m: unknown) => void };
export const backend = typeof window === 'undefined' ? undefined : (window as unknown as { __JUCE__?: { backend: Backend } }).__JUCE__?.backend;
export const hosted = !!backend;
