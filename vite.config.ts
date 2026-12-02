/// <reference types="vitest/config" />
import { defineConfig } from 'vite';

// GitHub Pages serves project sites at /<repo>/ — see ADR-0006.
export default defineConfig({
  base: '/job-search-harness/',
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
