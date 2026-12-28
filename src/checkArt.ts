// Fixed vector layers shared by the browser and the phone. Coordinates and
// travel are in the same 320 × 240 viewBox. No passport data enters the SVG.
export const checkSteps = [
  'Finding the passport',
  'Checking the history',
  'Looking for newer updates',
  'Comparing public records'
] as const

const layer = (body: string, dx = 0, dy = 0, tilt = 0, slow = false) => ({
  xml: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" fill="none">${body}</svg>`,
  dx,
  dy,
  tilt,
  slow
})

const colours = (id: string, light: string, dark: string) => `<defs>
  <linearGradient id="${id}" x1="20%" y1="0%" x2="75%" y2="100%">
    <stop offset="0%" stop-color="${light}"/><stop offset="100%" stop-color="${dark}"/>
  </linearGradient></defs>`
const blue = (id: string) => colours(id, '#8999ff', '#3947ac')
const backdrop = layer(`
  <circle cx="158" cy="121" r="105" fill="#8794f2" opacity=".12"/>
  <ellipse cx="161" cy="217" rx="98" ry="7" fill="#6671bd" opacity=".13"/>
  <circle cx="255" cy="168" r="4" fill="#94a1f2"/>
  <circle cx="76" cy="41" r="4" fill="#ffbe63"/>`)
const stars = layer(
  `
  <path d="M47 93q1 12 12 13-11 1-12 13-1-12-12-13 11-1 12-13M257 46q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11" fill="#8893ed"/>
  <path d="M68 168q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10" fill="#ffc36d"/>`,
  0,
  5,
  -3,
  true
)
const paper = colours('paper', '#ffffff', '#e9edff')
const sheet = `
  <rect x="94" y="36" width="132" height="172" rx="16" fill="#26337d" opacity=".1"/>
  <rect x="94" y="30" width="132" height="172" rx="16" fill="#bdc8f4"/>
  <rect x="94" y="26" width="132" height="172" rx="16" fill="url(#paper)" stroke="#d7ddfe"/>`
const cover = `
  <g transform="rotate(-13 146 120)">
    <rect x="79" y="41" width="126" height="166" rx="15" fill="#3946a5"/>
    <rect x="79" y="36" width="126" height="166" rx="15" fill="url(#cover)"/>
    <path d="M93 42v151" stroke="#fff" opacity=".36" stroke-width="2"/>
  </g>`
const bars = `<path d="M110 139v33m6-33v33m10-33v33m5-33v33m10-33v33m7-33v33m6-33v33m10-33v33m7-33v33m9-33v33m6-33v33m11-33v33m7-33v33m6-33v33" stroke="#455389" stroke-width="2"/>
  <path d="M121 139v33m15-33v33m23-33v33m16-33v33m16-33v33" stroke="#455389" stroke-width="4"/>`
const passport = layer(
  blue('cover') +
    paper +
    cover +
    `
  <g transform="rotate(7 160 112)">
    ${sheet}
    <rect x="110" y="43" width="37" height="37" rx="10" fill="url(#cover)"/>
    <g stroke="white" stroke-width="1.7">
      <circle cx="128.5" cy="61.5" r="11"/>
      <ellipse cx="128.5" cy="61.5" rx="5" ry="11"/>
      <path d="M118 61.5h21"/>
    </g>
    <path d="M159 54h48" stroke="#4655b5" stroke-width="7" stroke-linecap="round"/>
    <path d="M159 68h32m-78 31h92m-92 15h64" stroke="#bfcaef" stroke-width="6" stroke-linecap="round"/>
    ${bars}
  </g>`
)
const lens = layer(
  blue('lens') +
    `
  <g transform="rotate(5 185 128)">
    <path d="m213 161 46 39" stroke="#293681" stroke-width="16"/>
    <path d="m231 176 29 24" stroke="url(#lens)" stroke-width="25" stroke-linecap="round"/>
    <path d="m233 171 29 24" stroke="#9aa7fe" stroke-width="4" stroke-linecap="round"/>
    <circle cx="184" cy="132" r="47" fill="#354281" opacity=".15"/>
    <circle cx="184" cy="126" r="46" fill="#f3f8ff" fill-opacity=".72" stroke="url(#lens)" stroke-width="10"/>
    <circle cx="184" cy="126" r="39" stroke="#d6e0ff" stroke-width="3"/>
    <path d="M151 118q5-17 21-23" stroke="white" stroke-width="6" stroke-linecap="round"/>
  </g>`,
  19,
  14,
  2
)

const label = layer(
  blue('frame') +
    paper +
    `
  <g transform="rotate(-7 160 120)">
    <rect x="64" y="63" width="192" height="128" rx="19" fill="#354299"/>
    <rect x="64" y="58" width="192" height="128" rx="19" fill="url(#frame)"/>
    <rect x="75" y="69" width="170" height="106" rx="11" fill="url(#paper)"/>
    <g transform="translate(-80 -120) scale(1.5)">${bars}</g>
    <path d="M89 153h35m12 0h22m12 0h34" stroke="#b4bfe8" stroke-width="7" stroke-linecap="round"/>
  </g>`
)
const beam = (width: number) =>
  layer(
    `<g stroke-linecap="round">
  <path d="M${160 - width / 2} 118h${width}" stroke="#6375fe" stroke-width="20" opacity=".14"/>
  <path d="M${160 - width / 2} 118h${width}" stroke="white" stroke-width="7"/>
  <path d="M${160 - width / 2} 118h${width}" stroke="#5364e8" stroke-width="4"/>
  <circle cx="${160 + width / 2}" cy="118" r="5" fill="#5364e8"/>
  </g>`,
    0,
    39
  )

const timeline = layer(
  blue('cover') +
    paper +
    cover +
    `
  <g transform="rotate(6 160 112)">
    ${sheet}
    <path d="M114 51h63" stroke="#4b5aba" stroke-width="8" stroke-linecap="round"/>
    <path d="M118 79v73" stroke="#bac5f6" stroke-width="4"/>
    ${[80, 116, 152]
      .map(
        (y, i) => `<circle cx="118" cy="${y}" r="8" fill="url(#cover)"/>
      <path d="M138 ${y - 3}h${i === 1 ? 49 : 66}M138 ${y + 9}h38" stroke="#bcc7ed" stroke-width="6" stroke-linecap="round"/>`
      )
      .join('')}
  </g>`
)
const pen = layer(
  blue('pen') +
    colours('gold', '#ffe3a2', '#f4ac49') +
    `
  <g transform="rotate(38 211 137)">
    <rect x="201" y="65" width="26" height="122" rx="12" fill="#243383" opacity=".15"/>
    <rect x="198" y="61" width="26" height="119" rx="11" fill="url(#pen)"/>
    <path d="M198 169h26l-11 29q-2 4-4 0Z" fill="url(#gold)"/>
    <path d="m206 190 5 12 5-12Z" fill="#293678"/>
    <path d="M198 83h26" stroke="#ffe0a0" stroke-width="7"/>
    <path d="M204 97v61" stroke="#a9b5ff" stroke-width="4" stroke-linecap="round"/>
  </g>`,
  10,
  -4,
  4
)

const inbox = layer(
  blue('box') +
    `
  <rect x="73" y="68" width="174" height="137" rx="20" fill="url(#box)"/>
  <rect x="85" y="80" width="150" height="96" rx="12" fill="#354297"/>`
)
const update = layer(
  paper +
    `
  <g transform="rotate(-7 160 106)">
    ${sheet}
    <path d="M116 54h54" stroke="#4655b5" stroke-width="8" stroke-linecap="round"/>
    <path d="M116 76h87m-87 14h69m-69 14h76" stroke="#c1caed" stroke-width="6" stroke-linecap="round"/>
  </g>`,
  0,
  12
)
const envelope = layer(
  blue('mail') +
    `
  <path d="M73 105 160 157 247 105v79q0 21-21 21H94q-21 0-21-21Z" fill="#38469f"/>
  <path d="M73 101 160 153 247 101v79q0 21-21 21H94q-21 0-21-21Z" fill="url(#mail)"/>
  <path d="m78 193 65-48m34 0 65 48" stroke="#38469f" stroke-opacity=".38" stroke-width="3"/>
  <path d="m74 103 86 51 86-51" stroke="#a8b4ff" stroke-width="4" stroke-linejoin="round"/>
  <circle cx="221" cy="157" r="43" fill="#fff" stroke="#4451b5" stroke-width="8"/>
  <circle cx="221" cy="157" r="36" stroke="#d8dffe" stroke-width="2"/>
  <path d="M221 135v22l16 9" stroke="#394698" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="221" cy="157" r="5" fill="#ffb452"/>`
)

const records = layer(
  paper +
    blue('head') +
    [-1, 1]
      .map(
        side => `
  <g transform="translate(${side * 59} 7) rotate(${side * 7} 160 114) translate(32 23) scale(.8)">
    ${sheet}
    <rect x="110" y="44" width="100" height="24" rx="7" fill="url(#head)"/>
    <path d="M114 88h82m-82 16h56m-56 16h90" stroke="#bcc7ed" stroke-width="7" stroke-linecap="round"/>
    ${bars}
  </g>`
      )
      .join('')
)

export const checkScenes = {
  find: [backdrop, passport, stars, lens],
  lookup: [backdrop, label, stars, beam(185)],
  history: [backdrop, timeline, stars, pen],
  updates: [backdrop, inbox, update, envelope, stars],
  compare: [backdrop, records, stars, beam(244)]
}
export type CheckScene = keyof typeof checkScenes
export function checkScene(step: number, label: string): CheckScene {
  if (step === 0 && label === 'Looking up the product and serial numbers') return 'lookup'
  return (['find', 'history', 'updates', 'compare'] as const)[step] ?? 'find'
}
