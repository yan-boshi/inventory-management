import pool from '../config/database.js'

const uniqueValues = (rows, type) => [...new Set(
  rows
    .filter(row => Number(row.source_bill_type) === type && row.source_bill_id)
    .map(row => row.source_bill_id)
)]

const queryIn = async (conn, sql, values) => {
  if (values.length === 0) return []
  const [rows] = await conn.query(sql, [values])
  return rows
}

// 应收账款：来源单据为出库单/销售退货单，合同号优先取来源单据，缺失时回退销售订单
export async function attachReceivableContractNumbers(rows, conn = pool) {
  if (!Array.isArray(rows) || rows.length === 0) return rows

  const deliveryNumbers = uniqueValues(rows, 1)
  const returnNumbers = uniqueValues(rows, 2)

  const deliveryOrders = await queryIn(
    conn,
    `SELECT d.order_number,
            COALESCE(NULLIF(d.contract_number, ''), so.contract_number) AS contract_number
     FROM delivery_orders d
     LEFT JOIN sales_orders so ON so.sales_order_id = d.sales_order_id
     WHERE d.order_number IN (?)`,
    deliveryNumbers
  )
  const returnOrders = await queryIn(
    conn,
    `SELECT o.order_number,
            COALESCE(
              NULLIF(o.contract_number, ''),
              d.contract_number,
              so.contract_number
            ) AS contract_number
     FROM outbound_return_orders o
     LEFT JOIN delivery_orders d ON d.delivery_order_id = o.source_order_id
     LEFT JOIN sales_orders so ON so.sales_order_id = d.sales_order_id
     WHERE o.order_number IN (?)`,
    returnNumbers
  )

  const keyMap = new Map()
  for (const row of deliveryOrders) keyMap.set(`1:${row.order_number}`, row.contract_number || '')
  for (const row of returnOrders) keyMap.set(`2:${row.order_number}`, row.contract_number || '')

  return rows.map(row => ({
    ...row,
    contract_number: keyMap.get(`${Number(row.source_bill_type)}:${row.source_bill_id}`) || ''
  }))
}

// 应付账款：来源单据为入库单/采购退货单，合同号优先取来源单据，缺失时回退采购订单
export async function attachPayableContractNumbers(rows, conn = pool) {
  if (!Array.isArray(rows) || rows.length === 0) return rows

  const warehousingNumbers = uniqueValues(rows, 1)
  const returnNumbers = uniqueValues(rows, 2)

  const warehousingOrders = await queryIn(
    conn,
    `SELECT w.order_number,
            COALESCE(NULLIF(w.contract_number, ''), po.contract_number) AS contract_number
     FROM warehousing_orders w
     LEFT JOIN purchase_orders po ON po.purchase_order_id = w.purchase_order_id
     WHERE w.order_number IN (?)`,
    warehousingNumbers
  )
  const returnOrders = await queryIn(
    conn,
    `SELECT o.order_number,
            COALESCE(
              NULLIF(o.contract_number, ''),
              w.contract_number,
              po.contract_number
            ) AS contract_number
     FROM inbound_return_orders o
     LEFT JOIN warehousing_orders w ON w.warehousing_order_id = o.source_order_id
     LEFT JOIN purchase_orders po ON po.purchase_order_id = w.purchase_order_id
     WHERE o.order_number IN (?)`,
    returnNumbers
  )

  const keyMap = new Map()
  for (const row of warehousingOrders) keyMap.set(`1:${row.order_number}`, row.contract_number || '')
  for (const row of returnOrders) keyMap.set(`2:${row.order_number}`, row.contract_number || '')

  return rows.map(row => ({
    ...row,
    contract_number: keyMap.get(`${Number(row.source_bill_type)}:${row.source_bill_id}`) || ''
  }))
}
