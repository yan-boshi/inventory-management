// 只读诊断（线上 API 版）：登录后拉取 入库计划/采购订单/入库单/入库退货，做三本账对账
// 全程只读 GET，不写任何数据
const BASE = process.env.BASE_URL || 'http://47.115.77.82'
const USER = process.env.API_USER || 'admin'
const PASS = process.env.API_PASS || 'admin123'

const toArr = v => {
  try {
    const a = typeof v === 'string' ? JSON.parse(v) : v
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}
const r4 = x => Math.round(x * 10000) / 10000

async function get(path, token) {
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  })
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`)
  return res.json()
}

async function getAll(path, token) {
  // 逐页拉全量
  const out = []
  for (let page = 1; page <= 100; page++) {
    const body = await get(`${path}${path.includes('?') ? '&' : '?'}page=${page}&pageSize=100`, token)
    const rows = body.data || []
    out.push(...rows)
    const total = body.pagination?.total ?? out.length
    if (out.length >= total || rows.length === 0) break
  }
  return out
}

const login = await get('/api/auth/login', null).catch(() => null) // 试探测
const loginRes = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username: USER, password: PASS })
})
const loginBody = await loginRes.json()
if (!loginRes.ok || !loginBody?.data?.token) {
  console.error('登录失败:', loginRes.status, JSON.stringify(loginBody).slice(0, 200))
  process.exit(1)
}
const token = loginBody.data.token
console.log(`✅ 已登录 ${BASE}（用户 ${loginBody.data.user?.username}，角色 ${loginBody.data.user?.role}）`)

const [plans, pos, whs, irs] = await Promise.all([
  getAll('/api/inbound-plans', token),
  getAll('/api/purchase-orders', token),
  getAll('/api/warehousing-orders', token),
  getAll('/api/inbound-returns', token)
])
console.log(`数据量：入库计划 ${plans.length} / 采购订单 ${pos.length} / 入库单 ${whs.length} / 入库退货 ${irs.length}`)

// ---- 对账（与本地 db-diag-plan-reconcile.mjs 同口径） ----
const receivedByPO = new Map()
const receivedByContract = new Map()
const add = (map, key, qty) => { if (key) map.set(key, (map.get(key) || 0) + qty) }
for (const w of whs) {
  const qty = toArr(w.warehousing_items).reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0)
  add(receivedByPO, w.purchase_order_id, qty)
  add(receivedByContract, w.contract_number, qty)
}
for (const r of irs) {
  const qty = toArr(r.return_items).reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0)
  add(receivedByPO, r.source_order_id, -qty)
  add(receivedByContract, r.contract_number, -qty)
}

const poQty = new Map(), poIn = new Map()
for (const p of pos) {
  const items = toArr(p.purchase_items)
  poQty.set(p.purchase_order_id, items.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0))
  poIn.set(p.purchase_order_id, items.reduce((s, it) => s + (parseFloat(it.inbound_quantity) || 0), 0))
}
const poById = new Map(pos.map(p => [p.purchase_order_id, p]))

let badA = 0, badB = 0
console.log('\n=== A/B：计划 vs 采购单 ===')
for (const pl of plans) {
  const items = toArr(pl.plan_items)
  const pQty = items.reduce((s, it) => s + (parseFloat(it.purchase_quantity ?? it.quantity) || 0), 0)
  const pRem = items.reduce((s, it) => s + (parseFloat(it.quantity) || 0), 0)
  const po = poById.get(pl.purchase_order_id)
  if (!po) { console.log(`  ⚠ ${pl.plan_number}: 无关联采购单（孤儿计划）`); continue }
  const q = poQty.get(pl.purchase_order_id)
  const inn = poIn.get(pl.purchase_order_id)
  const okA = Math.abs(pQty - q) < 1e-6
  const okB = Math.abs(pRem - Math.max(0, q - inn)) < 1e-6
  if (!okA) badA++
  if (!okB) badB++
  if (!okA || !okB) console.log(`  ✗ ${pl.plan_number}: 计划采购${pQty} 待入库${pRem} | PO采购${q} 已入库${inn}${okA ? '' : ' [A不平]'}${okB ? '' : ' [B不平]'}`)
}
console.log(`A 不平: ${badA}；B 不平: ${badB}`)

console.log('\n=== C：合同合计口径（采购单已入库合计 vs 流水合计） ===')
const contracts = new Set([...poQty.keys()].map(id => poById.get(id)?.contract_number || ''))
let badC = 0
for (const c of contracts) {
  const poTotal = pos.filter(p => (p.contract_number || '') === c).reduce((s, p) => s + (poIn.get(p.purchase_order_id) || 0), 0)
  const actual = receivedByContract.get(c) || 0
  if (Math.abs(poTotal - actual) > 1e-6) {
    badC++
    console.log(`  ✗ 合同 ${c || '(空)'}: 已入库合计 ${r4(poTotal)} vs 流水合计 ${r4(actual)}`)
  }
}
console.log(`C 不平: ${badC} 个合同`)

// 附：入库单归属情况（决定修复脚本的归因难度）
let linked = 0
for (const w of whs) if (w.purchase_order_id) linked++
console.log(`\n入库单带 purchase_order_id: ${linked}/${whs.length}（缺归属的靠两遍归因）`)
if (!badA && !badB && !badC) console.log('\n=== 线上三本账已对平，无需修复 ===')
