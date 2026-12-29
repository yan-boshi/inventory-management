export interface CurrencyLike {
  currency_code: string
  currency_name: string
}

// 币种代码 -> 币种中文名称
export function buildCurrencyNameMap(currencies: CurrencyLike[]): Record<string, string> {
  const map: Record<string, string> = {}
  ;(currencies || []).forEach(cur => {
    if (cur?.currency_code) map[cur.currency_code] = cur.currency_name
  })
  return map
}

// 币种列显示：已维护币种显示中文名称，找不到则原样显示代码
export function getCurrencyDisplayName(
  code: string | null | undefined,
  map: Record<string, string>
): string {
  if (!code) return code || ''
  return map[code] || code
}

// 选择客户/供应商后，返回需要切换到的币种；未配置或与当前相同时不切换
export function resolveEntityCurrency(
  currentCurrency: string | null | undefined,
  entityCurrency: string | null | undefined
): string | undefined {
  const next = String(entityCurrency || '').trim()
  if (!next) return undefined
  if (next.toUpperCase() === String(currentCurrency || '').trim().toUpperCase()) return undefined
  return next
}
