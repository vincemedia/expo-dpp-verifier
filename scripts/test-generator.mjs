import { execFileSync } from 'node:child_process'
import { readFileSync, mkdtempSync, existsSync, rmSync } from 'node:fs'
import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
const root = mkdtempSync(tmpdir() + '/pc-check-')
try {
  const dest = root + '/own-reader'
  const run = (...opts) =>
    execFileSync(
      'node_modules/.bin/tsx',
      ['scripts/create-passcheck.ts', dest, '--id', 'org.example.reader', ...opts],
      { stdio: 'pipe' }
    )
  assert.throws(() => run('--accent', '#fffee0'))
  assert.throws(() => run('--network', 'prod'))
  assert.equal(existsSync(dest), false)
  run('--name', 'My Reader', '--network', 'main', '--purpose', 'resale', '--config', 'examples/organisation.json')
  const read = path => JSON.parse(readFileSync(dest + '/' + path, 'utf8'))
  assert.equal(read('app.json').expo.name, 'My Reader')
  assert.equal(read('src/organisation.json').purpose, 'resale')
  assert.equal(read('src/organisation.json').network, 'main')
  assert.deepEqual(read('src/issuer-directory.json'), [])
  assert.deepEqual(read('src/brc280/enrolled.json'), [])
  assert.equal(existsSync(dest + '/docs/organisation.md'), true)
  for (const folder of ['.env', '.git', '.github', 'node_modules', 'android', 'ios', 'issuer/data'])
    assert.equal(existsSync(dest + '/' + folder), false)
  assert.throws(() => run())
  assert.equal(read('app.json').expo.name, 'My Reader')
  console.log('CLI isolation, flags, validation and overwrite checks passed')
} finally {
  rmSync(root, { recursive: true, force: true })
}
