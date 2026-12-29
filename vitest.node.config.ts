import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

// 纯逻辑/后端集成测试使用 Node 环境，不依赖 jsdom
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
})
