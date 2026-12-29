// 币种与默认税率规则：人民币默认 13%，外币默认 0%
export const DEFAULT_CNY_TAX_RATE = 13
export const DEFAULT_FOREIGN_TAX_RATE = 0

export function getDefaultTaxRateByCurrency(currency?: string | null): number {
  return String(currency || 'CNY').trim().toUpperCase() === 'CNY'
    ? DEFAULT_CNY_TAX_RATE
    : DEFAULT_FOREIGN_TAX_RATE
}

// 将一组明细行的税率重置为当前币种对应的默认税率
export function applyDefaultTaxRate<T extends { tax_rate?: number }>(
  items: T[],
  currency?: string | null
): number {
  const taxRate = getDefaultTaxRateByCurrency(currency)
  items.forEach(item => {
    item.tax_rate = taxRate
  })
  return taxRate
}

// 币种切换时：重置所有明细行默认税率，并逐行重算金额
export function applyCurrencyTaxChange<T extends { tax_rate?: number }>(
  items: T[],
  currency: string | null | undefined,
  recalculate: (index: number) => void
): number {
  const taxRate = applyDefaultTaxRate(items, currency)
  items.forEach((_, index) => recalculate(index))
  return taxRate
}
