import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['shared/**/*.test.js', 'CodeAlpha_*/client/src/**/*.test.js'],
  },
});
