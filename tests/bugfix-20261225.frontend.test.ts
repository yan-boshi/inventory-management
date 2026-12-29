import { describe, expect, it, vi } from 'vitest'
import {
  applyCurrencyTaxChange,
  applyDefaultTaxRate,
  getDefaultTaxRateByCurrency
} from '@/utils/currencyTax'
import {
  buildCurrencyNameMap,
  getCurrencyDisplayName,
  resolveEntityCurrency
} from '@/utils/currency'
import { createActivatedRefresh } from '@/utils/activatedRefresh'
import { formatInvoiceDates, normalizeInvoiceDates } from '@/utils/date'

describe('2026-12-25 前端逻辑测试', () => {
  it('Bug2/3: 人民币默认税率 13%，外币默认税率 0%', () => {
    expect(getDefaultTaxRateByCurrency('CNY')).toBe(13)
    expect(getDefaultTaxRateByCurrency('cny')).toBe(13)
    expect(getDefaultTaxRateByCurrency('USD')).toBe(0)
    expect(getDefaultTaxRateByCurrency('EUR')).toBe(0)
    expect(getDefaultTaxRateByCurrency('HKD')).toBe(0)
    expect(getDefaultTaxRateByCurrency(undefined)).toBe(13)
    expect(getDefaultTaxRateByCurrency('')).toBe(13)

    const items = [{ tax_rate: 13 }, { tax_rate: 13 }]
    expect(applyDefaultTaxRate(items, 'USD')).toBe(0)
    expect(items.every(item => item.tax_rate === 0)).toBe(true)
    expect(applyDefaultTaxRate(items, 'CNY')).toBe(13)
    expect(items.every(item => item.tax_rate === 13)).toBe(true)
  })

  it('Bug2/3: 切换币种会重置每行税率并逐行重算金额', () => {
    const items = [{ tax_rate: 13 }, { tax_rate: 13 }]
    const recalculate = vi.fn()
    expect(applyCurrencyTaxChange(items, 'USD', recalculate)).toBe(0)
    expect(items.map(i => i.tax_rate)).toEqual([0, 0])
    expect(recalculate.mock.calls.map(c => c[0])).toEqual([0, 1])
    expect(applyCurrencyTaxChange(items, 'CNY', recalculate)).toBe(13)
    expect(items.map(i => i.tax_rate)).toEqual([13, 13])
    expect(recalculate).toHaveBeenCalledTimes(4)
  })

  it('Bug1: 币种列按代码映射为中文名称，未知代码原样显示', () => {
    const map = buildCurrencyNameMap([
      { currency_code: 'CNY', currency_name: '人民币' },
      { currency_code: 'USD', currency_name: '美元' }
    ])
    expect(getCurrencyDisplayName('USD', map)).toBe('美元')
    expect(getCurrencyDisplayName('CNY', map)).toBe('人民币')
    expect(getCurrencyDisplayName('JPY', map)).toBe('JPY')
    expect(getCurrencyDisplayName('', map)).toBe('')
    expect(getCurrencyDisplayName(null, map)).toBe('')
  })

  it('Bug2/3: 选择客户/供应商后只有币种不同才切换', () => {
    expect(resolveEntityCurrency('CNY', 'USD')).toBe('USD')
    expect(resolveEntityCurrency('USD', 'usd')).toBeUndefined()
    expect(resolveEntityCurrency('CNY', '')).toBeUndefined()
    expect(resolveEntityCurrency('CNY', null)).toBeUndefined()
    expect(resolveEntityCurrency('CNY', '  EUR ')).toBe('EUR')
  })

  it('Bug4: keep-alive 页面首次激活不重复加载，再次激活才刷新', () => {
    const refresh = vi.fn()
    const onActivated = createActivatedRefresh(refresh)
    onActivated()
    expect(refresh).not.toHaveBeenCalled()
    onActivated()
    expect(refresh).toHaveBeenCalledTimes(1)
    onActivated()
    expect(refresh).toHaveBeenCalledTimes(2)
  })

  it('开票日期支持多条记录汇总展示与保存', () => {
    expect(formatInvoiceDates('2026-12-20、2026-12-21')).toBe('2026-12-20、2026-12-21')
    expect(formatInvoiceDates('2026-12-20,2026-12-21')).toBe('2026-12-20、2026-12-21')
    expect(formatInvoiceDates('')).toBe('-')
    expect(normalizeInvoiceDates('2026-12-20,2026-12-21')).toBe('2026-12-20、2026-12-21')
    expect(normalizeInvoiceDates('')).toBe('')
  })
})
