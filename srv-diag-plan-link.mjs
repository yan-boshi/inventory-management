// 只读：查 XSD-RK-261023-002 的完整字段 + 合同 SECN261022-2 下的采购单
const BASE = process.env.BASE_URL || 'http://47.115.77.82'
const toArr = v => {
  try {
    const a = typeof v === 'string' ? JSON.parse(v) : v
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}

const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: process.env.API_USER || 'admin', password: process.env.API_PASS || 'admin123' })
})
const token = (await loginRes.json()).data.token

async function getAll(path) {
  const out = []
  for (let page = 1; page <= 100; page++) {
    const res = await fetch(`${BASE}${path}?page=${page}&pageSize=100`, { headers: { Authorization: `Bearer ${token}` } })
    const body = await res.json()
    const rows = body.data || []
    out.push(...rows)
    if (out.length >= (body.pagination?.total ?? out.length) || rows.length === 0) break
  }
  return out
}

const [plans, pos] = await Promise.all([getAll('/api/inbound-plans'), getAll('/api/purchase-orders')])

const target = plans.filter(p => p.plan_number === 'XSD-RK-261023-002' || p.plan_number === 'XSD-RK-261009-002')
for (const pl of target) {
  console.log(`=== ${pl.plan_number} ===`)
  console.log('  purchase_order_id:', JSON.stringify(pl.purchase_order_id))
  console.log('  contract_number  :', JSON.stringify(pl.contract_number))
  console.log('  supplier_name    :', JSON.stringify(pl.supplier_name))
  console.log('  entry_date       :', JSON.stringify(pl.entry_date))
  console.log('  plan_items       :', JSON.stringify(toArr(pl.plan_items)).slice(0, 400))
}

console.log('\n=== 合同 SECN261022-2 / 编号含 SECN261022 的采购单 ===')
for (const p of pos) {
  if ((p.contract_number || '').includes('SECN261022') || (p.order_number || '').includes('SECN261022')) {
    console.log(`  PO ${p.order_number} | 合同 ${p.contract_number} | 供应商 ${p.supplier_name} | 明细 ${JSON.stringify(toArr(p.purchase_items)).slice(0, 300)}`)
  }
}

console.log('\n=== 所有计划的归属状态（NULL vs 悬空 vs 正常）===')
const poIds = new Set(pos.map(p => p.purchase_order_id))
let nullLink = 0, dangling = 0, ok = 0
for (const pl of plans) {
  if (!pl.purchase_order_id) nullLink++
  else if (!poIds.has(pl.purchase_order_id)) {
    dangling++
    console.log(`  悬空: ${pl.plan_number} → purchase_order_id=${pl.purchase_order_id}（采购单已不存在）`)
  } else ok++
}
console.log(`正常关联 ${ok} / purchase_order_id 为空 ${nullLink} / 指向已删采购单 ${dangling}`)
