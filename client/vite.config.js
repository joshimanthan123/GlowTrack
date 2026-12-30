import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const target = env.VITE_API_TARGET || 'http://127.0.0.1:5000';
  const api = { target, changeOrigin: true };
  // These prefixes also match React pages such as /products, /photos and /admin/users.
  const shared = {
    ...api,
    bypass(req) {
      if (req.method === 'GET' && req.headers.accept?.includes('text/html')) {
        return '/index.html';
      }
    }
  };

  return {
    plugins: [react()],
    server: {
      port: 5173,
      headers: {
        'Referrer-Policy': 'no-referrer-when-downgrade',
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups'
      },
      proxy: {
        '/register': shared,
        '/login': shared,
        '/logout': api,
        '/google-auth': api,
        '/google-login': api,
        '/forgot-password': api,
        '/reset-password': api,
        '/profile': shared,
        '/routine': shared,
        '/product': shared,
        '/skinlog': api,
        '/photo': shared,
        '/analytics': shared,
        '/appointment': api,
        '/prescription': api,
        '/message': api,
        '/admin': shared,
        '/clinic-settings': api,
        '/notifications': api,
        '/pharmacy': shared,
        '/medicine-reminders': shared,
        '/api': api,
        '/uploads': api
      }
    }
  };
});
