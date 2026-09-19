import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/register': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/login': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/google-auth': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/google-login': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/forgot-password': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/profile': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/routine': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/product': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/skinlog': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/photo': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/analytics': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/appointment': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/prescription': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/message': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/admin': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/notifications': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true
      }
    }
  }
});
