import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import pool from '../server/config/database.js'
import {
  createSettlement,
  updateSettlement,
  deleteSettlement
} from '../server/controllers/settlementController.js'
import { syncSalesOrderInvoices } from '../server/utils/salesInvoiceSync.js'

const createdStatementIds: string[] = []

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

const suffix = () => `${Date.now()}${Math.floor(Math.random() * 100000)}`

async function createScenario() {
  const customerId = `TEST-INV-CUST-${suffix()}`
  const salesOrderId = randomUUID()
  const salesOrderNumber = `TEST-INV-SO-${suffix()}`
  const contractNumber = `TEST-INV-C-${suffix()}`
  const deliveryOrderId = randomUUID()
  const deliveryOrderNumber = `TEST-INV-DO-${suffix()}`
  const receivableId = randomUUID()

  await pool.query(
    `INSERT INTO sales_orders
     (sales_order_id, order_number, contract_number, customer_name, customer_code, payment_method, sales_items, status, sales_date, currency)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      salesOrderId,
      salesOrderNumber,
      contractNumber,
      '测试开票客户',
      customerId,
      '电汇',
      JSON.stringify([
        { product_code: 'P', product_name: '测试商品P', quantity: 10, outbound_quantity: 10, status: 2, invoice_date: '', invoice_number: '' },
        { product_code: 'Q', product_name: '测试商品Q', quantity: 5, outbound_quantity: 5, status: 2, invoice_date: '', invoice_number: '' }
      ]),
      '2',
      '2026-12-01',
      'CNY'
    ]
  )
  await pool.query(
    `INSERT INTO delivery_orders
     (delivery_order_id, order_number, contract_number, sales_order_id, customer_name, delivery_items, delivery_time, entry_date, currency, total_amount)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      deliveryOrderId,
      deliveryOrderNumber,
      contractNumber,
      salesOrderId,
      '测试开票客户',
      JSON.stringify([{ product_code: 'P', product_name: '测试商品P', quantity: 10, tax_included_price: 100, amount: 1000, specification: '规格P' }]),
      '2026-12-01 10:00:00',
      '2026-12-01',
      'CNY',
      1000
    ]
  )
  await pool.query(
    `INSERT INTO receivables
     (receivable_id, customer_id, customer_name, source_bill_type, source_bill_id, amount, received_amount, balance_amount, status, billing_status, handling_fee)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [receivableId, customerId, '测试开票客户', 1, deliveryOrderNumber, 1000, 0, 1000, 0, 0, 0]
  )

  return { customerId, salesOrderId, deliveryOrderId, deliveryOrderNumber, receivableId }
}

function buildStatementPayload(scenario: any, invoiceRecords: any[]) {
  return {
    type: 1,
    entity_id: scenario.customerId,
    entity_name: '测试开票客户',
    settlement_date: '2026-12-01',
    payment_method: '电汇',
    sales_amount: 1000,
    total_amount: 1000,
    is_invoiced: 1,
    invoiced_amount: invoiceRecords.reduce((sum, record) => sum + (Number(record.invoiced_amount) || 0), 0),
    uninvoiced_amount: 0,
    billing_status: 1,
    document_date: '2026-12-20',
    remarks: '开票同步测试',
    items: [{
      source_type: 1,
      source_id: scenario.receivableId,
      amount: 1000,
      delivery_date: '2026-12-01',
      delivery_number: scenario.deliveryOrderNumber,
      product_code: 'P',
      product_name: '测试商品P',
      product_model: 'M',
      product_description: '规格P',
      quantity: 10,
      currency: 'CNY',
      unit: '件',
      unit_price: 100,
      amount_with_tax: 1000,
      remarks: ''
    }],
    invoice_records: invoiceRecords
  }
}

async function getSalesItems(salesOrderId: string) {
  const [rows] = await pool.query('SELECT sales_items FROM sales_orders WHERE sales_order_id = ?', [salesOrderId])
  return JSON.parse(rows[0]?.sales_items || '[]')
}

afterEach(async () => {
  const ids = createdStatementIds.splice(0)
  if (ids.length > 0) {
    await pool.query('DELETE FROM settlement_invoice_records WHERE statement_id IN (?)', [ids])
    await pool.query('DELETE FROM settlement_statement_items WHERE statement_id IN (?)', [ids])
    await pool.query('DELETE FROM settlement_statements WHERE statement_id IN (?)', [ids])
  }
  await pool.query("DELETE FROM receivables WHERE customer_id LIKE 'TEST-INV-%'")
  await pool.query("DELETE FROM delivery_orders WHERE order_number LIKE 'TEST-INV-%'")
  await pool.query("DELETE FROM sales_orders WHERE order_number LIKE 'TEST-INV-%'")
})

afterAll(async () => {
  await pool.end()
})

describe('对账单开票记录同步到销售订单', () => {
  it('创建对账单时，把所有开票记录的开票日期/发票号码同步到销售订单对应商品行', async () => {
    const scenario = await createScenario()
    const resObj = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-20', invoice_number: 'INV-A', invoiced_amount: 600, uninvoiced_amount: 400 },
        { invoice_date: '2026-12-21', invoice_number: 'INV-B', invoiced_amount: 400, uninvoiced_amount: 0 }
      ])
    }, resObj)
    expect(resObj.statusCode).toBe(201)
    createdStatementIds.push(resObj.body.data.statement_id)

    const items = await getSalesItems(scenario.salesOrderId)
    const itemP = items.find((item: any) => item.product_code === 'P')
    const itemQ = items.find((item: any) => item.product_code === 'Q')
    expect(itemP.invoice_date).toBe('2026-12-20、2026-12-21')
    expect(itemP.invoice_number).toBe('INV-A、INV-B')
    expect(itemQ.invoice_date).toBe('')
    expect(itemQ.invoice_number).toBe('')
  })

  it('编辑对账单替换开票记录后，销售订单开票字段按最新记录重建', async () => {
    const scenario = await createScenario()
    const createResObj = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-20', invoice_number: 'INV-OLD', invoiced_amount: 1000, uninvoiced_amount: 0 }
      ])
    }, createResObj)
    const statementId = createResObj.body.data.statement_id
    createdStatementIds.push(statementId)

    const updateResObj = createRes()
    await updateSettlement({
      params: { id: statementId },
      body: {
        invoice_records: [
          { invoice_date: '2026-12-25', invoice_number: 'INV-NEW', invoiced_amount: 1000, uninvoiced_amount: 0 }
        ]
      }
    }, updateResObj)
    expect(updateResObj.statusCode).toBe(200)

    const items = await getSalesItems(scenario.salesOrderId)
    const itemP = items.find((item: any) => item.product_code === 'P')
    expect(itemP.invoice_date).toBe('2026-12-25')
    expect(itemP.invoice_number).toBe('INV-NEW')
  })

  it('删除对账单后，销售订单上由该对账单同步的开票字段被清空', async () => {
    const scenario = await createScenario()
    const createResObj = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-20', invoice_number: 'INV-DEL', invoiced_amount: 1000, uninvoiced_amount: 0 }
      ])
    }, createResObj)
    const statementId = createResObj.body.data.statement_id

    const deleteResObj = createRes()
    await deleteSettlement({ params: { id: statementId } }, deleteResObj)
    expect(deleteResObj.statusCode).toBe(200)

    const items = await getSalesItems(scenario.salesOrderId)
    const itemP = items.find((item: any) => item.product_code === 'P')
    expect(itemP.invoice_date).toBe('')
    expect(itemP.invoice_number).toBe('')
  })

  it('同一销售订单关联多张对账单时，所有开票记录都会汇总同步', async () => {
    const scenario = await createScenario()
    const firstRes = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-20', invoice_number: 'INV-ONE', invoiced_amount: 500, uninvoiced_amount: 500 }
      ])
    }, firstRes)
    createdStatementIds.push(firstRes.body.data.statement_id)

    const secondRes = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-22', invoice_number: 'INV-TWO', invoiced_amount: 500, uninvoiced_amount: 0 }
      ])
    }, secondRes)
    createdStatementIds.push(secondRes.body.data.statement_id)

    let items = await getSalesItems(scenario.salesOrderId)
    let itemP = items.find((item: any) => item.product_code === 'P')
    expect(itemP.invoice_date).toBe('2026-12-20、2026-12-22')
    expect(itemP.invoice_number).toBe('INV-ONE、INV-TWO')

    // 删除其中一张对账单，另一张的开票记录仍需保留
    const deleteResObj = createRes()
    await deleteSettlement({ params: { id: secondRes.body.data.statement_id } }, deleteResObj)
    expect(deleteResObj.statusCode).toBe(200)
    items = await getSalesItems(scenario.salesOrderId)
    itemP = items.find((item: any) => item.product_code === 'P')
    expect(itemP.invoice_date).toBe('2026-12-20')
    expect(itemP.invoice_number).toBe('INV-ONE')
  })

  it('历史回填：清空销售订单开票字段后全量同步可恢复所有对账单开票记录', async () => {
    const scenario = await createScenario()
    const createResObj = createRes()
    await createSettlement({
      body: buildStatementPayload(scenario, [
        { invoice_date: '2026-12-18', invoice_number: 'INV-BACKFILL', invoiced_amount: 1000, uninvoiced_amount: 0 }
      ])
    }, createResObj)
    createdStatementIds.push(createResObj.body.data.statement_id)

    // 模拟历史未同步/被清空的数据
    const items = await getSalesItems(scenario.salesOrderId)
    const cleared = items.map((item: any) => ({ ...item, invoice_date: '', invoice_number: '' }))
    await pool.query('UPDATE sales_orders SET sales_items = ? WHERE sales_order_id = ?', [JSON.stringify(cleared), scenario.salesOrderId])

    const result = await syncSalesOrderInvoices(pool)
    expect(result.updated).toBeGreaterThanOrEqual(1)
    const restoredItems = await getSalesItems(scenario.salesOrderId)
    const itemP = restoredItems.find((item: any) => item.product_code === 'P')
    expect(itemP.invoice_date).toBe('2026-12-18')
    expect(itemP.invoice_number).toBe('INV-BACKFILL')
  })

  it('销售订单已无关联开票记录时，定向同步会清空旧开票字段', async () => {
    const scenario = await createScenario()
    const items = await getSalesItems(scenario.salesOrderId)
    const stale = items.map((item: any) => ({
      ...item,
      invoice_date: '2026-01-01',
      invoice_number: 'INV-STALE'
    }))
    await pool.query('UPDATE sales_orders SET sales_items = ? WHERE sales_order_id = ?', [JSON.stringify(stale), scenario.salesOrderId])

    await syncSalesOrderInvoices(pool, new Set([scenario.salesOrderId]))
    const clearedItems = await getSalesItems(scenario.salesOrderId)
    expect(clearedItems.every((item: any) => item.invoice_date === '' && item.invoice_number === '')).toBe(true)
  })
})
