import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'path'

const dirname = import.meta.dirname

// 課程總站 course-web 內的物件導向程式設計課程頁原始碼。
// build 直接輸出到上線路徑 course-web/oop/，
// 網址 = https://course.interaction.tw/oop/
// gallery/ 是第二個入口（作業牆），輸出到 /oop/gallery/；
// 作業牆資料 = public/gallery/students.json（改名單後重 build 即上線）。
// works/ 是第三個入口（期末作品），輸出到 /oop/works/；
// 資料 = public/works/works.json，縮圖 = public/works/thumbs/。
export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/oop/',
  build: {
    outDir: '../../oop',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(dirname, 'index.html'),
        gallery: resolve(dirname, 'gallery/index.html'),
        works: resolve(dirname, 'works/index.html'),
      },
    },
  },
})
