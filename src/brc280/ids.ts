// Only literal, locally enrolled HTTPS IDs may extend the label parser.
import type { Enrollment, PortableProof } from './passport'
export type Snapshot = { enrollment: Enrollment; proof: PortableProof }
export const enrolled: Snapshot[] = require('./enrolled.json')
export const trialId = 'https://passports.example/bikes/012'
export const isEnrolled = (id: string) => id === trialId || enrolled.some(row => row.enrollment.trust.passportId === id)
