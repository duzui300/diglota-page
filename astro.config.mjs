import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://duzui300.github.io',
  base: '/diglota-page',
  integrations: [react()],
  output: 'static',
});
