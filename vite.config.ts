/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Core React runtime — changes least often, cached longest
          'vendor-react': ['react', 'react-dom'],
          // Router
          'vendor-router': ['react-router-dom'],
          // Data fetching
          'vendor-query': ['@tanstack/react-query'],
          // Supabase client (large; seldom changes)
          'vendor-supabase': ['@supabase/supabase-js'],
          // Icons (many small files; bundle together)
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },

  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/test/**/*.test.{ts,tsx}'],
    css: true,
  },
});
