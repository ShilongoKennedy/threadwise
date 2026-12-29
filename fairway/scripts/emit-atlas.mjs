import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'public/atlas')
mkdirSync(out, { recursive: true })
copyFileSync(join(root, 'src/countries.json'), join(out, 'countries.json'))

const maskSource = readFileSync(join(root, 'src/landMask.ts'), 'utf8')
const match = maskSource.match(/LAND_BITS = '([^']+)'/)
if (!match) throw new Error('LAND_BITS missing from src/landMask.ts')
writeFileSync(join(out, 'land.bin'), Buffer.from(match[1], 'base64'))
