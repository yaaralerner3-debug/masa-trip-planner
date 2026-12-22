import { defineConfig } from 'vitest/config';

// Only the previous app's tests. The new app in big-trip/ runs its own.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } });
