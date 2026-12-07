import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 5173 is often taken by other local projects, so the demo uses its own port.
  server: { port: 5180, strictPort: false },
});
