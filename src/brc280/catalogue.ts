import { enrolled, type Snapshot } from './ids'
import { createPassportReader } from './registry'
import type { Verifier } from '../client'
// Install approved public snapshots here, never private files or wallet keys.
export const trial: Snapshot = require('./trial.json')
export const snapshots = [trial, ...enrolled]
export const catalogue = (client: Verifier) => createPassportReader(client, snapshots)
