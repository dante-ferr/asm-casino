import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Relative base: the same build works at /asm-casino/ and on any local server.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()], worker: { format: 'es' }, test: { testTimeout: 60_000 } });
