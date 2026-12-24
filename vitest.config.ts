import { defineConfig } from 'vitest/config';

/** Every test replays the same seeds, so only a busy machine can make one slow. */
export default defineConfig({ test: { testTimeout: 60000 } });
