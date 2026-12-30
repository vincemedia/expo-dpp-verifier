import { build } from 'esbuild'
import { cpSync, writeFileSync, readFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const root = JSON.parse(readFileSync('package.json'))
const out = 'dist/packages'
for (const path of [out, 'dist/types']) rmSync(path, { recursive: true, force: true })
execFileSync('node_modules/.bin/tsc', ['-p', 'packages'], { stdio: 'inherit' })
const core = '@passcheck/verifier-core'
for (const layer of ['core', 'react', 'ui']) {
  const name = 'verifier-' + layer
  const dir = out + '/' + name
  mkdirSync(dir, { recursive: true })
  const entry = 'packages/' + name + '/index'
  await build({
    entryPoints: [entry + (layer === 'ui' ? '.tsx' : '.ts')],
    outfile: dir + '/index.js',
    bundle: true,
    banner: { js: 'const process = globalThis.process ?? {env:{}}' },
    format: 'esm',
    platform: 'neutral',
    mainFields: ['module', 'main'],
    target: 'es2022',
    jsx: 'automatic',
    external: ['@bsv/*', 'react', 'react-native', core],
    plugins:
      layer === 'core'
        ? [
            {
              name: 'clean-defaults',
              setup(b) {
                b.onLoad({ filter: /(?:enrolled|issuer-directory|organisation)\.json$/ }, ({ path }) => ({
                  contents: path.endsWith('organisation.json') ? '{}' : '[]',
                  loader: 'json'
                }))
              }
            }
          ]
        : []
  })
  const types = dir + '/types'
  cpSync('dist/types/' + entry + '.d.ts', types + '/' + entry + '.d.ts')
  if (layer === 'core') cpSync('dist/types/src', types + '/src', { recursive: true })
  for (const path of readdirSync(types, { recursive: true }).filter(x => x.endsWith('.d.ts'))) {
    const file = types + '/' + path
    writeFileSync(file, readFileSync(file, 'utf8').replace(/from '([.][^']+)'/g, "from '$1.js'"))
  }
  const peers =
    layer === 'core' ? {} : { [core]: root.version, react: '>=18', ...(layer === 'ui' && { 'react-native': '>=0.76' }) }
  writeFileSync(
    dir + '/package.json',
    JSON.stringify(
      {
        name: '@passcheck/' + name,
        version: root.version,
        license: 'Apache-2.0',
        type: 'module',
        main: './index.js',
        types: './types/' + entry + '.d.ts',
        peerDependencies: peers,
        ...(layer === 'core' && {
          dependencies: Object.fromEntries(
            ['@bsv/sdk', '@bsv/dpp-protocol', '@bsv/templates'].map(key => [key, root.dependencies[key]])
          )
        })
      },
      null,
      2
    )
  )
  for (const file of ['LICENSE', 'PATENTS', 'NOTICE']) cpSync(file, dir + '/' + file)
  execFileSync('npm', ['pack', '--silent', '--pack-destination', out, './' + dir], { stdio: 'inherit' })
}
