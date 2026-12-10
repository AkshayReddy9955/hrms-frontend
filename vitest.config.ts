import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Unit tests for the pure helpers (search matching, CSV/Excel export). Run
// with `npm test`; the DOM-based ones use jsdom, the file-format ones opt into
// the plain Node environment with a `@vitest-environment node` comment.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
})
