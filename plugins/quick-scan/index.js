const fs = require('node:fs')
const path = require('node:path')
const { AndroidConfig, withAndroidManifest, withDangerousMod, withXcodeProject } = require('expo/config-plugins')
const withWidget = require('./widget')

const labels = {
  en: ['Quick Scan', 'Scan a product passport'],
  nl: ['Snel scannen', 'Scan een productpaspoort'],
  de: ['Schnellscan', 'Produktpass scannen'],
  fr: ['Scan rapide', 'Scanner un passeport produit'],
  es: ['Escaneo rápido', 'Escanear un pasaporte de producto']
}

function component(app, type, name, attributes, action, metadata) {
  const key = 'android:name'
  const list = (app[type] ??= [])
  const index = list.findIndex(entry => entry.$[key] === name)
  const entry = {
    $: { [key]: name, 'android:label': '@string/quick_scan_title', ...attributes },
    'intent-filter': [{ action: [{ $: { [key]: action } }] }],
    'meta-data': [{ $: metadata }]
  }
  if (index === -1) list.push(entry)
  else list[index] = entry
}

module.exports = config => {
  if (typeof config.scheme !== 'string' || !/^[a-z][a-z0-9+.-]*$/.test(config.scheme)) {
    throw new Error('Quick Scan requires one lowercase app URL scheme.')
  }
  const url = config.scheme + '://scan'
  // EAS needs to know about extension signing before the native project exists.
  const eas = ((config.extra ??= {}).eas ??= {})
  const experimental = ((eas.build ??= {}).experimental ??= {})
  const targets = ((experimental.ios ??= {}).appExtensions ??= [])
  if (!targets.some(target => target.targetName === 'QuickScan')) {
    targets.push({ targetName: 'QuickScan', bundleIdentifier: config.ios.bundleIdentifier + '.QuickScan' })
  }
  config = withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults)
    component(
      app,
      'receiver',
      '.QuickScanWidget',
      { 'android:exported': 'false' },
      'android.appwidget.action.APPWIDGET_UPDATE',
      { 'android:name': 'android.appwidget.provider', 'android:resource': '@xml/quick_scan_info' }
    )
    component(
      app,
      'service',
      '.QuickScanTile',
      {
        'android:exported': 'true',
        'android:permission': 'android.permission.BIND_QUICK_SETTINGS_TILE',
        'android:icon': '@drawable/quick_scan_icon'
      },
      'android.service.quicksettings.action.QS_TILE',
      { 'android:name': 'android.service.quicksettings.TOGGLEABLE_TILE', 'android:value': 'false' }
    )
    return mod
  })
  config = withDangerousMod(config, [
    'android',
    mod => {
      const root = path.join(mod.modRequest.platformProjectRoot, 'app/src/main')
      const pkg = mod.android.package
      const src = path.join(root, 'java', ...pkg.split('.'))
      fs.mkdirSync(src, { recursive: true })
      const kotlin = fs.readFileSync(path.join(__dirname, 'droid/QuickScan.kt'), 'utf8')
      fs.writeFileSync(path.join(src, 'QuickScan.kt'), kotlin.replace('__PACKAGE__', pkg).replace('__SCAN_URL__', url))
      fs.cpSync(path.join(__dirname, 'droid/res'), path.join(root, 'res'), { recursive: true })
      for (const [locale, [name, description]] of Object.entries(labels)) {
        const dir = path.join(root, 'res', locale === 'en' ? 'values' : 'values-' + locale)
        fs.mkdirSync(dir, { recursive: true })
        fs.writeFileSync(
          path.join(dir, 'quick_scan.xml'),
          '<resources><string name="quick_scan_title">' +
            name +
            '</string>' +
            '<string name="quick_scan_description">' +
            description +
            '</string></resources>\n'
        )
      }
      return mod
    }
  ])
  return withXcodeProject(config, mod => withWidget(mod, url, labels))
}
