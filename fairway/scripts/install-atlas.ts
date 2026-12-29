import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { installCountries, type CountryShape } from '../src/geo.ts'
import { LAND_BITS } from '../src/landMask.ts'
import { installAtlas } from '../src/seaRoute.ts'

export function installAtlasFromDisk() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '../src')
  const countries = JSON.parse(readFileSync(join(dir, 'countries.json'), 'utf8')) as CountryShape[]
  const mask = Uint8Array.from(Buffer.from(LAND_BITS, 'base64'))
  installAtlas(countries, mask)
  installCountries(countries)
}
