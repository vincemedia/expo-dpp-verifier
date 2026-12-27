const { passportHost, paths } = require('./scripts/associations.cjs')
module.exports = ({ config }) => {
  const origin = process.env.EXPO_PUBLIC_PASSPORT_ORIGIN
  if (!origin) return config
  const host = passportHost(origin)
  return {
    ...config,
    ios: { ...config.ios, associatedDomains: ['applinks:' + host] },
    android: {
      ...config.android,
      intentFilters: [
        {
          action: 'VIEW',
          autoVerify: true,
          category: ['BROWSABLE', 'DEFAULT'],
          data: paths.map(pathPrefix => ({ host, scheme: 'https', pathPrefix }))
        }
      ]
    }
  }
}
