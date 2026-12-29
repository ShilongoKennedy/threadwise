export type ProductId =
  | 'beef'
  | 'lamb'
  | 'pork'
  | 'poultry'
  | 'fish'
  | 'cheese'
  | 'butter'
  | 'apples'
  | 'citrus'
  | 'coffee'
  | 'cocoa'
  | 'tea'
  | 'rice'
  | 'oliveoil'
  | 'wine'
  | 'apparel'
  | 'textiles'
  | 'footwear'
  | 'furniture'
  | 'electronics'
  | 'pharma'
  | 'autoparts'

export type ProductMode = 'Ambient' | 'Chilled' | 'Frozen'

export interface Product {
  id: ProductId
  name: string
  family: string
  modes: ProductMode[]
  fob: number
  wholesale: number
  shelfLife: Record<ProductMode, number>
  spoil: Record<ProductMode, number>
  cold: boolean
  coldTarget: Record<ProductMode, string>
  mfnRate: number
  mfnSpecific: number
  airRate: number
}

export const PRODUCTS: Product[] = [
  meat('beef', 'Beef', 14.5, 24, 0.128, 3.034),
  meat('lamb', 'Lamb', 12.8, 22, 0.128, 3.034),
  meat('pork', 'Pork', 4.8, 9.2, 0.15, 0),
  meat('poultry', 'Poultry', 3.6, 7.4, 0.12, 0),
  meat('fish', 'Fish and seafood', 8.4, 15.5, 0.08, 0),
  chilled('cheese', 'Cheese', 6.2, 11.4, 180, 0.08),
  chilled('butter', 'Butter', 5.6, 9.8, 240, 0.06),
  chilled('apples', 'Apples', 1.35, 2.8, 150, 0.07),
  chilled('citrus', 'Citrus', 1.15, 2.5, 90, 0.08),
  ambient('coffee', 'Coffee', 4.8, 9.6, 0.075),
  ambient('cocoa', 'Cocoa', 3.9, 8.1, 0.08),
  ambient('tea', 'Tea', 3.4, 7.2, 0.032),
  ambient('rice', 'Rice', 0.85, 1.7, 0.065),
  ambient('oliveoil', 'Olive oil', 4.6, 8.4, 0.12),
  ambient('wine', 'Wine', 5.4, 11.2, 0.12),
  ambient('apparel', 'Apparel', 18, 36, 0.12),
  ambient('textiles', 'Textiles', 6.8, 12.4, 0.08),
  ambient('footwear', 'Footwear', 22, 42, 0.11),
  ambient('furniture', 'Furniture', 4.2, 9.6, 0.027),
  ambient('electronics', 'Consumer electronics', 48, 78, 0.02),
  {
    id: 'pharma',
    name: 'Packaged medicines',
    family: 'Health',
    modes: ['Chilled'],
    fob: 86,
    wholesale: 132,
    shelfLife: { Ambient: 0, Chilled: 540, Frozen: 0 },
    spoil: { Ambient: 0, Chilled: 0.004, Frozen: 0 },
    cold: true,
    coldTarget: { Ambient: '—', Chilled: '2–8°C', Frozen: '—' },
    mfnRate: 0,
    mfnSpecific: 0,
    airRate: 4.8,
  },
  ambient('autoparts', 'Vehicle parts', 11.5, 21, 0.035),
]

function meat(
  id: ProductId,
  name: string,
  fob: number,
  wholesale: number,
  mfnRate: number,
  mfnSpecific: number,
): Product {
  return {
    id,
    name,
    family: 'Food',
    modes: ['Chilled', 'Frozen'],
    fob,
    wholesale,
    shelfLife: { Ambient: 0, Chilled: 105, Frozen: 540 },
    spoil: { Ambient: 0, Chilled: 0.01, Frozen: 0.002 },
    cold: true,
    coldTarget: { Ambient: '—', Chilled: '0–2°C', Frozen: '−18°C' },
    mfnRate,
    mfnSpecific,
    airRate: 3.2,
  }
}

function chilled(
  id: ProductId,
  name: string,
  fob: number,
  wholesale: number,
  shelf: number,
  mfnRate: number,
): Product {
  return {
    id,
    name,
    family: 'Food',
    modes: ['Chilled'],
    fob,
    wholesale,
    shelfLife: { Ambient: 0, Chilled: shelf, Frozen: 0 },
    spoil: { Ambient: 0, Chilled: 0.012, Frozen: 0 },
    cold: true,
    coldTarget: { Ambient: '—', Chilled: '0–4°C', Frozen: '—' },
    mfnRate,
    mfnSpecific: 0,
    airRate: 3.4,
  }
}

function ambient(
  id: ProductId,
  name: string,
  fob: number,
  wholesale: number,
  mfnRate: number,
): Product {
  return {
    id,
    name,
    family:
      id === 'coffee' ||
      id === 'cocoa' ||
      id === 'tea' ||
      id === 'rice' ||
      id === 'oliveoil' ||
      id === 'wine'
        ? 'Food'
        : 'Goods',
    modes: ['Ambient'],
    fob,
    wholesale,
    shelfLife: { Ambient: 720, Chilled: 0, Frozen: 0 },
    spoil: { Ambient: 0.002, Chilled: 0, Frozen: 0 },
    cold: false,
    coldTarget: { Ambient: 'Ambient', Chilled: '—', Frozen: '—' },
    mfnRate,
    mfnSpecific: 0,
    airRate: 2.6,
  }
}

export function productById(id: ProductId): Product {
  return PRODUCTS.find((item) => item.id === id) ?? PRODUCTS[0]
}

export function modeFor(product: Product, mode: ProductMode): ProductMode {
  return product.modes.includes(mode) ? mode : product.modes[0]
}
