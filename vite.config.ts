import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const path = id.replace(/\\/g, '/');
          if (path.includes('/three/build/three.core.js')) return 'three-core';
          if (path.includes('/three/build/three.module.js')) return 'three-renderer';
          if (path.includes('/node_modules/n8ao/') || path.includes('/node_modules/postprocessing/') || path.includes('/node_modules/@react-three/postprocessing/')) return 'postprocessing';
          if (path.includes('/node_modules/@react-three/drei/')) return 'three-helpers';
          if (path.includes('/node_modules/@react-three/fiber/')) return 'react-three-fiber';
          if (path.includes('/node_modules/react-dom/') || path.includes('/node_modules/react/') || path.includes('/node_modules/scheduler/')) return 'react-vendor';
        }
      }
    }
  },
  server: {
    port: 5173,
    open: false
  }
});
