// Builds the Custom UI page into ./build, which manifest.yml serves as the
// "main" resource. `base: './'` because Forge serves the files from a
// relative path inside Jira's iframe.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'build', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
});
