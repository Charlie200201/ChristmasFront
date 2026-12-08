import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  // GitHub Pages 项目页部署在 /仓库名/ 子路径下，使用相对路径最稳。
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
})
