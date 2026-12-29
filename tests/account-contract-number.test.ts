import { randomUUID } from 'node:crypto'
import { afterAll, afterEach, describe, expect, it } from 'vitest'
import pool from '../server/config/database.js'
import {
  getAllReceivables,
  getReceivableById
} from '../server/controllers/receivableController.js'
import {
  getAllPayables,
  getPayableById
} from '../server/controllers/payableController.js'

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

afterEach(async () => {
  await pool.query("DELETE FROM receivables WHERE source_bill_id LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM payables WHERE source_bill_id LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM delivery_orders WHERE order_number LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM warehousing_orders WHERE order_number LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM sales_orders WHERE order_number LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM outbound_return_orders WHERE order_number LIKE 'TEST-ACC-%'")
  await pool.query("DELETE FROM inbound_return_orders WHERE order_number LIKE 'TEST-ACC-%'")
})

afterAll(async () => {
  await pool.end()
})

describe('应收账款/应付账款合同号列', () => {
  it('应收列表和详情返回出库单/销售退货单对应合同号', async () => {
    const salesOrderId = randomUUID()
    const deliveryOrderNumber = `TEST-ACC-DO-${suffix()}`
    const deliveryId = randomUUID()
    const receivableId = randomUUID()
    const contractFromSalesOrder = `TEST-ACC-SO-CON-${suffix()}`
    await pool.query(
      `INSERT INTO sales_orders (sales_order_id, order_number, contract_number, customer_name, customer_code, payment_method, status, currency)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [salesOrderId, `TEST-ACC-SO-${suffix()}`, contractFromSalesOrder, '测试客户', 'TEST-ACC-CUST', '电汇', '1', 'CNY']
    )
    // 出库单合同号为空时回退到关联销售订单的合同号
    await pool.query(
      `INSERT INTO delivery_orders (delivery_order_id, order_number, contract_number, sales_order_id, customer_name)
       VALUES (?, ?, ?, ?, ?)`,
      [deliveryId, deliveryOrderNumber, '', salesOrderId, '测试客户']
    )
    await pool.query(
      `INSERT INTO receivables (receivable_id, customer_id, customer_name, source_bill_type, source_bill_id, amount, received_amount, balance_amount, status, billing_status, handling_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [receivableId, 'TEST-ACC-CUST', '测试客户', 1, deliveryOrderNumber, 100, 0, 100, 0, 0, 0]
    )

    const listRes = createRes()
    await getAllReceivables({ query: { source_bill_id: deliveryOrderNumber } }, listRes)
    expect(listRes.body.data.find((row: any) => row.receivable_id === receivableId)?.contract_number).toBe(contractFromSalesOrder)

    const detailRes = createRes()
    await getReceivableById({ params: { id: receivableId } }, detailRes)
    expect(detailRes.body.data.contract_number).toBe(contractFromSalesOrder)

    // 销售退货单来源
    const returnNumber = `TEST-ACC-OR-${suffix()}`
    const returnContract = `TEST-ACC-OR-CON-${suffix()}`
    const returnReceivableId = randomUUID()
    await pool.query(
      'INSERT INTO outbound_return_orders (outbound_return_id, order_number, contract_number) VALUES (?, ?, ?)',
      [randomUUID(), returnNumber, returnContract]
    )
    await pool.query(
      `INSERT INTO receivables (receivable_id, customer_id, customer_name, source_bill_type, source_bill_id, amount, received_amount, balance_amount, status, billing_status, handling_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [returnReceivableId, 'TEST-ACC-CUST', '测试客户', 2, returnNumber, 100, 0, 100, 0, 0, 0]
    )
    const returnRes = createRes()
    await getReceivableById({ params: { id: returnReceivableId } }, returnRes)
    expect(returnRes.body.data.contract_number).toBe(returnContract)
  })

  it('应付列表和详情返回入库单/采购退货单对应合同号', async () => {
    const warehousingNumber = `TEST-ACC-WH-${suffix()}`
    const warehousingId = randomUUID()
    const payableId = randomUUID()
    const contractNumber = `TEST-ACC-WH-CON-${suffix()}`
    await pool.query(
      `INSERT INTO warehousing_orders (warehousing_order_id, order_number, contract_number, customer_name)
       VALUES (?, ?, ?, ?)`,
      [warehousingId, warehousingNumber, contractNumber, '测试供应商']
    )
    await pool.query(
      `INSERT INTO payables (payable_id, supplier_id, supplier_name, source_bill_type, source_bill_id, amount, received_amount, balance_amount, status, billing_status, handling_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [payableId, 'TEST-ACC-SUP', '测试供应商', 1, warehousingNumber, 200, 0, 200, 0, 0, 0]
    )

    const listRes = createRes()
    await getAllPayables({ query: { source_bill_id: warehousingNumber } }, listRes)
    expect(listRes.body.data.find((row: any) => row.payable_id === payableId)?.contract_number).toBe(contractNumber)

    const detailRes = createRes()
    await getPayableById({ params: { id: payableId } }, detailRes)
    expect(detailRes.body.data.contract_number).toBe(contractNumber)

    const returnNumber = `TEST-ACC-IR-${suffix()}`
    const returnContract = `TEST-ACC-IR-CON-${suffix()}`
    const returnPayableId = randomUUID()
    await pool.query(
      'INSERT INTO inbound_return_orders (inbound_return_id, order_number, contract_number) VALUES (?, ?, ?)',
      [randomUUID(), returnNumber, returnContract]
    )
    await pool.query(
      `INSERT INTO payables (payable_id, supplier_id, supplier_name, source_bill_type, source_bill_id, amount, received_amount, balance_amount, status, billing_status, handling_fee)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [returnPayableId, 'TEST-ACC-SUP', '测试供应商', 2, returnNumber, 200, 0, 200, 0, 0, 0]
    )
    const returnRes = createRes()
    await getPayableById({ params: { id: returnPayableId } }, returnRes)
    expect(returnRes.body.data.contract_number).toBe(returnContract)
  })
})
