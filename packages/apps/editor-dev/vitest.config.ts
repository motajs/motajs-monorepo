import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    maxWorkers: '50%',
    // 集成测试会启动真实编辑器宿主，单用例耗时常达数秒，Vitest 默认的 5 秒不够用
    testTimeout: 15000,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/__tests__/mapPolyfill.ts'],
  },
});
