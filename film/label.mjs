import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
GlobalFonts.registerFromPath('../node_modules/@expo-google-fonts/outfit/600SemiBold/Outfit_600SemiBold.ttf', 'Title')
const page = createCanvas(1800, 702),
  c = page.getContext('2d')
c.fillStyle = '#fff'
c.fillRect(0, 0, page.width, page.height)
c.drawImage(await loadImage('../docs/hearth-10.png'), 22, 22)
c.fillStyle = '#071329'
for (const [label, size, y] of [
  ['Hearth 10', 200, 260],
  ['HOME BATTERY', 65, 398],
  ['792B7797E3D8', 92, 563]
]) {
  c.font = size + 'px Title'
  c.fillText(label, 727, y)
}
writeFileSync(process.argv[2] + '/label.png', page.toBuffer('image/png'))
