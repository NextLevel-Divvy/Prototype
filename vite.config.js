import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
const at = f => fileURLToPath(new URL('./src/' + f, import.meta.url))

// base가 상대 경로라서 Vercel과 GitHub Pages(/divvy/) 어디에 올려도 동작합니다.
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react()],
  // npm run build -- --mode demo : 서버 없이 눌러보는 테스트 버전
  resolve: { alias: mode === 'demo' ? [{ find: /^\.\/api$/, replacement: at('demo.js') }] : [{ find: /^\.\/demobar$/, replacement: at('nobar.js') }] },
}))
