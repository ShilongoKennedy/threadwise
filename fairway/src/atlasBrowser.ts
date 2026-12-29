import { assetUrl } from './assetUrl'
import { installCountries, type CountryShape } from './geo'
import { installAtlas } from './seaRoute'

let pending: Promise<void> | null = null

export function loadAtlas() {
  if (!pending) pending = load()
  return pending
}

async function load() {
  const [countries, mask] = await Promise.all([
    fetch(assetUrl('atlas/countries.json')).then((response) => {
      if (!response.ok) throw new Error('Chart data failed to load')
      return response.json() as Promise<CountryShape[]>
    }),
    fetch(assetUrl('atlas/land.bin')).then((response) => {
      if (!response.ok) throw new Error('Coast mask failed to load')
      return response.arrayBuffer()
    }),
  ])
  installAtlas(countries, new Uint8Array(mask))
  installCountries(countries)
}
