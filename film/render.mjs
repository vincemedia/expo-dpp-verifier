/** Passcheck, 64 s, 9:16. Run from film/. See README.md for rendering instructions. */
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const W = 1080,
  H = 1920,
  fps = 30,
  dir = resolve(process.argv[2] || '../build/film')
const preview = process.argv.slice(3).map(Number)
const fonts = '../node_modules/@expo-google-fonts/'
for (const [family, file] of Object.entries({
  Bold: 'outfit/600SemiBold/Outfit_600SemiBold',
  Plain: 'outfit/400Regular/Outfit_400Regular',
  Mono: 'geist-mono/500Medium/GeistMono_500Medium'
})) {
  if (!GlobalFonts.registerFromPath(fonts + file + '.ttf', family)) throw Error(file)
}
const screen = createCanvas(W, H),
  c = screen.getContext('2d')
const img = {}
for (const [key, path] of Object.entries({
  logo: '../assets/passcheck',
  qr: '../docs/hearth-10',
  home: '../docs/screenshots/home-ios',
  check: 'shots/checking',
  pass: '../docs/screenshots/dark-result',
  compare: 'shots/compare',
  journey: 'shots/journey',
  unchecked: '../docs/screenshots/unchecked',
  card: '../docs/screenshots/share-card',
  saved: '../docs/screenshots/saved'
}))
  img[key] = await loadImage(path + '.png')

const ice = '#97caff',
  mint = '#6af4c8',
  peach = '#ffd397',
  white = '#fbfcff'
const clamp = x => Math.min(1, Math.max(0, x)),
  smooth = x => x * x * (3 - 2 * x)
const ease = x => 1 - Math.pow(1 - x, 4),
  mix = (a, b, k) => a + (b - a) * k
let t
const ramp = (a, b) => smooth(clamp((t - a) / (b - a)))
const enter = (a, d = 0.65) => ease(clamp((t - a) / d))
const gate = (a, b, d = 0.35) => ramp(a, a + d) * (1 - ramp(b - d, b))
function layer(alpha, fn) {
  if (alpha <= 0) return
  c.save()
  c.globalAlpha *= alpha
  fn()
  c.restore()
}
function rect(x, y, w, h, r, color, border, width = 2) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  if (color) {
    c.fillStyle = color
    c.fill()
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = width
    c.stroke()
  }
}
function text(str, x, y, size, color = white, font = 'Bold', align = 'center', max = 970) {
  c.font = font === 'Accent' ? 'italic ' + size + 'px Georgia' : size + 'px ' + font
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillStyle = color
  c.fillText(str, x, y, max)
}
function glow(x, y, r, col, alpha = 1, stretch = 1) {
  layer(alpha, () => {
    c.translate(x, y)
    c.scale(1, stretch)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, col)
    g.addColorStop(0.42, col + '73')
    g.addColorStop(1, col + '00')
    c.fillStyle = g
    c.fillRect(-r, -r, r * 2, r * 2)
  })
}
function title(a, b, main, accent, y = 194, size = 86, color = ice) {
  for (const [i, line] of [main, accent].entries())
    if (line) {
      const delay = a + 0.14 * i
      layer(gate(delay, b, 0.32), () =>
        text(
          line,
          540,
          y + i * size * 1.1 + 54 * (1 - enter(delay)),
          size * (i ? 1.06 : 1),
          i ? color : white,
          i ? 'Accent' : 'Bold'
        )
      )
    }
}
function marker(str, y, color = ice) {
  text(str, 540, y, 32, color, 'Mono')
}
// A moving light travels along the horizon. Each chapter brings the arc back into view.
function world() {
  c.fillStyle = '#030717'
  c.fillRect(0, 0, W, H)
  const h = 1340 + 110 * Math.cos(0.53 * t) + 190 * Math.sin(t * 0.21)
  glow(100 + 370 * Math.cos(t * 0.32), h - 450, 1180, '#1a4bed', 0.55)
  glow(980, 275 + 245 * Math.sin(0.53 * t), 900, '#3434a4', 0.43)
  glow(990 + 50 * Math.cos(t * 0.25), 1440, 870, '#0e939f', 0.31)
  const x = 540 + 410 * Math.sin(0.89 * t),
    cx = 540 + 120 * Math.cos(0.54 * t),
    r = 1720
  const y = h + r - Math.sqrt(r * r - (cx - x) ** 2)
  glow(x, y, 530, '#448aff', 0.9, 0.65)
  glow(x, y, 230, '#83cef9', 0.82, 0.25)
  const g = c.createLinearGradient(0, h, 0, h + 710)
  g.addColorStop(0, '#152c77')
  g.addColorStop(0.12, '#0b1850')
  g.addColorStop(0.4, '#050d28')
  g.addColorStop(1, '#030717')
  c.beginPath()
  c.arc(cx, h + r, r, 0, Math.PI * 2)
  c.fillStyle = g
  c.fill()
  for (let i = 0; i < 4; i++) {
    c.beginPath()
    c.arc(cx, h + r, r - i * 19, 0, Math.PI * 2)
    c.strokeStyle = i === 0 ? '#99ccff' : '#8cc6ff24'
    c.lineWidth = i === 0 ? 2.6 : 1.3
    c.stroke()
  }
  glow(x, y, 175, '#c8f3ff', 0.85, 0.042)
  for (let i = 0; i < 68; i++) {
    const u = (i * 411.61 + t * 4) % 1080,
      v = (i * 77.1 + Math.sin(i) * 98 + 1600 - t * (3 + (i % 4))) % 1610
    if (v < h - 45) rect(u, v, 2 + (i % 3), 2 + (i % 3), 2, '#90baff50')
  }
}
function icon(y, w) {
  glow(540, y, w, '#4c70ff', 0.65)
  c.drawImage(img.logo, 540 - w / 2, y - w / 2, w, w)
}
function phone(key, w, cy, angle = 0, paint = () => {}) {
  const shot = img[key],
    h = (w * shot.height) / shot.width
  c.save()
  c.translate(540, cy)
  c.rotate(angle)
  c.scale(w / 1000, w / 1000)
  const tall = (h * 1000) / w
  c.translate(-500, -tall / 2)
  const bevel = c.createLinearGradient(-40, 0, 1040, tall)
  for (const [x, v] of [
    [0, '#f3f5ff'],
    [0.06, '#566379'],
    [0.25, '#232a3b'],
    [0.5, '#b6c4df'],
    [0.63, '#354159'],
    [0.94, '#1c2943'],
    [1, '#cbd7fb']
  ])
    bevel.addColorStop(x, v)
  for (const [x, y, l] of [
    [-52, 425, 78],
    [-52, 594, 156],
    [-52, 796, 156],
    [1026, 642, 245]
  ])
    rect(x, y, 26, l, 11, bevel)
  rect(-44, -44, 1088, tall + 88, 168, bevel, '#aab4cf', 2)
  rect(-34, -34, 1068, tall + 68, 160, '#03050a', '#03050a', 5)
  rect(0, 0, 1000, tall, 131, '#131423')
  c.clip()
  c.drawImage(shot, 0, 0, 1000, tall)
  rect(348, 30, 304, 87, 52, '#020206')
  rect(581, 56, 36, 36, 18, '#101427')
  rect(590, 61, 14, 12, 7, '#242f4d')
  paint()
  c.restore()
}
function tap(x, y, at) {
  const k = clamp((t - at) / 0.64)
  layer(Math.sin(Math.PI * k), () => {
    const r = 29 + 66 * ease(k)
    rect(x - r, y - r, 2 * r, 2 * r, r, '#82aeff50', '#729aff', 6)
    rect(x - 32, y - 32, 64, 64, 32, '#ffffffaa', '#ffffff', 3)
  })
}
function focus(at, end, y, h, color = '#2d56ff') {
  layer(gate(at, end), () => rect(62, y, 876, h, 31, color + '10', color, 6))
}
function tick(x, y, k) {
  layer(k, () => {
    rect(x - 32, y - 32, 64, 64, 32, mint)
    c.strokeStyle = '#072438'
    c.lineWidth = 7
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.beginPath()
    c.moveTo(x - 14, y)
    c.lineTo(x - 3, y + 11)
    c.lineTo(x + 16, y - 11)
    c.stroke()
  })
}
async function render(f) {
  t = f / fps
  world()
  if (t < 7) {
    const battery = await loadImage(dir + '/spin/' + String(f).padStart(3, '0') + '.png')
    const pull = ramp(1.95, 4.35)
    layer(1 - ramp(6.48, 6.85), () => {
      const z = 1.16 - 0.07 * pull
      c.drawImage(battery, 540 - 540 * z, -94 + ramp(3.49, 4.77) * 371 - 85 * ramp(6.4, 7), 1080 * z, 1536 * z)
      const g = c.createLinearGradient(0, 1070, 0, 1540)
      g.addColorStop(0, '#03071700')
      g.addColorStop(1, '#030717')
      layer(1 - pull, () => {
        c.fillStyle = g
        c.fillRect(0, 1070, W, 850)
      })
    })
    title(0.08, 3.6, 'One battery.', 'One label.', 1450, 94)
    title(4.09, 6.96, 'When was it', 'installed?', 223, 103)
  }
  layer(gate(6.85, 10.48, 0.34), () => {
    const k = enter(6.65, 0.85)
    icon(663 + 130 * (1 - k), 246 * k)
    text('Passcheck', 540, 930, 138)
    layer(enter(7.5), () =>
      text('Read a digital product passport', 540, 1080 + 40 * (1 - enter(7.5)), 55, ice, 'Plain')
    )
  })
  // Zoom down to the actual tap target, then let the report fill the frame.
  if (t >= 10.3 && t < 19.63) {
    const k = enter(10.3, 0.96),
      z = ramp(12.7, 14.95),
      out = ramp(18.9, 19.63)

    layer(gate(10.47, 19.18), () => {
      const w = 590 + 270 * z
      phone(
        'home',
        w,
        1160 + 1000 * (1 - k) - 576 * z - 130 * out,
        -0.075 * (1 - k) - 0.023 * Math.sin(t * 1.3) + 0.09 * out,
        () => {
          focus(11, 12.4, 1052, 145)
          layer(gate(12.9, 14.22), () => rect(62, 1220, 424, 136, 35, '#2d56ff10', '#2d56ff', 6))
          focus(14.68, 18.86, 1504, 264)
          tap(850, 1636, 18.24)
        }
      )
      layer(ramp(12.7, 13.55), () => {
        const g = c.createLinearGradient(0, 0, 0, 610)
        g.addColorStop(0, '#030717')
        g.addColorStop(0.59, '#07123b')
        g.addColorStop(1, '#07123b00')
        c.fillStyle = g
        c.fillRect(0, 0, W, 610)
      })
      title(10.52, 14.05, 'Scan the code', 'or paste a link.', 180, 87)
      title(14.08, 19.25, 'Try the sample.', 'Hearth 10', 200, 89)
    })
  }
  if (t >= 19.08 && t < 28.52) {
    const k = enter(19.08),
      z = ramp(21.3, 22.72),
      passed = ramp(24.47, 24.87)
    const w = 616 + 249 * z
    const cy = 1153 + 470 * z + 800 * (1 - k) + 460 * ramp(27.5, 28.52)
    title(19.21, 21.9, 'Checking', 'the history', 171, 82)
    title(21.92, 24.6, 'Against public', 'BSV records', 194, 86)
    title(24.68, 28.04, 'Five history checks', 'passed.', 191, 100, mint)
    layer(gate(19.18, 28.06, 0.3), () => {
      phone('check', w, cy, 0.048 * (1 - k))
      layer(passed, () => phone('pass', w, cy))
      layer(gate(25.15, 27.92), () => {
        for (let i = 0; i < 5; i++) tick(342 + 99 * i, 523, enter(25.15 + i * 0.18, 0.28))
      })
    })
  }
  if (t >= 27.96 && t < 36.92) {
    const k = enter(27.96, 0.97),
      z = ramp(30, 31.22)
    title(28, 30.77, 'Open the', 'product journey.', 186, 83)
    title(30.8, 33.96, 'Installed', '28 September', 202, 90)
    title(33.96, 36.72, 'Firmware update', 'the same day.', 202, 84)
    layer(gate(28.06, 36.67, 0.32), () => {
      phone(
        'journey',
        620 + 267 * z,
        1152 + (1 - k) * 1200 + 347 * z + 380 * ramp(36.29, 36.92),
        0.055 * (1 - k),
        () => {
          focus(30.97, 33.99, 785, 169)
          focus(33.99, 36.6, 960, 232)
        }
      )
    })
  }
  layer(gate(36.67, 39.9, 0.32), () => {
    title(36.57, 40.19, 'What couldn’t', 'we check?', 823, 114, peach)
  })
  if (t >= 39.7 && t < 45.15) {
    const k = enter(39.7, 0.8)
    layer(gate(39.9, 44.91, 0.32), () => {
      phone('unchecked', 853, 652 + (1 - k) * 960 - 120 * ramp(44.6, 45.15), -0.056 * (1 - k), () =>
        focus(40.56, 44.88, 1739, 343, '#c07a19')
      )
      const g = c.createLinearGradient(0, 0, 0, 536)
      g.addColorStop(0, '#030717')
      g.addColorStop(0.68, '#07123b')
      g.addColorStop(1, '#07123b00')
      c.fillStyle = g
      c.fillRect(0, 0, W, 536)
    })
    title(39.99, 44.91, 'Issuer authority', 'Unconfirmed', 173, 85, peach)
  }
  if (t >= 44.7 && t < 47.86) {
    layer(gate(44.91, 47.62, 0.27), () => {
      for (const i of [-1, 1]) {
        const v = enter(45.46, 0.92)
        c.save()
        c.translate(540 + 222 * i * v, 990 - 35 * i * v)
        c.rotate(i * v * 0.105)
        rect(-213, -213, 426, 426, 34, white)
        c.drawImage(img.qr, -204, -204, 408, 408)
        c.restore()
      }
    })
    title(44.91, 47.62, 'A code can', 'be copied.', 390, 107, peach)
  }
  if (t >= 47.41 && t < 52.22) {
    layer(gate(47.62, 51.95, 0.27), () => {
      const k = enter(47.41, 0.84)
      phone('compare', 758 + 75 * ramp(48, 50.4), 1460 + (1 - k) * 650, 0, () => {
        focus(48.9, 51.95, 1045, 163)
        focus(50.15, 52, 1212, 179, '#008866')
      })
    })
    title(47.62, 51.95, 'Compare the', 'serial numbers.', 178, 87)
    layer(gate(48.2, 51.94), () => {
      rect(284, 364, 512, 83, 42, '#112854', '#5f95ff')
      marker('792B7797E3D8', 409, white)
    })
  }
  if (t >= 51.78 && t < 57.67) {
    const k = enter(51.78, 0.74),
      z = ramp(53.75, 54.64)
    title(51.95, 54.13, 'Keep the report', 'on your phone.', 188, 84)
    title(54.16, 57.42, 'Share it', 'with someone else.', 190, 82)
    layer(gate(51.95, 57.42, 0.27), () => {
      layer(1 - ramp(53.8, 54.16), () =>
        phone('saved', 570, 1100 + (1 - k) * 990, -0.04 * (1 - k) - 0.13 * z, () => tap(889, 232, 53.42))
      )
      layer(ramp(54.16, 54.55), () => {
        const w = 752 + 26 * ramp(54, 57.67),
          h = (w * img.card.height) / img.card.width
        c.translate(540, 1033 + 400 * (1 - z))
        c.rotate((z - 1) * 0.07)
        glow(0, 0, 635, '#3973f6', 0.59)
        rect(-w / 2, -h / 2, w, h, 54, '#13253d', '#7eaaff88', 4)
        c.clip()
        c.drawImage(img.card, -w / 2, -h / 2, w, h)
      })
    })
  }
  layer(enter(57.42, 0.77), () => {
    icon(405, 186)
    text('Passcheck', 540, 618, 116)
    text('Try the Hearth 10 sample', 540, 778, 60, white, 'Plain')
    layer(enter(57.68, 0.38), () => {
      rect(281, 886, 518, 518, 48, white)
      c.drawImage(img.qr, 301, 906, 478, 478)
    })
    layer(enter(60.05), () => text('Free. No account needed.', 540, 1550, 56, mint))
  })
}
const file = dir + '/picture.mp4'
if (preview.length) {
  for (const time of preview) {
    await render(Math.round(time * fps))
    writeFileSync(dir + '/at-' + time + '.jpg', screen.toBuffer('image/jpeg', 96))
  }
} else {
  const ff = spawn(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      W + 'x' + H,
      '-r',
      String(fps),
      '-i',
      '-',
      '-vf',
      'scale=out_color_matrix=bt709,format=yuv420p',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-threads',
      '6',
      '-crf',
      '16',
      file
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] }
  )
  const done = once(ff, 'close')
  for (let f = 0; f < 64 * fps; f++) {
    await render(f)
    if (!ff.stdin.write(Buffer.from(screen.data()))) await once(ff.stdin, 'drain')
    if (f % 150 === 0) console.log(f / fps + ' s')
  }
  ff.stdin.end()
  if ((await done)[0]) throw Error('Encoding failed')
}
