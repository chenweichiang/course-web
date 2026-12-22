import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import AIHint from '../AIHint'

/* ─────────────────────────────────────────
   兩塊板子（學生自購，二選一）
   - Arduino Uno（R3／R4 Minima／R4 WiFi）：5V
   - ESP32-S3（樂鑫官方 ESP32-S3-DevKitC-1）：3.3V，GPIO 編號
   規格、腳位一律照課程的「開發板對照事實表」（每條附官方出處）。
───────────────────────────────────────── */

/* ─────────────────────────────────────────
   SVG: Arduino Uno（R3／R4）腳位示意
   Source: docs.arduino.cc（uno-rev3、uno-r4-minima、uno-r4-wifi）
───────────────────────────────────────── */
function UnoBoard() {
  const pwmPins = [3, 5, 6, 9, 10, 11]
  const digitalPins = [
    { n: 0, sub: 'RX' }, { n: 1, sub: 'TX' }, { n: 2, sub: 'INT' },
    { n: 3, sub: '~INT' }, { n: 4, sub: '' }, { n: 5, sub: '~' },
    { n: 6, sub: '~' }, { n: 7, sub: '' }, { n: 8, sub: '' },
    { n: 9, sub: '~' }, { n: 10, sub: '~ SS' },
    { n: 11, sub: '~ MOSI' }, { n: 12, sub: 'MISO' }, { n: 13, sub: 'SCK LED' },
  ]
  const analogPins = [
    { label: 'A0' }, { label: 'A1' }, { label: 'A2' },
    { label: 'A3' }, { label: 'A4', sub: 'SDA' }, { label: 'A5', sub: 'SCL' },
  ]
  const powerPins = ['IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'VIN']

  const pinSpacing = 22
  const boardLeft = 60, boardTop = 20, boardW = 580, boardH = 340

  return (
    <svg viewBox="0 0 700 380" className="w-full max-w-3xl mx-auto" role="img" aria-label="Arduino Uno 腳位示意圖">
      {/* Board body */}
      <rect x={boardLeft} y={boardTop} width={boardW} height={boardH}
        rx="10" fill="#EBF5EE" stroke="#4A8A5A" strokeWidth="1.5" />

      {/* Board name */}
      <text x={boardLeft + 290} y={boardTop + 40} fill="#3A7A5A" fontSize="11" textAnchor="middle" fontFamily="monospace" fontWeight="bold">Arduino Uno（R3／R4）</text>
      <text x={boardLeft + 290} y={boardTop + 56} fill="#4A8A5A" fontSize="8" textAnchor="middle" fontFamily="monospace">68.6 × 53.4 mm · R3、R4 腳位編號與功能相同</text>

      {/* MCU chip */}
      <rect x={boardLeft + 200} y={boardTop + 110} width={180} height={80}
        rx="4" fill="#F0F0F0" stroke="#AAAAAA" strokeWidth="1.5" />
      <text x={boardLeft + 290} y={boardTop + 138} fill="#444444" fontSize="9" textAnchor="middle" fontFamily="monospace">主控晶片</text>
      <text x={boardLeft + 290} y={boardTop + 155} fill="#666666" fontSize="8" textAnchor="middle" fontFamily="monospace">R3：ATmega328P</text>
      <text x={boardLeft + 290} y={boardTop + 170} fill="#666666" fontSize="8" textAnchor="middle" fontFamily="monospace">R4：RA4M1</text>

      {/* USB connector */}
      <rect x={boardLeft + 70} y={boardTop - 8} width={30} height={18}
        rx="3" fill="#AAAAAA" stroke="#999999" strokeWidth="1" />
      <text x={boardLeft + 85} y={boardTop + 22} fill="#888888" fontSize="7" textAnchor="middle">USB</text>

      {/* ── Left column: Digital pins D0–D13 ── */}
      {digitalPins.map((pin, i) => {
        const y = boardTop + 38 + i * pinSpacing
        const isPwm = pwmPins.includes(pin.n)
        const color = pin.n === 13 ? '#fbbf24' : isPwm ? '#34d399' : '#60a5fa'
        return (
          <g key={pin.n}>
            <line x1={boardLeft} y1={y} x2={boardLeft + 20} y2={y}
              stroke={color} strokeWidth="1" strokeDasharray="3,2" opacity="0.6" />
            <circle cx={boardLeft} cy={y} r="5"
              fill="#EBF5EE" stroke={color} strokeWidth="1.5" />
            <text x={boardLeft - 8} y={y + 4}
              fill={color} fontSize="9.5" textAnchor="end" fontFamily="monospace">
              D{pin.n}
            </text>
            {pin.sub && (
              <text x={boardLeft - 8} y={y + 14}
                fill={color} fontSize="6.5" textAnchor="end" fontFamily="monospace" opacity="0.55">
                {pin.sub}
              </text>
            )}
          </g>
        )
      })}

      {/* ── Right column: Power pins ── */}
      {powerPins.map((label, i) => {
        const y = boardTop + 38 + i * pinSpacing
        const colors = { 'IOREF': '#6b7280', 'RESET': '#ef4444', '3.3V': '#f97316', '5V': '#dc2626', 'GND': '#374151', 'VIN': '#dc2626' }
        const color = colors[label] || '#6b7280'
        return (
          <g key={label + i}>
            <line x1={boardLeft + boardW - 20} y1={y} x2={boardLeft + boardW} y2={y}
              stroke={color} strokeWidth="1" strokeDasharray="3,2" opacity="0.6" />
            <circle cx={boardLeft + boardW} cy={y} r="5"
              fill="#EBF5EE" stroke={color} strokeWidth="1.5" />
            <text x={boardLeft + boardW + 8} y={y + 4}
              fill={color} fontSize="9.5" textAnchor="start" fontFamily="monospace">{label}</text>
          </g>
        )
      })}

      {/* Separator */}
      <line x1={boardLeft + boardW + 2} y1={boardTop + 38 + 7 * pinSpacing - 4}
        x2={boardLeft + boardW + 50} y2={boardTop + 38 + 7 * pinSpacing - 4}
        stroke="#4A8A5A" strokeWidth="0.5" />

      {/* ── Right column: Analog pins A0–A5 ── */}
      {analogPins.map((pin, i) => {
        const y = boardTop + 38 + (7 + i) * pinSpacing + 10
        const color = pin.sub ? '#a78bfa' : '#fb923c'
        return (
          <g key={pin.label}>
            <line x1={boardLeft + boardW - 20} y1={y} x2={boardLeft + boardW} y2={y}
              stroke={color} strokeWidth="1" strokeDasharray="3,2" opacity="0.6" />
            <circle cx={boardLeft + boardW} cy={y} r="5"
              fill="#EBF5EE" stroke={color} strokeWidth="1.5" />
            <text x={boardLeft + boardW + 8} y={y + 4}
              fill={color} fontSize="9.5" textAnchor="start" fontFamily="monospace">{pin.label}</text>
            {pin.sub && (
              <text x={boardLeft + boardW + 8} y={y + 14}
                fill={color} fontSize="6.5" textAnchor="start" fontFamily="monospace" opacity="0.55">{pin.sub}</text>
            )}
          </g>
        )
      })}

      {/* ── 5V GPIO banner ── */}
      <rect x={boardLeft + 60} y={boardTop + boardH - 36} width={320} height={28}
        rx="4" fill="#FEF9C3" stroke="#b45309" strokeWidth="1" />
      <text x={boardLeft + 220} y={boardTop + boardH - 22} fill="#92400E"
        fontSize="9" textAnchor="middle" fontFamily="monospace">
        ⚠ 腳位電壓 5V · 每腳電流 R3 20mA／R4 只有 8mA
      </text>
      <text x={boardLeft + 220} y={boardTop + boardH - 11} fill="#B45309"
        fontSize="7.5" textAnchor="middle">
        LED 串 470Ω；馬達、螺線管、伺服不從腳位供電
      </text>

      {/* Legend */}
      <g transform={`translate(${boardLeft + 450}, ${boardTop + boardH - 36})`}>
        {[
          { color: '#34d399', label: 'PWM (~)' },
          { color: '#60a5fa', label: 'Digital I/O' },
          { color: '#fb923c', label: 'Analog In' },
          { color: '#a78bfa', label: 'I²C' },
        ].map((item, i) => (
          <g key={i} transform={`translate(0, ${i * 12})`}>
            <circle cx="0" cy="0" r="3.5" fill={item.color} opacity="0.8" />
            <text x="7" y="4" fill="#555555" fontSize="7.5">{item.label}</text>
          </g>
        ))}
      </g>
    </svg>
  )
}

/* ─────────────────────────────────────────
   SVG: ESP32-S3-DevKitC-1 示意（不是實際排針位置）
   Source: docs.espressif.com esp32-s3-devkitc-1 user guide v1.1
───────────────────────────────────────── */
function ESP32S3Board() {
  const bx = 90, by = 70, bw = 420, bh = 170
  return (
    <svg viewBox="0 0 700 400" className="w-full max-w-3xl mx-auto" role="img" aria-label="ESP32-S3-DevKitC-1 示意圖">
      {/* Title */}
      <text x={bx + bw / 2} y="24" fill="#3A5A9A" fontSize="11" textAnchor="middle" fontFamily="monospace" fontWeight="bold">ESP32-S3-DevKitC-1（樂鑫官方開發板）</text>
      <text x={bx + bw / 2} y="40" fill="#5A80C6" fontSize="8" textAnchor="middle" fontFamily="monospace">v1.1 外形 62.74 × 25.40 mm · 沒有固定孔 · 示意圖，元件位置不代表實物</text>

      {/* Board body */}
      <rect x={bx} y={by} width={bw} height={bh} rx="6" fill="#EBF0F8" stroke="#4A6A9A" strokeWidth="1.5" />

      {/* Header strips（兩側排針） */}
      <rect x={bx + 20} y={by + 6} width={bw - 40} height={12} rx="2" fill="#DCE4F0" stroke="#8AA0C6" strokeWidth="1" strokeDasharray="2,2" />
      <rect x={bx + 20} y={by + bh - 18} width={bw - 40} height={12} rx="2" fill="#DCE4F0" stroke="#8AA0C6" strokeWidth="1" strokeDasharray="2,2" />
      <text x={bx + 24} y={by - 6} fill="#4A6A9A" fontSize="7.5" fontFamily="monospace">↓ 兩側排針印的是 GPIO 編號（引出 0–21、35–48），實際位置請對照官方接腳圖</text>

      {/* Module + antenna (one end) */}
      <rect x={bx + bw - 150} y={by + 28} width={140} height={bh - 56} rx="4" fill="#F0F0F0" stroke="#AAAAAA" strokeWidth="1.5" />
      <rect x={bx + bw - 50} y={by + 32} width={36} height={bh - 64} rx="2" fill="#E4E4E4" stroke="#BBBBBB" strokeWidth="1" strokeDasharray="3,2" />
      <text x={bx + bw - 32} y={by + bh / 2 + 3} fill="#888888" fontSize="7" textAnchor="middle" fontFamily="monospace">天線</text>
      <text x={bx + bw - 100} y={by + bh / 2 - 6} fill="#444444" fontSize="9" textAnchor="middle" fontFamily="monospace">ESP32-S3</text>
      <text x={bx + bw - 100} y={by + bh / 2 + 8} fill="#666666" fontSize="7" textAnchor="middle" fontFamily="monospace">模組</text>

      {/* Two USB ports (other end) */}
      <rect x={bx - 20} y={by + 40} width={26} height={22} rx="3" fill="#D1FAE5" stroke="#059669" strokeWidth="1.5" />
      <rect x={bx - 20} y={by + bh - 62} width={26} height={22} rx="3" fill="#E5E7EB" stroke="#9CA3AF" strokeWidth="1" />
      <text x={bx + 14} y={by + 50} fill="#047857" fontSize="8.5" fontFamily="monospace" fontWeight="bold">UART</text>
      <text x={bx + 14} y={by + 61} fill="#047857" fontSize="7" fontFamily="monospace">課程插這一個</text>
      <text x={bx + 14} y={by + bh - 52} fill="#6B7280" fontSize="8.5" fontFamily="monospace">USB</text>
      <text x={bx + 14} y={by + bh - 41} fill="#6B7280" fontSize="7" fontFamily="monospace">原生 USB，課程不用</text>

      {/* Buttons */}
      {[['BOOT', by + 44], ['RESET', by + bh - 58]].map(([l, y]) => (
        <g key={l}>
          <rect x={bx + 110} y={y} width={14} height={14} rx="2" fill="#FFFFFF" stroke="#6B7280" strokeWidth="1" />
          <circle cx={bx + 117} cy={y + 7} r="3.5" fill="#D1D5DB" />
          <text x={bx + 130} y={y + 10} fill="#4B5563" fontSize="7.5" fontFamily="monospace">{l}</text>
        </g>
      ))}
      <text x={bx + 110} y={by + bh / 2 + 3} fill="#6B7280" fontSize="6.5" fontFamily="monospace">上傳失敗：按住 BOOT 再按 RESET</text>

      {/* RGB LED */}
      <circle cx={bx + 195} cy={by + 60} r="7" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.5" />
      <text x={bx + 206} y={by + 52} fill="#B45309" fontSize="7.5" fontFamily="monospace">可定址 RGB 燈</text>
      <text x={bx + 206} y={by + 63} fill="#B45309" fontSize="6.5" fontFamily="monospace">v1.0：GPIO 48</text>
      <text x={bx + 206} y={by + 73} fill="#B45309" fontSize="6.5" fontFamily="monospace">v1.1：GPIO 38</text>

      {/* Info box: pins to avoid */}
      <rect x="20" y="262" width="320" height="86" rx="6" fill="#FEF2F2" stroke="#FCA5A5" strokeWidth="1" />
      <text x="32" y="280" fill="#B91C1C" fontSize="8.5" fontFamily="monospace" fontWeight="bold">不要用的腳</text>
      {[
        '0 · 3 · 45 · 46　開機時要維持特定準位',
        '19 · 20　USB 用',
        '43 · 44　序列埠 UART0（TX、RX）',
        '型號 N8R8、N16R8 另外不要用 35 · 36 · 37',
      ].map((t, i) => (
        <text key={i} x="32" y={296 + i * 13} fill="#991B1B" fontSize="7.5" fontFamily="monospace">{t}</text>
      ))}

      {/* Info box: voltage & ADC */}
      <rect x="360" y="262" width="320" height="86" rx="6" fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1" />
      <text x="372" y="280" fill="#1D4ED8" fontSize="8.5" fontFamily="monospace" fontWeight="bold">讀值與電壓</text>
      {[
        'analogRead 預設 0–4095（大約是 Uno 的四倍）',
        '類比感測接 GPIO 1 · 2 · 4（都在 ADC1）',
        '讀值接近 3.3V 不線性，分壓輸出壓在 2.9V 以下',
        'analogWrite、tone 都能用（PWM 預設 1000 Hz）',
      ].map((t, i) => (
        <text key={i} x="372" y={296 + i * 13} fill="#1E3A8A" fontSize="7.5" fontFamily="monospace">{t}</text>
      ))}

      {/* 3.3V warning banner */}
      <rect x="120" y="360" width="460" height="28" rx="4" fill="#FEF9C3" stroke="#b45309" strokeWidth="1" />
      <text x="350" y="374" fill="#92400E" fontSize="9" textAnchor="middle" fontFamily="monospace">
        ⚠ 腳位電壓 3.3V，不耐 5V
      </text>
      <text x="350" y="384" fill="#B45309" fontSize="7.5" textAnchor="middle">
        5V 模組送回板子的訊號（例如 HC-SR04 的 Echo）要先分壓
      </text>
    </svg>
  )
}

/* ─────────────────────────────────────────
   Wiring diagram SVGs（兩塊板子共用；腳位照課程標準接腳表）
───────────────────────────────────────── */
function PinLabel({ main, sub, color, y }) {
  return (
    <g>
      <circle cx="90" cy={y} r="4" fill="#EBF5EE" stroke={color} strokeWidth="1.5" />
      <text x="80" y={y + 3} fill={color} fontSize="7.5" textAnchor="end" fontFamily="monospace">{main}</text>
      {sub && <text x="80" y={y + 11} fill={color} fontSize="6" textAnchor="end" fontFamily="monospace" opacity="0.75">{sub}</text>}
    </g>
  )
}

function WiringVibration() {
  // 接法：腳位 → 1kΩ → B；C → 馬達負極；馬達正極 → 3.3V／5V；E → GND；二極體跨馬達兩端，有環的一端朝電源
  return (
    <svg viewBox="0 0 360 200" className="w-full" role="img" aria-label="震動馬達接線示意圖">
      {/* Board */}
      <rect x="10" y="30" width="80" height="120" rx="4" fill="#EBF5EE" stroke="#4A8A5A" strokeWidth="1.5" />
      <text x="50" y="50" fill="#3A8A50" fontSize="8" textAnchor="middle" fontFamily="monospace">你的板子</text>
      <PinLabel main="D9 ~" sub="S3：GPIO 21" color="#34d399" y={75} />
      <PinLabel main="GND" color="#374151" y={97} />
      <PinLabel main="3.3V／5V" sub="看馬達規格" color="#f97316" y={119} />
      {/* Wires：腳位 → 1kΩ → B；GND → E；電源 → 馬達正極與二極體有環端 */}
      <path d="M94,75 L140,75 L140,86 L150,86" stroke="#34d399" strokeWidth="1.5" fill="none" strokeDasharray="4,2" />
      <path d="M94,97 L140,97 L140,104 L150,104" stroke="#6b7280" strokeWidth="1.5" fill="none" strokeDasharray="4,2" />
      <path d="M94,119 L110,119 L110,160 L310,160 L310,112" stroke="#f97316" strokeWidth="1.5" fill="none" strokeDasharray="4,2" />
      <line x1="262" y1="125" x2="262" y2="160" stroke="#f97316" strokeWidth="1.5" />
      {/* C → 馬達負極，同一點接二極體無環端 */}
      <path d="M184,86 L200,86 L200,70 L262,70 L262,95" stroke="#60a5fa" strokeWidth="1.5" fill="none" />
      <path d="M262,70 L310,70 L310,100" stroke="#60a5fa" strokeWidth="1.5" fill="none" />
      <circle cx="262" cy="70" r="2" fill="#60a5fa" />
      <circle cx="262" cy="160" r="2" fill="#f97316" />
      {/* Base resistor 1kΩ */}
      <rect x="104" y="71" width="20" height="8" rx="1.5" fill="#F0F0F0" stroke="#fbbf24" strokeWidth="1.2" />
      <text x="114" y="67" fill="#d97706" fontSize="6.5" textAnchor="middle">1kΩ</text>
      {/* NPN transistor */}
      <rect x="150" y="78" width="34" height="34" rx="3" fill="#F0F0F0" stroke="#fb923c" strokeWidth="1.5" />
      <text x="167" y="92" fill="#fb923c" fontSize="6.5" textAnchor="middle">NPN</text>
      <text x="167" y="103" fill="#fb923c" fontSize="6.5" textAnchor="middle">2N2222</text>
      <text x="145" y="83" fill="#fb923c" fontSize="6" textAnchor="middle">B</text>
      <text x="145" y="114" fill="#fb923c" fontSize="6" textAnchor="middle">E</text>
      <text x="190" y="83" fill="#fb923c" fontSize="6" textAnchor="middle">C</text>
      {/* Motor */}
      <ellipse cx="262" cy="110" rx="24" ry="15" fill="#EBF0F8" stroke="#60a5fa" strokeWidth="1.5" />
      <text x="262" y="107" fill="#60a5fa" fontSize="7" textAnchor="middle">振動</text>
      <text x="262" y="118" fill="#60a5fa" fontSize="7" textAnchor="middle">馬達</text>
      <text x="268" y="90" fill="#60a5fa" fontSize="7">−</text>
      <text x="268" y="137" fill="#f97316" fontSize="7">＋</text>
      {/* Flyback diode：跨馬達兩端，有環（橫線）的一端朝電源 */}
      <polygon points="304,100 316,100 310,111" fill="#fbbf24" />
      <line x1="303" y1="112" x2="317" y2="112" stroke="#d97706" strokeWidth="1.8" />
      <text x="321" y="104" fill="#d97706" fontSize="6.5">1N4007</text>
      <text x="321" y="116" fill="#d97706" fontSize="6">環朝電源</text>
      <text x="10" y="180" fill="#92400E" fontSize="7">⚠ 馬達電流大，必須經過電晶體，不可直接接腳位（R3 每腳 20mA、R4 只有 8mA）</text>
      <text x="10" y="192" fill="#92400E" fontSize="7">二極體跨在馬達兩端、有環的一端朝電源；馬達電源不是來自板子時，GND 要接回板子</text>
    </svg>
  )
}

function WiringLED() {
  return (
    <svg viewBox="0 0 320 170" className="w-full" role="img" aria-label="LED 接線示意圖">
      <rect x="10" y="25" width="80" height="100" rx="4" fill="#EBF5EE" stroke="#4A8A5A" strokeWidth="1.5" />
      <text x="50" y="44" fill="#3A8A50" fontSize="8" textAnchor="middle" fontFamily="monospace">你的板子</text>
      <PinLabel main="D6 ~" sub="S3：GPIO 14" color="#34d399" y={68} />
      <PinLabel main="GND" color="#374151" y={90} />
      {/* Resistor */}
      <rect x="132" y="62" width="30" height="12" rx="2" fill="#F0F0F0" stroke="#fbbf24" strokeWidth="1.5" />
      <text x="147" y="55" fill="#fbbf24" fontSize="7" textAnchor="middle">470Ω</text>
      {/* LED */}
      <polygon points="185,60 205,72 185,84" fill="#EBF0F8" stroke="#60a5fa" strokeWidth="1.5" />
      <line x1="205" y1="60" x2="205" y2="84" stroke="#60a5fa" strokeWidth="2" />
      <text x="195" y="100" fill="#60a5fa" fontSize="7.5" textAnchor="middle">LED</text>
      {/* Wires */}
      <path d="M90,68 L132,68" stroke="#34d399" strokeWidth="1.5" strokeDasharray="4,2" />
      <path d="M162,68 L185,72" stroke="#34d399" strokeWidth="1.5" />
      <path d="M205,72 L240,72 L240,90 L90,90" stroke="#6b7280" strokeWidth="1.5" strokeDasharray="4,2" />
      <text x="10" y="150" fill="#92400E" fontSize="7">LED 一律串 470Ω：5V 板子約 6mA（低於 R4 的 8mA），ESP32-S3 電流更小</text>
    </svg>
  )
}

/* ─────────────────────────────────────────
   兩塊板子逐項對照（課程影片用同一份）
───────────────────────────────────────── */
const KEY_DIFFS = [
  { title: '腳位電壓', uno: '5V', s3: '3.3V，而且不耐 5V', note: '接任何 5V 模組之前，先想它會不會送 5V 訊號回板子' },
  { title: '類比讀值', uno: '0–1023', s3: '0–4095（大約四倍）', note: '觸發值要分開寫，不要抄別人的數字' },
  { title: '腳位名稱', uno: 'D、A 加編號', s3: 'GPIO 加編號', note: '照下方的課程標準接腳表接' },
]

const COMPARE_ROWS = [
  ['晶片', 'R3：ATmega328P · R4：RA4M1', '樂鑫 ESP32-S3'],
  ['腳位電壓', '5V（3.3V 電源腳除外）', '3.3V，不耐 5V'],
  ['每腳電流', 'R3：20 mA · R4：只有 8 mA', '官方沒有建議值；小電流的 LED、訊號可直接接'],
  ['類比讀值', '0–1023（R3、R4 預設都是）', '0–4095'],
  ['PWM', 'D3 D5 D6 D9 D10 D11', 'analogWrite 可用（預設 1000 Hz、8 位元）'],
  ['腳位名稱', 'D0–D13、A0–A5', 'GPIO 編號'],
  ['無線', 'R3、R4 Minima 規格表沒有無線模組；R4 WiFi 有 Wi-Fi 與低功耗藍牙', 'Wi-Fi（2.4 GHz）與低功耗藍牙'],
  ['序列埠', '一個 USB 口', '插標 UART 的口；IDE 的 USB CDC On Boot 保持預設 Disabled'],
  ['伺服函式庫', 'Servo.h', 'ESP32Servo.h（介面相同）'],
  ['紅外線（IRremote）', 'R3、R4 Minima 示範；R4 WiFi 不能發射', '官方寫尚未支援，改用 NRF24L01、聲音或接觸'],
  ['選修：接 LLM API', '電腦轉送：板子用序列埠送一行 JSON，電腦上的 Python（pyserial＋requests）呼叫 API，再回傳一行數字給板子', '板子直接上網：WiFi.h＋HTTPClient（HTTPS 用 NetworkClientSecure）'],
]

/* ─────────────────────────────────────────
   課程標準接腳表（全課程共用，課程影片用同一份）
───────────────────────────────────────── */
const PIN_MAP = [
  ['類比感測（光敏電阻、可變電阻）', 'A0', 'GPIO 1', 'ESP32-S3 的 A0 常數就是 GPIO 1；課程一律寫 GPIO 編號'],
  ['第二、第三個類比輸入', 'A1、A2', 'GPIO 2、GPIO 4', '都在 ADC1'],
  ['I²C SDA／SCL（VL53L0X 等）', 'A4／A5', 'GPIO 8／9', 'ESP32-S3 核心預設，Wire.begin() 不帶參數'],
  ['按鈕、紅外線接收、外部中斷', 'D2', 'GPIO 5', ''],
  ['蜂鳴器、紅外線發射', 'D3', 'GPIO 6', '紅外線只在 Uno R3／R4 Minima 示範'],
  ['觸控模組 TTP223', 'D4', 'GPIO 7', ''],
  ['其他數位', 'D5', 'GPIO 15', ''],
  ['LED（PWM 呼吸燈）、燈條資料線', 'D6', 'GPIO 14', 'LED 串 470Ω'],
  ['超音波 Trig、NRF24L01 的 CE', 'D7', 'GPIO 17', ''],
  ['超音波 Echo、NRF24L01 的 CSN', 'D8', 'GPIO 18', 'ESP32-S3 的 Echo 一定要先分壓（10kΩ／20kΩ）'],
  ['震動馬達（經電晶體）', 'D9', 'GPIO 21', ''],
  ['伺服訊號', 'D10', 'GPIO 16', '伺服電源外接 5V、共地'],
  ['SPI MOSI／MISO／SCK', 'D11／D12／D13', 'GPIO 11／13／12', 'ESP32-S3 的 MISO 13、SCK 12，跟 Uno 順序相反'],
  ['板上的燈', 'D13 單色 LED（LED_BUILTIN）', '可定址 RGB 燈：v1.0 GPIO 48、v1.1 GPIO 38', '第一個程式兩塊都用外接 LED（Uno D6／ESP32-S3 GPIO 14）'],
]

/* ─────────────────────────────────────────
   Component catalogue（兩塊板子並列）
   flag: 's3' = ESP32-S3 要多注意
───────────────────────────────────────── */
const COMPONENTS = [
  {
    name: '震動馬達（Coin ERM Motor）',
    category: '輸出', color: '#60a5fa',
    voltage: '3V / 5V',
    pinUno: 'D9', pinS3: 'GPIO 21',
    flag: null,
    noteUno: '需要 NPN 電晶體（2N2222，基極串 1kΩ）或 N-channel MOSFET 驅動，加飛輪二極體。R3 每腳 20 mA、R4 只有 8 mA，馬達電流遠超過這個值，不可直接接腳位。',
    noteS3: '一樣經電晶體加二極體。ESP32-S3 官方沒有每腳的建議電流，馬達一律不從腳位供電。強度用 analogWrite 控制（預設 1000 Hz、8 位元）。',
    wiring: 'vibration',
  },
  {
    name: 'LED / WS2812B 燈條',
    category: '輸出', color: '#fbbf24',
    voltage: 'LED 串 470Ω · 燈條 5V 電源',
    pinUno: 'D6', pinS3: 'GPIO 14',
    flag: 's3',
    noteUno: '單顆 LED 串 470Ω 直接接（5V 下約 6 mA，低於 R4 的 8 mA）。WS2812B 燈條的資料線直接接 D6，燈條電源接 5V 腳，顆數多時另外供電並共地。函式庫用 Adafruit NeoPixel。',
    noteS3: '單顆 LED 一樣串 470Ω。WS2812B 燈條的資料線是 3.3V 推 5V 燈條，常常可以動但不保證；穩當的做法是加電位轉換模組。燈條電源接 5V 腳或外部 5V，共地。Adafruit NeoPixel 兩塊都能用。',
    wiring: 'led',
  },
  {
    name: '被動蜂鳴器（Passive Buzzer）',
    category: '輸出', color: '#34d399',
    voltage: '3.3V–5V',
    pinUno: 'D3', pinS3: 'GPIO 6',
    flag: null,
    noteUno: '被動式要用 tone() 給頻率，頻率決定音調；主動式只需 HIGH/LOW。tone() 一次只能在一支腳上響。R3 用 tone() 時，D3 與 D11 的 PWM 會受影響。',
    noteS3: 'ESP32-S3 的核心也有 tone()，寫法一樣。腳位送 3.3V，推得動被動蜂鳴器，聲音可能比 5V 小一點。',
    wiring: null,
  },
  {
    name: '電容觸摸感測器（TTP223）',
    category: '輸入', color: '#a78bfa',
    voltage: '2.0V–5.5V',
    pinUno: 'D4', pinS3: 'GPIO 7',
    flag: null,
    noteUno: 'VCC 接 5V。觸摸 = HIGH，離開 = LOW，不需要上拉，用一般的 INPUT。可以隔著材料感應，適合作為「隱藏」觸發介面。',
    noteS3: 'VCC 接 3.3V，輸出訊號就跟板子同電壓。用法跟 Uno 一樣。',
    wiring: null,
  },
  {
    name: '超音波測距（HC-SR04）',
    category: '輸入', color: '#fb923c',
    voltage: '5V（VCC）⚠',
    pinUno: 'Trig D7 · Echo D8', pinS3: 'Trig GPIO 17 · Echo GPIO 18',
    flag: 's3',
    noteUno: 'Uno 是 5V 板子，Trig、Echo 直接接，模組 VCC 接 5V。',
    noteS3: '⚠ Echo 送回來的是 5V 訊號，ESP32-S3 的腳位不耐 5V。Echo 要先分壓：Echo → 10kΩ → 接點 → 20kΩ → GND，接點接 GPIO 18（5V × 20 ÷ 30 ≈ 3.3V）；Trig 直接接 GPIO 17；模組 VCC 接 5V。也可以改用 I²C 的 VL53L0X（模組電源接跟板子同電壓：Uno 5V、ESP32-S3 3.3V）。',
    wiring: null,
  },
  {
    name: '伺服馬達（SG90）',
    category: '輸出', color: '#f472b6',
    voltage: '4.8V–6V（獨立電源）',
    pinUno: 'D10', pinS3: 'GPIO 16',
    flag: null,
    noteUno: '用內建的 Servo.h。電源外接 5V、跟板子共地，訊號線才接板子；不要從板子的 5V 腳拉電（R4 官方文件明寫伺服這類高電流裝置不要從 5V 腳供電）。',
    noteS3: '要另外裝 ESP32Servo，改寫 #include <ESP32Servo.h>（介面跟 Servo 相同；官方的 Servo 在 ESP32-S3 上編譯不會過）。電源一樣外接 5V、共地。',
    wiring: null,
  },
]

const SPECS = {
  uno: {
    rows: [
      ['型號', 'Uno R3、Uno R4 Minima、Uno R4 WiFi 都算（腳位編號與功能相同）'],
      ['主控晶片', 'R3：ATmega328P · R4：Renesas RA4M1'],
      ['腳位電壓', '5V（3.3V 電源腳除外）'],
      ['每腳電流', '⚠ R3：20 mA · R4：只有 8 mA（R4 小很多）'],
      ['數位 I/O', 'D0–D13（PWM：D3 D5 D6 D9 D10 D11）'],
      ['類比輸入', 'A0–A5，讀值 0–1023（R4 硬體可到 14 位元，預設仍是 0–1023）'],
      ['I²C', 'SDA＝A4、SCL＝A5（R4 官方文件寫：接了 I²C 裝置，A4、A5 就不要再當類比輸入用）'],
      ['SPI', 'SS D10 · MOSI D11 · MISO D12 · SCK D13'],
      ['外部中斷', 'D2、D3'],
      ['板上 LED', 'D13（LED_BUILTIN），R3、R4 都有'],
      ['SRAM', 'R3：2 KB · R4：32 KB'],
      ['無線', 'R3、R4 Minima：規格表沒有無線模組 · R4 WiFi：Wi-Fi 4（2.4 GHz）＋ 低功耗藍牙'],
      ['電源輸入', 'USB · VIN：R3 6–20 V、R4 6–24 V'],
      ['外形', '68.6 × 53.4 mm，4 個固定孔'],
      ['開發工具', 'Arduino IDE 2：R3 核心內建 · R4 在 Boards Manager 裝「Arduino UNO R4 Boards」'],
      ['FQBN', 'arduino:avr:uno · arduino:renesas_uno:minima · arduino:renesas_uno:unor4wifi'],
    ],
    links: [
      { label: 'Uno R3 官方文件', url: 'https://docs.arduino.cc/hardware/uno-rev3/' },
      { label: 'Uno R4 Minima 官方文件', url: 'https://docs.arduino.cc/hardware/uno-r4-minima/' },
      { label: 'Uno R4 WiFi 官方文件', url: 'https://docs.arduino.cc/hardware/uno-r4-wifi/' },
      { label: 'Arduino IDE 下載', url: 'https://www.arduino.cc/en/software' },
    ],
    docs: 'https://docs.arduino.cc/hardware/uno-r4-minima/',
  },
  s3: {
    rows: [
      ['型號', '樂鑫官方 ESP32-S3-DevKitC-1（照這個名字買，第三方板子腳位可能不同）'],
      ['主控晶片', '樂鑫 ESP32-S3'],
      ['腳位電壓', '⚠ 3.3V，不耐 5V（輸入上限是電源電壓加 0.3V）'],
      ['每腳電流', '官方沒有建議值；LED、訊號可直接接，馬達、螺線管、伺服不從腳位供電'],
      ['腳位名稱', 'GPIO 編號（排針引出 GPIO 0–21、35–48）'],
      ['不要用的腳', '⚠ 0、3、45、46（開機用）· 19、20（USB）· 43、44（UART0）· N8R8／N16R8 另外不要用 35、36、37'],
      ['類比輸入', 'ADC1＝GPIO 1–10（課程用 1、2、4），讀值 0–4095；接近 3.3V 不線性，分壓輸出壓在 2.9V 以下'],
      ['PWM', 'analogWrite 可用（預設 1000 Hz、8 位元）；tone() 也可用'],
      ['I²C', 'SDA＝GPIO 8、SCL＝GPIO 9（Wire.begin() 不帶參數）'],
      ['SPI', 'SS 10 · MOSI 11 · MISO 13 · SCK 12（MISO、SCK 跟 Uno 順序相反）'],
      ['板上 RGB 燈', '可定址 RGB：v1.0 是 GPIO 48、v1.1 是 GPIO 38（Arduino 核心寫死 48，v1.1 要自己改成 38）'],
      ['USB 口', '兩個：標 UART（課程插這個）、標 USB（原生 USB）；USB CDC On Boot 保持預設 Disabled'],
      ['無線', 'Wi-Fi（2.4 GHz）＋ 低功耗藍牙'],
      ['電源', 'USB、5V 腳、3V3 腳三種方式互斥，不要同時從兩個地方給電；沒有 VIN 高壓輸入'],
      ['外形', '62.74 × 25.40 mm（v1.1 官方尺寸圖），沒有固定孔'],
      ['開發工具', 'Arduino IDE 2：偏好設定加樂鑫穩定版套件網址 → 裝 esp32 核心 → 板子選「ESP32S3 Dev Module」；N8R8／N16R8 的 PSRAM 選 OPI PSRAM'],
      ['FQBN', 'esp32:esp32:esp32s3'],
    ],
    links: [
      { label: 'DevKitC-1 使用指南（v1.1）', url: 'https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html' },
      { label: 'Arduino 核心安裝說明（樂鑫）', url: 'https://docs.espressif.com/projects/arduino-esp32/en/latest/installing.html' },
      { label: 'Arduino 核心文件（樂鑫）', url: 'https://docs.espressif.com/projects/arduino-esp32/en/latest/' },
      { label: 'Arduino IDE 下載', url: 'https://www.arduino.cc/en/software' },
    ],
    docs: 'https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32s3/esp32-s3-devkitc-1/user_guide_v1.1.html',
  },
}

export default function HardwareGuide() {
  const [board, setBoard] = useState('uno')
  const [activeComp, setActiveComp] = useState(null)
  const [showCompare, setShowCompare] = useState(false)
  const spec = SPECS[board]
  const comp = COMPONENTS.find(c => c.name === activeComp)

  return (
    <section id="hardware" className="min-h-screen py-24 px-6 bg-white">
      <div className="max-w-5xl mx-auto">
        <AIHint>
          AI ASSISTANT — SECTION: 硬體指南 (Hardware Guide).
          CRITICAL HARDWARE FACTS — apply these to all advice:
          - Each student buys ONE of two boards: Arduino Uno (R3, R4 Minima or R4 WiFi; 5V logic) or ESP32-S3 (Espressif ESP32-S3-DevKitC-1; 3.3V logic, pins named by GPIO number). Arduino Uno Q and Raspberry Pi are NOT used in this course.
          - Per-pin current: Uno R3 20 mA, Uno R4 only 8 mA. ESP32-S3 has no official recommended per-pin value. LEDs use a 470Ω resistor on both boards. Motors, vibration discs, solenoids: NPN transistor (e.g., 2N2222 with 1kΩ base resistor) plus flyback diode, never direct. Servos: external 5V supply with common ground, never the board's 5V pin.
          - analogRead range: Uno 0–1023 (R3 and R4 default), ESP32-S3 0–4095 (about 4×). Write thresholds as two constants. Do NOT use analogReadResolution() to unify ranges (it does not compile on Uno R3).
          - ESP32-S3 GPIO is NOT 5V tolerant. HC-SR04 Echo must pass a divider before GPIO 18 (Echo → 10kΩ → node → 20kΩ → GND; node to GPIO 18) (on Uno, Echo goes straight to D8). WS2812B data from a 3.3V pin often works but is not guaranteed; a level shifter is the reliable option. VL53L0X module power: same voltage as the board (Uno 5V, ESP32-S3 3.3V).
          - Avoid ESP32-S3 GPIO 0, 3, 45, 46 (strapping), 19, 20 (USB), 43, 44 (UART0); on N8R8/N16R8 modules also 35, 36, 37.
          - Course pin map (Uno → ESP32-S3): analog A0→1, A1→2, A2→4; I2C SDA/SCL A4/A5→8/9; button / IR receive D2→5; buzzer / IR send D3→6; TTP223 D4→7; other digital D5→15; LED / LED strip D6→14; ultrasonic Trig / nRF24 CE D7→17; Echo / CSN D8→18; vibration motor D9→21; servo D10→16; SPI MOSI/MISO/SCK D11/D12/D13→11/13/12.
          - Servo library: Uno uses Servo.h; ESP32-S3 uses ESP32Servo.h (Servo.h fails to compile on ESP32-S3).
          - IRremote: demonstrate only on Uno R3 / R4 Minima (its README says ESP32-S3 is not supported yet and sending does not work on UNO R4 WiFi). Do not recommend other IR libraries without verifying them.
          - ESP32-S3 serial: plug the USB cable into the port labeled UART and keep "USB CDC On Boot" at its default (Disabled). If upload times out, hold BOOT and press RESET.
          - FQBN: arduino:avr:uno, arduino:renesas_uno:minima, arduino:renesas_uno:unor4wifi, esp32:esp32:esp32s3 (IDE board name "ESP32S3 Dev Module"; N8R8/N16R8 set PSRAM to "OPI PSRAM").
          - Optional LLM/API link: Uno sends one line of JSON over Serial to a Python script on the computer (pyserial + requests), which calls the API and sends back one line of numbers; ESP32-S3 calls the API directly over Wi-Fi (WiFi.h + HTTPClient; HTTPS via NetworkClientSecure).
          - ALL components + wires + antennas must fit inside 15cm cube with nothing protruding.
          WHEN HELPING: first confirm which board the student has (Uno R3, R4 Minima, R4 WiFi, or ESP32-S3) and use that board's pins and voltage. Search for "[component name] + Arduino Uno R4" or "[component name] + ESP32-S3" to find verified current tutorials, and check whether a tutorial targets a 5V or a 3.3V board before sharing it.
          Do not guess about component compatibility — verify first.
        </AIHint>

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="mb-12">
          <div className="mono text-[#CC0000] text-xs mb-4 tracking-widest font-bold">03 / 硬體平台</div>
          <h2 className="text-5xl font-black text-zinc-900 mb-4">硬體平台</h2>
          <p className="text-zinc-500 text-lg max-w-xl leading-relaxed">
            了解你的工具。每個腳位、每個限制，<br />都影響你能做什麼設計決策。
          </p>
        </motion.div>

        {/* Two boards: key differences */}
        <div className="mb-12">
          <p className="text-zinc-600 text-sm leading-relaxed mb-5 max-w-2xl">
            板子要自己買，二選一：<strong className="text-zinc-900">Arduino Uno</strong>（R3、R4 Minima、R4 WiFi 都算）或 <strong className="text-zinc-900">ESP32-S3</strong>（樂鑫官方 ESP32-S3-DevKitC-1）。
            選了就不要中途換，兩塊的電壓、讀值範圍、腳位名稱都不同，換板子等於接線和程式重做一次。最大的差別有三件：
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {KEY_DIFFS.map((d, i) => (
              <div key={d.title} className="p-5 rounded-2xl border border-zinc-200 bg-zinc-50">
                <div className="mono text-[#CC0000] text-xs mb-2 font-bold">{i + 1} · {d.title}</div>
                <div className="flex gap-3 text-sm mb-3">
                  <div className="flex-1">
                    <div className="mono text-zinc-400 text-xs mb-0.5">Uno</div>
                    <div className="text-zinc-900 font-medium">{d.uno}</div>
                  </div>
                  <div className="flex-1">
                    <div className="mono text-zinc-400 text-xs mb-0.5">ESP32-S3</div>
                    <div className="text-zinc-900 font-medium">{d.s3}</div>
                  </div>
                </div>
                <p className="text-zinc-500 text-xs leading-relaxed">{d.note}</p>
              </div>
            ))}
          </div>
          <button onClick={() => setShowCompare(!showCompare)} aria-expanded={showCompare}
            className="flex items-center gap-3 text-zinc-400 hover:text-zinc-700 transition-colors text-sm">
            <span className="mono" aria-hidden="true">{showCompare ? '▼' : '▶'}</span>
            看兩塊板子的逐項對照表
          </button>
          <AnimatePresence>
            {showCompare && (
              <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden">
                <div className="mt-4 overflow-x-auto rounded-2xl border border-zinc-200" tabIndex={0}>
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="bg-zinc-50 border-b border-zinc-200">
                        <th className="text-left p-3 mono text-zinc-400 text-xs font-normal w-32">項目</th>
                        <th className="text-left p-3 text-zinc-900 font-bold">Arduino Uno（R3／R4）</th>
                        <th className="text-left p-3 text-zinc-900 font-bold">ESP32-S3-DevKitC-1</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {COMPARE_ROWS.map(([label, uno, s3]) => (
                        <tr key={label}>
                          <td className="p-3 mono text-zinc-400 text-xs align-top">{label}</td>
                          <td className="p-3 text-zinc-700 align-top leading-relaxed">{uno}</td>
                          <td className="p-3 text-zinc-700 align-top leading-relaxed">{s3}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Board selector tabs */}
        <div className="flex gap-6 mb-10 border-b-2 border-zinc-900">
          {[
            { id: 'uno', label: 'Arduino Uno', note: 'R3／R4 · 5V' },
            { id: 's3', label: 'ESP32-S3', note: 'DevKitC-1 · 3.3V' },
          ].map(t => (
            <button key={t.id} onClick={() => setBoard(t.id)} aria-pressed={board === t.id}
              className={`pb-4 flex items-center gap-3 transition-all ${board === t.id ? 'border-b-2 border-zinc-900' : ''}`}>
              <span className={`font-medium text-base ${board === t.id ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-700'}`}>{t.label}</span>
              <span className="mono text-xs px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-400">{t.note}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={board} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

            {/* Pinout diagram */}
            <div className="mb-12">
              <div className="flex items-center gap-4 mb-6">
                <h3 className="text-zinc-900 font-bold text-lg">{board === 'uno' ? '接腳圖（Pinout）' : '板子示意'}</h3>
                <a href={spec.docs} target="_blank" rel="noopener noreferrer"
                  className="mono text-xs px-3 py-1 border border-zinc-200 rounded-full text-zinc-400 hover:text-zinc-700 hover:border-zinc-400 transition-all">
                  官方文件 ↗
                </a>
              </div>
              <div className="bg-zinc-50 rounded-2xl p-6 border border-zinc-200">
                {board === 'uno' ? <UnoBoard /> : <ESP32S3Board />}
              </div>
            </div>

            {/* Specs table */}
            <div className="mb-12">
              <h3 className="text-zinc-900 font-bold text-lg mb-6">規格總覽</h3>
              <div className="space-y-2">
                {spec.rows.map(([label, value]) => (
                  <div key={label} className={`flex gap-4 p-3 rounded-xl border ${value.startsWith('⚠') ? 'border-amber-200 bg-amber-50' : 'border-zinc-100 bg-zinc-50'}`}>
                    <span className="mono text-zinc-400 text-xs w-36 shrink-0 pt-0.5">{label}</span>
                    <span className={`min-w-0 [overflow-wrap:anywhere] text-sm ${value.startsWith('⚠') ? 'text-amber-700' : 'text-zinc-700'}`}>{value}</span>
                  </div>
                ))}
              </div>
              <p className="text-zinc-400 text-xs mt-3">數字照官方文件整理；文件更新時以官方為準。</p>
            </div>

            {/* Official links */}
            <div className="mb-16 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {spec.links.map(link => (
                <a key={link.label} href={link.url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-between p-4 rounded-xl border border-zinc-200 hover:border-zinc-400 hover:bg-zinc-50 transition-all group">
                  <span className="text-zinc-600 text-sm group-hover:text-zinc-900">{link.label}</span>
                  <span className="text-zinc-300 group-hover:text-zinc-600">↗</span>
                </a>
              ))}
            </div>

          </motion.div>
        </AnimatePresence>

        {/* ── Course pin map ── */}
        <div className="mb-16">
          <h3 className="text-zinc-900 font-bold text-xl mb-2">課程標準接腳表</h3>
          <p className="text-zinc-400 text-sm mb-6">
            整學期的影片、範例程式、接線圖都用同一套腳位。先找用途，再看你板子那一欄；範例程式的腳位寫成常數，換板子只改那一行。
          </p>
          <div className="overflow-x-auto rounded-2xl border border-zinc-200" tabIndex={0}>
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200">
                  <th className="text-left p-3 mono text-zinc-400 text-xs font-normal">用途</th>
                  <th className="text-left p-3 text-zinc-900 font-bold whitespace-nowrap">Arduino Uno</th>
                  <th className="text-left p-3 text-zinc-900 font-bold whitespace-nowrap">ESP32-S3</th>
                  <th className="text-left p-3 mono text-zinc-400 text-xs font-normal">備註</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {PIN_MAP.map(([use, uno, s3, note]) => (
                  <tr key={use}>
                    <td className="p-3 text-zinc-600 align-top">{use}</td>
                    <td className="p-3 mono text-zinc-900 text-xs align-top">{uno}</td>
                    <td className="p-3 mono text-zinc-900 text-xs align-top">{s3}</td>
                    <td className="p-3 text-zinc-400 text-xs align-top leading-relaxed">{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-zinc-500 text-xs mt-3 leading-relaxed">
            ESP32-S3 不要用的腳：0、3、45、46、19、20、43、44；買到 N8R8、N16R8 型號的另外不要用 35、36、37。上表都已避開。
          </p>
        </div>

        {/* ── Component Guide ── */}
        <div>
          <h3 className="text-zinc-900 font-bold text-xl mb-2">常用元件相容性指引</h3>
          <p className="text-zinc-400 text-sm mb-8">
            每個元件同時列出兩塊板子的腳位：Arduino Uno（5V）與 ESP32-S3（3.3V）。點擊元件查看詳細接線說明。
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {COMPONENTS.map(c => (
              <button key={c.name} onClick={() => setActiveComp(activeComp === c.name ? null : c.name)} aria-pressed={activeComp === c.name}
                className={`p-4 rounded-xl border text-left transition-all ${activeComp === c.name ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-400'}`}>
                <div className="flex items-center justify-between mb-3">
                  <span className="mono text-xs px-2 py-0.5 rounded-full"
                    style={{ background: `${c.color}15`, color: c.color }}>{c.category}</span>
                  <span className={`mono text-xs ${c.flag ? 'text-amber-600' : 'text-emerald-600'}`}>
                    {c.flag ? '⚠ ESP32-S3 注意' : '✓ 兩塊都可'}
                  </span>
                </div>
                <div className="text-zinc-800 text-sm font-medium leading-snug">{c.name}</div>
                <div className="mono text-zinc-300 text-xs mt-2">Uno {c.pinUno}</div>
                <div className="mono text-zinc-300 text-xs">S3 {c.pinS3}</div>
              </button>
            ))}
          </div>

          <AnimatePresence>
            {comp && (
              <motion.div key={comp.name} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                className="rounded-2xl border border-zinc-200 bg-white p-5 lg:p-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  <div className="space-y-5">
                    <div>
                      <div className="mono text-zinc-400 text-xs mb-1">工作電壓</div>
                      <div className="text-zinc-700">{comp.voltage}</div>
                    </div>
                    <div>
                      <div className="mono text-zinc-400 text-xs mb-1">建議腳位（課程標準接腳表）</div>
                      <div className="text-zinc-700 mono text-sm">Uno：{comp.pinUno}</div>
                      <div className="text-zinc-700 mono text-sm">ESP32-S3：{comp.pinS3}</div>
                    </div>
                    <div className="p-4 rounded-xl border border-zinc-200 bg-zinc-50">
                      <div className="mono text-zinc-500 text-xs mb-1">Arduino Uno</div>
                      <p className="text-zinc-600 text-sm leading-relaxed">{comp.noteUno}</p>
                    </div>
                    <div className={`p-4 rounded-xl border ${comp.flag === 's3' ? 'border-amber-200 bg-amber-50' : 'border-violet-200 bg-violet-50'}`}>
                      <div className={`mono text-xs mb-1 ${comp.flag === 's3' ? 'text-amber-600' : 'text-violet-500'}`}>ESP32-S3</div>
                      <p className={`text-sm leading-relaxed ${comp.flag === 's3' ? 'text-amber-700' : 'text-violet-700'}`}>{comp.noteS3}</p>
                    </div>
                  </div>
                  <div>
                    {comp.wiring === 'vibration' && (
                      <>
                        <div className="mono text-zinc-400 text-xs mb-3">接線示意圖</div>
                        <div className="bg-zinc-100 rounded-xl p-4"><WiringVibration /></div>
                      </>
                    )}
                    {comp.wiring === 'led' && (
                      <>
                        <div className="mono text-zinc-400 text-xs mb-3">接線示意圖</div>
                        <div className="bg-zinc-100 rounded-xl p-4"><WiringLED /></div>
                      </>
                    )}
                    {!comp.wiring && (
                      <div className="h-full flex items-center justify-center text-zinc-300 text-sm mono text-center leading-relaxed">
                        VCC → 照元件規格接 5V 或 3.3V<br />GND → GND<br />訊號 → 課程接腳表的腳位
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  )
}
