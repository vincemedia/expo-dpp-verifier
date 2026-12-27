import { btn, h } from './ui.js'

export const exampleReference = '123456789'

// Resume from the actual catalogue. A phone confirmation belongs to one
// revision of one draft in the current tab, never to a live passport.
export function practiceStep(data, confirmed) {
  if (data.live) return
  const product = data.models.find(m => m.reference === exampleReference) ?? data.models[0]
  if (!product) return { step: 1 }
  const item = data.items.find(i => i.gtin === product.gtin && i.status === 'draft')
  if (!item) return { step: 2, product }
  return { step: confirmed(item.tip) ? 4 : 3, product, item }
}

export function guide(data, confirmed) {
  const progress = practiceStep(data, confirmed)
  if (!progress) return ''
  const { step, product, item } = progress
  const actions = [
    ['Save a product', 'Use the filled-in example or enter fictional details.', 'sample', 'Try an example'],
    ['Create a signed draft', product?.name || 'Give one item a serial number.', 'practice', 'Add a serial'],
    [
      'Scan with Passcheck',
      item ? 'Compare the code on your phone for ' + item.serial + '.' : 'Compare the code on your phone.',
      'practice',
      'Open draft QR'
    ]
  ]
  return (
    '<aside class="card"><div class="tag">Practice · ' +
    (step === 4 ? 'Complete' : 'Step ' + step + ' of 3') +
    '</div><h2>Try your first passport</h2><ol class="steps">' +
    actions
      .map(
        ([title, text], i) =>
          '<li ' +
          (i + 1 === step ? 'aria-current="step"' : '') +
          '><span class="num ' +
          (i + 1 < step ? 'done' : '') +
          '">' +
          (i + 1 < step ? '✓' : i + 1) +
          '</span><div><strong>' +
          h(title) +
          '</strong>' +
          (i + 1 === step ? '<p>' + h(text) + '</p>' : '') +
          '</div></li>'
      )
      .join('') +
    '</ol>' +
    (step === 4
      ? '<p>You matched this draft on your phone. Try recording a repair and scan the updated version.</p>' +
        btn('practice', 'Open passport', 'secondary', 'doc')
      : btn(actions[step - 1][2], actions[step - 1][3], 'secondary', 'arrow')) +
    btn('help', 'Publication requirements', 'plain', 'check') +
    '</aside>'
  )
}

export function sampleSerial(data, product) {
  if (data.live) return ''
  const taken = new Set(data.items.filter(i => i.gtin === product.gtin).map(i => i.serial))
  let n = 1
  while (taken.has('DEMO-' + n)) n++
  return 'DEMO-' + n
}
export function matchesPhone(check, tip, code) {
  return (
    check?.publicCheck === 'offline' &&
    check.ok === true &&
    check.tip === tip &&
    /^[a-f0-9]{64}$/.test(tip) &&
    code.trim().toUpperCase() === tip.slice(0, 6).toUpperCase()
  )
}
export function phoneForm(done) {
  if (done)
    return (
      '<div class="practice complete" role="status"><strong>Draft matched</strong><p>You checked the same version on both devices. This practice label stays unpublished.</p>' +
      btn('home', 'Back to catalogue', 'secondary', 'check') +
      '</div>'
    )
  return '<form class="practice" id="phone"><div class="tag">Last step</div><h3>Match this draft</h3><p>Scan the QR with Passcheck. Enter the six characters shown under the product name on your phone.</p><label>Code from phone<input name="code" maxlength="6" required pattern="[a-fA-F0-9]{6}" autocomplete="off" placeholder="6 characters"></label><p role="alert" id="code-error"></p><button>Compare code</button></form>'
}
