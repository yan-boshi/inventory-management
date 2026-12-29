import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import pool from '../server/config/database.js'
import {
  createSupplier,
  updateSupplier,
  getAllSuppliersList
} from '../server/controllers/supplierController.js'
import { getDeliveryExpenseReport } from '../server/controllers/deliveryExpenseReportController.js'
import { getWarehousingExpenseReport } from '../server/controllers/warehousingExpenseReportController.js'
import { getUndeliveredSalesOrders } from '../server/controllers/deliveryOrderController.js'
import { getPurchaseOrdersForWarehousing } from '../server/controllers/warehousingOrderController.js'
import { updateSalesOrderPurchaseStatus } from '../server/utils/salesPurchaseStatus.js'
import { syncOutboundPlanForReturn } from '../server/controllers/outboundReturnController.js'
import { updatePurchaseOrder } from '../server/controllers/purchaseOrderController.js'
import SalesOrder from '../server/models/SalesOrder.js'
import PurchaseOrder from '../server/models/PurchaseOrder.js'

function createRes() {
  const res: any = { statusCode: 200, body: undefined }
  res.status = (code: number) => {
    res.statusCode = code
    return res
  }
  res.json = (body: any) => {
    res.body = body
    return res
  }
  return res
}

const cleanup = async () => {
  await pool.query("DELETE FROM suppliers WHERE supplier_code LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM outbound_return_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM inbound_return_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM delivery_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM warehousing_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM sales_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM purchase_orders WHERE order_number LIKE 'TEST-FIX-%'")
  await pool.query("DELETE FROM outbound_plans WHERE plan_number LIKE 'TEST-FIX-%'")
}

const suffix = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`

afterEach(async () => {
  await cleanup()
})

afterAll(async () => {
  await pool.end()
})

describe('2026-12-25 bug fixes', () => {
  it('Bug1: 供应商币种（及国家/地区）可新增、编辑，并在下拉列表中返回', async () => {
    const code = `TEST-FIX-SUP-${suffix()}`
    const createResObj = createRes()
    await createSupplier({
      body: {
        supplier_name: '测试供应商币种',
        supplier_code: code,
        currency: 'USD',
        country: '美国',
        region: '加州'
      },
      user: { username: 'tester' }
    }, createResObj)
    expect(createResObj.statusCode).toBe(201)
    const id = createResObj.body?.data?.supplier_id
    expect(id).toBeTruthy()
    expect(createResObj.body.data.currency).toBe('USD')

    const updateResObj = createRes()
    await updateSupplier({
      params: { id },
      body: { currency: 'EUR' },
      user: { username: 'tester' }
    }, updateResObj)
    expect(updateResObj.statusCode).toBe(200)
    expect(updateResObj.body.data.currency).toBe('EUR')

    const listResObj = createRes()
    await getAllSuppliersList({}, listResObj)
    const listed = listResObj.body.data.find((s: any) => s.supplier_id === id)
    expect(listed?.currency).toBe('EUR')
  })

  it('Bug4: 出库/入库明细表按原单号可同时查到原单和其退货单', async () => {
    const deliveryId = randomUUID()
    const deliveryOrderNumber = `TEST-FIX-DO-${suffix()}`
    const outboundReturnId = randomUUID()
    const outboundReturnNumber = `TEST-FIX-OR-${suffix()}`
    await pool.query(
      `INSERT INTO delivery_orders
       (delivery_order_id, order_number, customer_name, delivery_items, delivery_time, entry_date, currency, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        deliveryId,
        deliveryOrderNumber,
        '测试客户',
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', specifications: 'TEST-SPEC', unit: '件', quantity: 2, tax_included_price: 10, total_price: 20 }]),
        '2026-12-01 10:00:00',
        '2026-12-01',
        'CNY',
        20
      ]
    )
    await pool.query(
      `INSERT INTO outbound_return_orders
       (outbound_return_id, order_number, source_order_id, source_order_number, contract_number, customer_name, return_items, total_amount, return_time, entry_date, currency, return_person)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        outboundReturnId,
        outboundReturnNumber,
        deliveryId,
        deliveryOrderNumber,
        null,
        '测试客户',
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', specifications: 'TEST-SPEC', unit: '件', quantity: 1, unit_price: 10, tax_included_price: 10, amount_with_tax: 10, tax_rate: 13 }]),
        10,
        '2026-12-02 10:00:00',
        '2026-12-02',
        'CNY',
        'tester'
      ]
    )

    const deliveryRes = createRes()
    await getDeliveryExpenseReport({ query: { orderNumber: deliveryOrderNumber } }, deliveryRes)
    const deliveryRows = deliveryRes.body?.data || []
    expect(deliveryRows.some((r: any) => r.order_number === deliveryOrderNumber && r.order_type === '出库')).toBe(true)
    expect(deliveryRows.some((r: any) => r.order_number === outboundReturnNumber && r.order_type === '出库退货')).toBe(true)

    const warehousingId = randomUUID()
    const warehousingOrderNumber = `TEST-FIX-WO-${suffix()}`
    const inboundReturnId = randomUUID()
    const inboundReturnNumber = `TEST-FIX-IR-${suffix()}`
    await pool.query(
      `INSERT INTO warehousing_orders
       (warehousing_order_id, order_number, customer_name, warehousing_items, warehousing_time, entry_date, currency, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        warehousingId,
        warehousingOrderNumber,
        '测试供应商',
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', model: 'TEST-MODEL', unit: '件', quantity: 3, tax_included_price: 5, total_price: 15 }]),
        '2026-12-01 10:00:00',
        '2026-12-01',
        'CNY',
        15
      ]
    )
    await pool.query(
      `INSERT INTO inbound_return_orders
       (inbound_return_id, order_number, source_order_id, source_order_number, contract_number, supplier_name, return_items, total_amount, return_time, entry_date, currency, return_person)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        inboundReturnId,
        inboundReturnNumber,
        warehousingId,
        warehousingOrderNumber,
        null,
        '测试供应商',
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', specifications: 'TEST-MODEL', unit: '件', quantity: 1, unit_price: 5, tax_included_price: 5, amount_with_tax: 5, tax_rate: 13 }]),
        5,
        '2026-12-02 10:00:00',
        '2026-12-02',
        'CNY',
        'tester'
      ]
    )

    const warehousingRes = createRes()
    await getWarehousingExpenseReport({ query: { orderNumber: warehousingOrderNumber } }, warehousingRes)
    const warehousingRows = warehousingRes.body?.data || []
    expect(warehousingRows.some((r: any) => r.order_number === warehousingOrderNumber && r.order_type === '入库')).toBe(true)
    expect(warehousingRows.some((r: any) => r.order_number === inboundReturnNumber && r.order_type === '入库退货')).toBe(true)
  })

  it('Bug5: 新增出库单的销售订单选项按明细剩余量判断，不依赖滞后的主表 status', async () => {
    const staleId = randomUUID()
    const staleOrderNumber = `TEST-FIX-SO-STALE-${suffix()}`
    const fullId = randomUUID()
    const fullOrderNumber = `TEST-FIX-SO-FULL-${suffix()}`
    const base = {
      customer_name: '测试客户',
      customer_code: 'TEST-CUSTOMER',
      payment_method: '电汇'
    }
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [staleId, staleOrderNumber, base.customer_name, base.customer_code, base.payment_method,
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', quantity: 5, outbound_quantity: 2, status: 3 }]), '2', '2026-12-01', 'CNY']
    )
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [fullId, fullOrderNumber, base.customer_name, base.customer_code, base.payment_method,
        JSON.stringify([{ product_code: 'T-CODE', product_name: '测试商品', quantity: 5, outbound_quantity: 5, status: 2 }]), '3', '2026-12-01', 'CNY']
    )
    const resObj = createRes()
    await getUndeliveredSalesOrders({}, resObj)
    const ids = (resObj.body?.data || []).map((o: any) => o.sales_order_id)
    // 主表状态滞后为已全部出库，但明细仍有剩余 → 应出现（Bug5 场景）
    expect(ids).toContain(staleId)
    // 已全部出库 → 不应出现
    expect(ids).not.toContain(fullId)
  })

  it('状态一致性: 新增入库单的采购订单选项同样按明细剩余量判断，不依赖滞后的主表 status', async () => {
    const staleId = randomUUID()
    const staleNumber = `TEST-FIX-PO-STALE-${suffix()}`
    const fullId = randomUUID()
    const fullNumber = `TEST-FIX-PO-FULL-${suffix()}`
    const base = { supplier_name: '测试供应商', supplier_code: 'TEST-SUPPLIER' }
    await pool.query(
      `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [staleId, staleNumber, base.supplier_name, base.supplier_code,
        JSON.stringify([{ product_code: 'P', quantity: 5, inbound_quantity: 2, status: 3 }]), '2']
    )
    await pool.query(
      `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fullId, fullNumber, base.supplier_name, base.supplier_code,
        JSON.stringify([{ product_code: 'P', quantity: 5, inbound_quantity: 5, status: 2 }]), '3']
    )
    const resObj = createRes()
    await getPurchaseOrdersForWarehousing({}, resObj)
    const ids = (resObj.body?.data || []).map((o: any) => o.purchase_order_id)
    expect(ids).toContain(staleId)
    expect(ids).not.toContain(fullId)
  })

  it('状态一致性: 一张采购单关联多个销售订单时，采购状态按各订单分摊数量计算', async () => {
    const so1 = randomUUID()
    const so2 = randomUUID()
    const so1Number = `TEST-FIX-SO-MULTI1-${suffix()}`
    const so2Number = `TEST-FIX-SO-MULTI2-${suffix()}`
    const poId = randomUUID()
    const poNumber = `TEST-FIX-PO-MULTI-${suffix()}`
    const base = { customer_name: '测试客户', customer_code: 'TEST-CUSTOMER', payment_method: '电汇' }
    const soItems = JSON.stringify([{ product_code: 'P', product_name: '测试商品', quantity: 10, outbound_quantity: 0, status: 1, purchase_status: 1 }])
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [so1, so1Number, base.customer_name, base.customer_code, base.payment_method, soItems, '1', '2026-12-01', 'CNY']
    )
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [so2, so2Number, base.customer_name, base.customer_code, base.payment_method, soItems, '1', '2026-12-01', 'CNY']
    )
    await pool.query(
      `INSERT INTO purchase_orders
       (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status, related_sales_order_id, related_sales_orders)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        poId,
        poNumber,
        '测试供应商',
        'TEST-SUPPLIER',
        JSON.stringify([{ product_code: 'P', product_name: '测试商品', quantity: 10, inbound_quantity: 0, status: 1 }]),
        '1',
        so1,
        JSON.stringify([
          { sales_order_id: so1, product_code: 'P', quantity: 5 },
          { sales_order_id: so2, product_code: 'P', quantity: 5 }
        ])
      ]
    )

    await updateSalesOrderPurchaseStatus(so1)
    await updateSalesOrderPurchaseStatus(so2)
    const [rows] = await pool.query('SELECT sales_order_id, sales_items FROM sales_orders WHERE sales_order_id IN (?, ?)', [so1, so2])
    for (const row of rows) {
      const items = JSON.parse(row.sales_items || '[]')
      // 每个订单分摊到 5，采购 10 件中的 5 件 → 部分采购
      expect(items[0].purchase_status).toBe(2)
    }
  })

  it('状态一致性: 出库退货会同步回补出库计划待出库数量与状态', async () => {
    const planId = randomUUID()
    const planNumber = `TEST-FIX-OP-${suffix()}`
    const deliveryId = randomUUID()
    const deliveryNumber = `TEST-FIX-DO-PLAN-${suffix()}`
    const salesOrderId = randomUUID()
    await pool.query(
      `INSERT INTO outbound_plans
       (outbound_plan_id, plan_number, sales_order_id, plan_items, status)
       VALUES (?, ?, ?, ?, ?)`,
      [
        planId,
        planNumber,
        salesOrderId,
        JSON.stringify([{ product_code: 'P', quantity: 1, sales_quantity: 2, outbound_status: 'partial' }]),
        'partial'
      ]
    )
    await pool.query(
      `INSERT INTO delivery_orders
       (delivery_order_id, order_number, customer_name, delivery_items, sales_order_id, delivery_time, entry_date)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [deliveryId, deliveryNumber, '测试客户', JSON.stringify([{ product_code: 'P', quantity: 1 }]), salesOrderId, '2026-12-01 10:00:00', '2026-12-01']
    )

    await syncOutboundPlanForReturn(deliveryId, [{ product_code: 'P', quantity: 1 }], 1, pool)
    let [plans] = await pool.query('SELECT plan_items, status FROM outbound_plans WHERE outbound_plan_id = ?', [planId])
    let items = JSON.parse(plans[0].plan_items || '[]')
    expect(items[0].quantity).toBe(2)
    expect(items[0].outbound_status).toBe('pending')
    expect(plans[0].status).toBe('pending')

    await syncOutboundPlanForReturn(deliveryId, [{ product_code: 'P', quantity: 1 }], -1, pool)
    ;[plans] = await pool.query('SELECT plan_items, status FROM outbound_plans WHERE outbound_plan_id = ?', [planId])
    items = JSON.parse(plans[0].plan_items || '[]')
    expect(items[0].quantity).toBe(1)
    expect(items[0].outbound_status).toBe('partial')
    expect(plans[0].status).toBe('partial')
  })

  it('状态一致性: 修改销售/采购订单数量后，明细行状态和订单状态按最新数量重新推导', async () => {
    const salesOrderId = randomUUID()
    const salesOrderNumber = `TEST-FIX-SO-QTY-${suffix()}`
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        salesOrderId,
        salesOrderNumber,
        '测试客户',
        'TEST-CUSTOMER',
        '电汇',
        JSON.stringify([{ product_code: 'P', quantity: 10, outbound_quantity: 0, status: 1 }]),
        '1',
        '2026-12-01',
        'CNY'
      ]
    )
    await SalesOrder.update(salesOrderId, {
      sales_items: JSON.stringify([{ product_code: 'P', quantity: 20, outbound_quantity: 5, status: 1 }])
    })
    const so = await SalesOrder.findById(salesOrderId)
    const soItems = JSON.parse(so.sales_items || '[]')
    expect(soItems[0].status).toBe(3)
    expect(String(so.status)).toBe('3')

    const poId = randomUUID()
    const poNumber = `TEST-FIX-PO-QTY-${suffix()}`
    await pool.query(
      `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        poId,
        poNumber,
        '测试供应商',
        'TEST-SUPPLIER',
        JSON.stringify([{ product_code: 'P', quantity: 10, inbound_quantity: 0, status: 1 }]),
        '1'
      ]
    )
    await PurchaseOrder.update(poId, {
      purchase_items: JSON.stringify([{ product_code: 'P', quantity: 20, inbound_quantity: 10, status: 1 }])
    })
    const po = await PurchaseOrder.findById(poId)
    const poItems = JSON.parse(po.purchase_items || '[]')
    expect(poItems[0].status).toBe(3)
    expect(String(po.status)).toBe('3')
  })

  it('状态一致性: 采购订单修改后数量低于已入库数量时拒绝保存（与销售订单校验对称）', async () => {
    const poId = randomUUID()
    const poNumber = `TEST-FIX-PO-LOWER-${suffix()}`
    await pool.query(
      `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        poId,
        poNumber,
        '测试供应商',
        'TEST-SUPPLIER',
        JSON.stringify([{ product_code: 'P', product_name: '测试商品', quantity: 10, inbound_quantity: 5, status: 3, tax_included_price: 1, tax_rate: 13 }]),
        '3'
      ]
    )
    const resObj = createRes()
    await updatePurchaseOrder({
      params: { id: poId },
      body: {
        purchase_items: [{ product_code: 'P', product_name: '测试商品', quantity: 4, inbound_quantity: 5, tax_included_price: 1, tax_rate: 13 }]
      }
    }, resObj)
    expect(resObj.statusCode).toBe(400)
    expect(String(resObj.body?.message || '')).toContain('低于已入库数量')
  })

  it('状态一致性: 订单状态始终按明细推导，历史存储 status 不再作为特殊状态绕过推导', async () => {
    const poId = randomUUID()
    const poNumber = `TEST-FIX-PO-LEGACY-${suffix()}`
    await pool.query(
      `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        poId,
        poNumber,
        '测试供应商',
        'TEST-SUPPLIER',
        JSON.stringify([{ product_code: 'P', quantity: 5, inbound_quantity: 2, status: 3 }]),
        '2'
      ]
    )
    expect(await PurchaseOrder.calculateStatus(poId)).toBe(3)

    // 若数据库尚未执行移除 status=4 的迁移，旧数据也应被按明细重新解释为 3
    const [cols] = await pool.query("SHOW COLUMNS FROM purchase_orders LIKE 'status'")
    const supportsLegacy4 = String(cols[0]?.Type || '').includes("'4'")
    if (supportsLegacy4) {
      const legacyId = randomUUID()
      await pool.query(
        `INSERT INTO purchase_orders (purchase_order_id, order_number, supplier_name, supplier_code, purchase_items, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          legacyId,
          `TEST-FIX-PO-LEGACY4-${suffix()}`,
          '测试供应商',
          'TEST-SUPPLIER',
          JSON.stringify([{ product_code: 'P', quantity: 5, inbound_quantity: 2, status: 3 }]),
          '4'
        ]
      )
      expect(await PurchaseOrder.calculateStatus(legacyId)).toBe(3)
    }
  })
})
