import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Used when VITE_API_BASE_URL is not set, e.g. when testing from a phone on the LAN.
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:3001' },
  },
  build: { outDir: 'dist', assetsDir: 'build', emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
