// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';

// https://astro.build/config
export default defineConfig({
  integrations: [react()],
  // A page starts to load when its link is touched, not when the finger lifts.
  prefetch: { prefetchAll: true },
});