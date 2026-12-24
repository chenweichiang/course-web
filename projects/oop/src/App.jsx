import { useState, useEffect } from 'react'
import Hero from './components/Hero'
import Project from './components/Project'
import CreatureBox from './components/CreatureBox'
import FurtherReading from './components/FurtherReading'
import Method from './components/Method'
import WeekPlan from './components/WeekPlan'
import MilestoneGuide from './components/MilestoneGuide'
import Algorithms from './components/Algorithms'
import Sensing from './components/Sensing'
import Cases from './components/Cases'
import AIPolicy from './components/AIPolicy'
import Tools from './components/Tools'
import Setup from './components/Setup'
import Submission from './components/Submission'
import { CASE_GROUPS } from './data'

const CASE_COUNT = CASE_GROUPS.reduce((n, g) => n + g.items.length, 0)

const SECTIONS = [
  { id: 'project', num: '01', navLabel: '期末專案', label: '期末專案：後未來動物園', summary: '整個專案只做一件事：培育沒有人類之後的物種，直到牠開園', Component: Project },
  { id: 'creature', num: '02', navLabel: '想生物', label: '想你的生物：養殖箱', summary: '年代、環境、生存、棲息、繁殖依序想，再想牠會不會遇見同學的生物', Component: CreatureBox },
  { id: 'method', num: '03', navLabel: '方法', label: '進行方法', summary: '研究先行迴圈，每個里程碑都跑同一套：研究、選型、查證、動手驗證', Component: Method },
  { id: 'schedule', num: '04', navLabel: '週進度', label: '每週進度', summary: '每週四上課，16 次從 9/10 到 12/24，每次上課做什麼、下次上課前推進到哪', Component: WeekPlan },
  { id: 'milestones', num: '05', navLabel: '里程碑', label: '里程碑指南', summary: '照著做就能走完的七站，每站都有步驟、完成清單（會記住你的進度）、卡點提醒與延伸閱讀', Component: MilestoneGuide },
  { id: 'algorithms', num: '06', navLabel: '圖鑑', label: '演算法圖鑑', summary: '19 個造物演算法，挑一個複製起手式交給你的 AI，看牠能長出什麼', Component: Algorithms },
  { id: 'sensing', num: '07', navLabel: '感測', label: '感測互動', summary: '臉、手、身體都是棲地的輸入，開源感測工具與訊號設計方法都在這', Component: Sensing },
  { id: 'cases', num: '08', navLabel: '案例', label: '案例庫', summary: `看別人怎麼想像沒有人類的世界與另一種生命，${CASE_COUNT} 個案例分五類，都附官方圖、取得管道與討論題`, Component: Cases },
  { id: 'ai-policy', num: '09', navLabel: 'AI 公約', label: 'AI 公約', summary: '本專案獎勵透明，不獎勵僥倖', Component: AIPolicy },
  { id: 'tools', num: '10', navLabel: '工具', label: '工具配置', summary: 'p5.js 網頁編輯器與上課用的 agy，AI 訂閱是選配', Component: Tools },
  { id: 'setup', num: '11', navLabel: '準備', label: '開工準備', summary: '申請帳號、開 repo 下載到筆電、裝好 agy，另附 Claude Code、Codex 與雲端備援', Component: Setup },
  { id: 'submission', num: '12', navLabel: '繳交', label: '交付方式', summary: 'GitHub 作品集 repo，七個里程碑資料夾，各站截止時間與交付方法都在這裡', Component: Submission },
]

export default function App() {
  const [active, setActive] = useState('')

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id)
      },
      { rootMargin: '-40% 0px -55% 0px' },
    )
    for (const s of SECTIONS) {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    }
    return () => observer.disconnect()
  }, [])

  return (
    <div>
      <nav className="fixed top-0 inset-x-0 z-50 bg-paper/92 backdrop-blur border-b border-neutral-900/80">
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="font-display text-lg whitespace-nowrap tracking-wide">
            物件導向程式設計
          </a>
          <div className="flex items-center gap-1 overflow-x-auto">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`px-2.5 py-1.5 rounded-full text-sm whitespace-nowrap transition-colors ${
                  active === s.id ? 'bg-neutral-900 text-paper' : 'text-neutral-600 hover:bg-neutral-900/8'
                }`}
              >
                {s.navLabel}
              </a>
            ))}
            <a href="gallery/" className="seal-btn ml-2 px-3 py-1 text-sm font-bold whitespace-nowrap">
              動物園 ↗
            </a>
            <a href="works/" className="seal-btn ml-2 px-3 py-1 text-sm font-bold whitespace-nowrap">
              期末作品 ↗
            </a>
          </div>
        </div>
      </nav>

      <main id="top">
        <Hero />
        {SECTIONS.map(({ id, num, label, summary, Component }, i) => (
          <section key={id} id={id} className={`max-w-6xl mx-auto px-5 py-20 ${i > 0 ? 'border-t border-neutral-900/15' : ''}`}>
            <div className="mb-10 flex items-baseline gap-5">
              <div className="font-mono text-sm text-seal shrink-0">{num}</div>
              <div>
                <h2 className="font-display text-3xl sm:text-4xl tracking-wide">{label}</h2>
                <p className="heti text-neutral-500 mt-2 max-w-2xl text-[0.95rem]">{summary}</p>
              </div>
            </div>
            <Component />
            <FurtherReading id={id} />
          </section>
        ))}
      </main>

      {/* 版權頁（colophon） */}
      <footer className="border-t border-neutral-900/80 mt-4">
        <div className="max-w-6xl mx-auto px-5 py-12 text-center">
          <div className="font-display text-lg tracking-widest">物件導向程式設計</div>
          <div className="mt-3 font-mono text-xs text-neutral-500 leading-relaxed">
            授課教師 江振維 · <a href="https://course.interaction.tw/" className="hover:text-neutral-900">course.interaction.tw</a> · <a href="gallery/" className="hover:text-neutral-900">動物園</a> · <a href="works/" className="hover:text-neutral-900">期末作品</a>
          </div>
          <div className="mt-5 mx-auto grid grid-cols-2 w-10 h-10 bg-seal text-paper font-display text-[0.6rem] leading-none place-items-center select-none" aria-hidden="true">
            <span>物</span><span>件</span><span>導</span><span>向</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
