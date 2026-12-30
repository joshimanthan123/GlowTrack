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
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/login': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/logout': {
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
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/routine': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/product': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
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
      '/receptionist': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/developer': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/patient': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: () => '/index.html'
      },
      '/clinic-settings': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/notifications': {
        target: 'http://localhost:5000',
        changeOrigin: true
      },
      '/pharmacy': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/medicine-reminders': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        bypass: (req) => {
          if (req.headers.accept && req.headers.accept.includes('text/html')) {
            return '/index.html';
          }
        }
      },
      '/api': {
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
