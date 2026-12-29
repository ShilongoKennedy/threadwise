export function eur(value: number, digits = 2): string {
  return new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function eurKg(value: number): string {
  return `${eur(value, 2)}/kg`
}

export function num(value: number, digits = 0): string {
  return new Intl.NumberFormat('en-IE', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value)
}

export function pct(value: number, digits = 1): string {
  return `${(value * 100).toFixed(digits)}%`
}

export function signedEur(value: number, digits = 0): string {
  const abs = eur(Math.abs(value), digits)
  if (value > 0) return `+${abs}`
  if (value < 0) return `−${abs}`
  return abs
}

export function mt(value: number, digits = 1): string {
  return `${num(value, digits)} MT`
}
