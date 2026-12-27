const paths = ['/01/', '/passport/', '/u/']
function passportHost(origin) {
  const u = new URL(origin)
  if (u.protocol !== 'https:' || u.origin !== origin || u.port || !u.hostname.includes('.'))
    throw Error('Use an HTTPS passport origin without a path or port')
  return u.hostname
}
function files(config, team, fingerprint) {
  if (!/^[A-Z0-9]{10}$/.test(team ?? '') || !/^([\dA-F]{2}:){31}[\dA-F]{2}$/i.test(fingerprint ?? ''))
    throw Error('Set APPLE_TEAM_ID and ANDROID_SIGNING_SHA256 for the release build')
  return {
    'apple-app-site-association': {
      applinks: {
        details: [
          { appIDs: [team + '.' + config.ios.bundleIdentifier], components: paths.map(path => ({ '/': path + '*' })) }
        ]
      }
    },
    'assetlinks.json': [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: config.android.package,
          sha256_cert_fingerprints: [fingerprint.toUpperCase()]
        }
      }
    ]
  }
}
module.exports = { paths, passportHost, files }
