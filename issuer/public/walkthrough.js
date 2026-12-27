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
  const comparedEarlier = item.events?.slice(0, -1).some(e => confirmed(e.id))
  const step = comparedEarlier ? (confirmed(item.tip) ? 6 : 5) : confirmed(item.tip) ? 4 : 3
  return { step, product, item }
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
    ],
    [
      'Record a change',
      'Add a fictional repair or change the care instructions. Review and save the update.',
      'practice-update',
      'Record an update'
    ],
    [
      'Scan the new draft',
      'Compare the new code on your phone. The original code belongs to an earlier version.',
      'practice',
      'Compare updated QR'
    ]
  ]
  return (
    '<aside class="card"><div class="tag">Practice · ' +
    (step === 6 ? 'Complete' : 'Step ' + step + ' of 5') +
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
    (step === 6
      ? '<p>You matched two versions on your phone. Next, rehearse publication on Testnet.</p>' +
        btn('practice', 'Open passport', 'secondary', 'doc')
      : btn(actions[step - 1][2], actions[step - 1][3], 'secondary', 'arrow')) +
    (step === 1 ? btn('imports', 'Import a catalogue', 'plain', 'doc') : '') +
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
export function phoneForm(done, updated = false) {
  if (done)
    return (
      '<div class="practice complete" role="status"><strong>Draft matched</strong><p>You checked the same version on both devices. This practice label stays unpublished.</p>' +
      (!updated ? btn('update', 'Record an update', 'secondary', 'doc') : '') +
      btn('home', 'Back to catalogue', 'secondary', 'check') +
      '</div>'
    )
  return '<form class="practice" id="phone"><div class="tag">Compare this version</div><h3>Match this draft</h3><p>Scan the QR with Passcheck. Enter the six characters shown under the product name on your phone.</p><label>Code from phone<input name="code" maxlength="6" required pattern="[a-fA-F0-9]{6}" autocomplete="off" placeholder="6 characters"></label><p role="alert" id="code-error"></p><button>Compare code</button></form>'
}

export function readiness(data) {
  return (
    '<p>' +
    h(
      data.live
        ? (data.network === 'test' ? 'Testnet rehearsal' : 'Mainnet workspace') + ' · ' + data.host
        : 'Local drafts only. This guide never starts a live transaction.'
    ) +
    '</p>' +
    '<h3>1 · Prepare Testnet</h3><p>Use a separate installation with a registered publisher, secure storage, a funded test wallet and a public HTTPS label domain. Keep operator access private.</p>' +
    '<pre>BSV_NETWORK=testnet\nGS1_PREFIX=952\nINDEX_URL=https://dpp-overlay-testnet.bsvb.net</pre>' +
    '<p>Complete the server settings in the Studio guide. Never paste secrets into a sheet or the reader.</p>' +
    '<h3>2 · Rehearse with one fictional item</h3><p>Approve each write separately. Check the public link in a browser and on a second device using Testnet. Update and scan again. Retire the draft product and confirm printing stays locked.</p>' +
    '<h3>3 · Release one label</h3><p>Verify numbering rights and issuer authority independently. Provision a separate Mainnet installation. Confirm recovery, test a printed label and compare it to the physical item before releasing a batch.</p>'
  )
}
