import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 개발 중에는 /api, /socket.io 요청을 게임 서버(3000)로 넘긴다.
export default defineConfig({
  plugins: [react()],
  server: {
    fs: { allow: ['..'] }, // ../shared 사용
    proxy: {
      '/api': 'http://localhost:3000',
      '/socket.io': { target: 'http://localhost:3000', ws: true },
    },
  },
})
