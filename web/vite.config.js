import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Un único .env en la raíz del repositorio (envDir: '..').
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', '');
  const destino = env.VITE_PROXY_TARGET || 'http://localhost:3100';
  return {
    plugins: [react()],
    envDir: '..',
    server: {
      port: 5174, // 5173 y 3000 los usa otro proyecto en esta máquina
      proxy: { '/api': { target: destino, changeOrigin: true } },
    },
    preview: { proxy: { '/api': { target: destino, changeOrigin: true } } },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.test.{js,jsx}'],
      css: false,
    },
  };
});
