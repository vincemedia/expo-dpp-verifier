/** Create a transparent caption strip timed to the VTT cues, for players without subtitle controls. */
import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'

const dir = resolve(process.argv[2] || '../build/film')
GlobalFonts.registerFromPath('../node_modules/@expo-google-fonts/outfit/500Medium/Outfit_500Medium.ttf', 'Caption')
const seconds = s => s.split(':').reduce((n, d) => n * 60 + Number(d), 0)
const captions = readFileSync('../docs/media/passcheck.vtt', 'utf8').trim().split(/\n\n/).slice(1)
const strip = createCanvas(1080, 180)
const c = strip.getContext('2d')
c.font = '48px Caption'
c.textAlign = 'center'
c.textBaseline = 'middle'
const empty = Buffer.from(strip.data())
const cues = captions.map(cue => {
  const [stamp, ...lines] = cue.split('\n')
  const [start, end] = stamp.split(' --> ').map(seconds)
  const width = Math.min(1010, Math.ceil(Math.max(...lines.map(line => c.measureText(line).width))) + 64)
  const h = 40 + lines.length * 59
  c.clearRect(0, 0, 1080, 180)
  c.beginPath()
  c.roundRect(540 - width / 2, 90 - h / 2, width, h, 24)
  c.fillStyle = '#040b20ef'
  c.fill()
  c.fillStyle = 'white'
  lines.forEach((line, i) => c.fillText(line, 540, 90 + (i - (lines.length - 1) / 2) * 59, width - 54))
  return { start, end, pixels: Buffer.from(strip.data()) }
})
const ff = spawn(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-i',
    dir + '/passcheck.mp4',
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    '1080x180',
    '-r',
    '30',
    '-i',
    '-',
    '-filter_complex',
    '[0:v][1:v]overlay=0:1640:shortest=1[out]',
    '-map',
    '[out]',
    '-map',
    '0:a',
    '-c:a',
    'copy',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '18',
    '-threads',
    '6',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    dir + '/passcheck-captioned.mp4'
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] }
)
const done = once(ff, 'close')
for (let f = 0; f < 64 * 30; f++) {
  const cue = cues.find(({ start, end }) => f / 30 >= start && f / 30 < end)
  if (!ff.stdin.write(cue?.pixels || empty)) await once(ff.stdin, 'drain')
}
ff.stdin.end()
if ((await done)[0]) throw Error('Caption encode failed')
