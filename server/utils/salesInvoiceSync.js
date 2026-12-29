import pool from '../config/database.js'

// 销售订单明细上多个开票记录的汇总分隔符（与前端展示拆分规则保持一致）
export const INVOICE_VALUE_SEPARATOR = '、'

const parseJsonArray = (value) => {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const queryIn = async (conn, sql, values) => {
  const list = [...new Set((values || []).filter(Boolean))]
  if (list.length === 0) return []
  const [rows] = await conn.query(sql, [list])
  return rows
}

/**
 * 解析对账单明细对应的销售订单及销售商品行。
 * 链路：对账单明细 source_id -> 应收单 -> 出库单/销售退货单 -> 销售订单
 * 兼容历史出库单没有 sales_order_id 的情况，按合同号+商品代码匹配销售订单。
 * 返回 [{ statementId, salesOrderId, productKeys }]
 */
const resolveItemTargets = async (conn, items) => {
  const results = []
  if (!items.length) return results

  const receivableIds = items
    .filter(item => Number(item.source_type) === 1 && item.source_id)
    .map(item => item.source_id)
  const receivables = await queryIn(
    conn,
    'SELECT receivable_id, source_bill_type, source_bill_id, customer_id, customer_name FROM receivables WHERE receivable_id IN (?)',
    receivableIds
  )
  const receivableMap = new Map(receivables.map(row => [row.receivable_id, row]))

  const deliveryNumbers = new Set()
  const returnNumbers = new Set()
  for (const item of items) {
    if (item.delivery_number) deliveryNumbers.add(item.delivery_number)
    const receivable = receivableMap.get(item.source_id)
    if (!receivable) continue
    if (Number(receivable.source_bill_type) === 1 && receivable.source_bill_id) {
      deliveryNumbers.add(receivable.source_bill_id)
    } else if (Number(receivable.source_bill_type) === 2 && receivable.source_bill_id) {
      returnNumbers.add(receivable.source_bill_id)
    }
  }

  const returnOrders = await queryIn(
    conn,
    `SELECT order_number, source_order_id, source_order_number, contract_number
     FROM outbound_return_orders WHERE order_number IN (?)`,
    [...returnNumbers]
  )
  const returnMap = new Map(returnOrders.map(row => [row.order_number, row]))
  const returnSourceOrderIds = new Set()
  for (const order of returnOrders) {
    if (order.source_order_number) {
      deliveryNumbers.add(order.source_order_number)
    }
    if (order.source_order_id) returnSourceOrderIds.add(order.source_order_id)
  }

  let deliveryOrders = []
  if (deliveryNumbers.size > 0 || returnSourceOrderIds.size > 0) {
    const conditions = []
    const params = []
    if (deliveryNumbers.size > 0) {
      conditions.push('order_number IN (?)')
      params.push([...deliveryNumbers])
    }
    if (returnSourceOrderIds.size > 0) {
      conditions.push('delivery_order_id IN (?)')
      params.push([...returnSourceOrderIds])
    }
    const [rows] = await conn.query(
      `SELECT delivery_order_id, order_number, sales_order_id, contract_number
       FROM delivery_orders WHERE ${conditions.join(' OR ')}`,
      params
    )
    deliveryOrders = rows
  }
  const deliveryByNumber = new Map(deliveryOrders.map(row => [row.order_number, row]))
  const deliveryById = new Map(deliveryOrders.map(row => [row.delivery_order_id, row]))

  const resolvedItems = items.map(item => {
    const receivable = receivableMap.get(item.source_id)
    let deliveryOrder = item.delivery_number ? deliveryByNumber.get(item.delivery_number) || null : null
    let returnOrder = null
    if (receivable) {
      if (Number(receivable.source_bill_type) === 1 && !deliveryOrder) {
        deliveryOrder = deliveryByNumber.get(receivable.source_bill_id) || null
      } else if (Number(receivable.source_bill_type) === 2) {
        returnOrder = returnMap.get(receivable.source_bill_id) || null
        if (returnOrder && !deliveryOrder) {
          deliveryOrder = deliveryByNumber.get(returnOrder.source_order_number)
            || deliveryById.get(returnOrder.source_order_id)
            || null
        }
      }
    }
    return { item, deliveryOrder, returnOrder }
  })

  const salesOrderIds = new Set()
  const contractNumbers = new Set()
  for (const { deliveryOrder, returnOrder } of resolvedItems) {
    if (deliveryOrder?.sales_order_id) salesOrderIds.add(deliveryOrder.sales_order_id)
    if (deliveryOrder?.contract_number) contractNumbers.add(deliveryOrder.contract_number)
    if (returnOrder?.contract_number) contractNumbers.add(returnOrder.contract_number)
  }
  if (salesOrderIds.size === 0 && contractNumbers.size === 0) return results

  const conditions = []
  const params = []
  if (salesOrderIds.size > 0) {
    conditions.push('sales_order_id IN (?)')
    params.push([...salesOrderIds])
  }
  if (contractNumbers.size > 0) {
    conditions.push('contract_number IN (?)')
    params.push([...contractNumbers])
  }
  const [salesOrders] = await conn.query(
    `SELECT sales_order_id, contract_number, sales_items
     FROM sales_orders WHERE ${conditions.join(' OR ')}`,
    params
  )
  const salesOrderById = new Map(salesOrders.map(row => [row.sales_order_id, row]))
  const salesOrdersByContract = new Map()
  for (const order of salesOrders) {
    if (!order.contract_number) continue
    if (!salesOrdersByContract.has(order.contract_number)) salesOrdersByContract.set(order.contract_number, [])
    salesOrdersByContract.get(order.contract_number).push(order)
  }

  for (const { item, deliveryOrder, returnOrder } of resolvedItems) {
    let candidates = []
    if (deliveryOrder?.sales_order_id && salesOrderById.has(deliveryOrder.sales_order_id)) {
      candidates = [salesOrderById.get(deliveryOrder.sales_order_id)]
    } else {
      const contractNumber = deliveryOrder?.contract_number || returnOrder?.contract_number
      if (contractNumber) candidates = salesOrdersByContract.get(contractNumber) || []
    }

    if (item.product_code) {
      const matched = candidates.filter(order =>
        parseJsonArray(order.sales_items).some(salesItem => salesItem.product_code === item.product_code)
      )
      if (matched.length > 0) candidates = matched
    }

    for (const order of candidates) {
      const salesItems = parseJsonArray(order.sales_items)
      let productKeys = []
      if (item.product_code) {
        if (salesItems.some(salesItem => salesItem.product_code === item.product_code)) {
          productKeys = [item.product_code]
        }
      } else {
        productKeys = ['*']
      }
      results.push({
        statementId: item.statement_id,
        salesOrderId: order.sales_order_id,
        productKeys
      })
    }
  }

  return results
}

/**
 * 获取某个对账单当前关联到的销售订单 ID（用于创建/更新/删除对账单前后刷新范围）。
 */
export async function getStatementSalesOrderIds(statementId, conn = pool) {
  const [items] = await conn.query(
    `SELECT i.statement_id, i.source_type, i.source_id, i.product_code, i.delivery_number
     FROM settlement_statement_items i
     JOIN settlement_statements s ON s.statement_id = i.statement_id
     WHERE i.statement_id = ? AND s.type = 1
     ORDER BY i.create_time ASC, i.item_id ASC`,
    [statementId]
  )
  const targets = await resolveItemTargets(conn, items)
  return new Set(targets.map(target => target.salesOrderId))
}

/**
 * 按所有销售类对账单的开票记录，重建销售订单明细上的开票日期和发票号码。
 * - 多条开票记录会全部写入，按记录顺序用“、”合并；
 * - salesOrderIds 传入时只更新这些销售订单；不传时全量重建（供历史数据回填）。
 */
export async function syncSalesOrderInvoices(conn = pool, salesOrderIds = null) {
  const [statements] = await conn.query(
    `SELECT statement_id, DATE_FORMAT(invoice_date, '%Y-%m-%d') AS invoice_date, invoice_number, create_time
     FROM settlement_statements
     WHERE type = 1
     ORDER BY create_time ASC, statement_number ASC, statement_id ASC`
  )
  const [records] = statements.length === 0
    ? [[]]
    : await conn.query(
        `SELECT r.statement_id,
                DATE_FORMAT(r.invoice_date, '%Y-%m-%d') AS invoice_date,
                r.invoice_number
         FROM settlement_invoice_records r
         JOIN settlement_statements s ON s.statement_id = r.statement_id
         WHERE s.type = 1
         ORDER BY s.create_time ASC, s.statement_number ASC, r.invoice_date ASC, r.invoice_number ASC, r.invoice_record_id ASC`
      )
  const recordsByStatement = new Map()
  for (const record of records) {
    if (!recordsByStatement.has(record.statement_id)) recordsByStatement.set(record.statement_id, [])
    recordsByStatement.get(record.statement_id).push({
      invoice_date: record.invoice_date,
      invoice_number: record.invoice_number
    })
  }
  const recordsMap = new Map()
  for (const statement of statements) {
    let list = recordsByStatement.get(statement.statement_id) || []
    // 兼容旧页面只写了主表 invoice_date/invoice_number、没有任何开票记录的数据
    if (list.length === 0 && (statement.invoice_date || statement.invoice_number)) {
      list = [{
        invoice_date: statement.invoice_date,
        invoice_number: statement.invoice_number
      }]
    }
    recordsMap.set(statement.statement_id, list)
  }

  const [items] = statements.length === 0
    ? [[]]
    : await conn.query(
        `SELECT i.statement_id, i.source_type, i.source_id, i.product_code, i.delivery_number
         FROM settlement_statement_items i
         JOIN settlement_statements s ON s.statement_id = i.statement_id
         WHERE s.type = 1
         ORDER BY s.create_time ASC, s.statement_number ASC, i.create_time ASC, i.item_id ASC`
      )
  const targets = await resolveItemTargets(conn, items)

  // salesOrderId -> productCode -> { dates, numbers }
  const invoiceData = new Map()
  for (const target of targets) {
    const statementRecords = recordsMap.get(target.statementId) || []
    if (statementRecords.length === 0) continue
    if (!invoiceData.has(target.salesOrderId)) invoiceData.set(target.salesOrderId, new Map())
    const byProduct = invoiceData.get(target.salesOrderId)
    for (const productKey of target.productKeys) {
      if (!byProduct.has(productKey)) byProduct.set(productKey, { dates: [], numbers: [] })
      const bucket = byProduct.get(productKey)
      for (const record of statementRecords) {
        if (record.invoice_date) bucket.dates.push(record.invoice_date)
        if (record.invoice_number) bucket.numbers.push(record.invoice_number)
      }
    }
  }

  let orders = []
  if (salesOrderIds !== null) {
    const ids = [...new Set([...salesOrderIds].filter(Boolean))]
    if (ids.length === 0) return { updated: 0, statements: statements.length, targets: 0 }
    const [rows] = await conn.query(
      'SELECT sales_order_id, sales_items FROM sales_orders WHERE sales_order_id IN (?)',
      [ids]
    )
    orders = rows
  } else {
    // 全量回填时只更新有关联开票记录的销售订单，避免清掉没有对账单的手工/历史开票信息
    const ids = [...invoiceData.keys()]
    if (ids.length === 0) return { updated: 0, statements: statements.length, targets: 0 }
    const [rows] = await conn.query(
      'SELECT sales_order_id, sales_items FROM sales_orders WHERE sales_order_id IN (?)',
      [ids]
    )
    orders = rows
  }

  let updated = 0
  for (const order of orders) {
    let items = []
    try {
      items = JSON.parse(order.sales_items || '[]')
      if (!Array.isArray(items)) continue
    } catch {
      continue
    }
    const byProduct = invoiceData.get(order.sales_order_id)
    let changed = false
    const nextItems = items.map(item => {
      const code = item.product_code || ''
      const bucket = byProduct?.get(code) || byProduct?.get('*')
      const dates = bucket ? [...new Set(bucket.dates.filter(Boolean))] : []
      const numbers = bucket ? [...new Set(bucket.numbers.filter(Boolean))] : []
      const nextInvoiceDate = dates.join(INVOICE_VALUE_SEPARATOR)
      const nextInvoiceNumber = numbers.join(INVOICE_VALUE_SEPARATOR)
      if ((item.invoice_date || '') !== nextInvoiceDate || (item.invoice_number || '') !== nextInvoiceNumber) {
        changed = true
      }
      return {
        ...item,
        invoice_date: nextInvoiceDate,
        invoice_number: nextInvoiceNumber
      }
    })
    if (!changed) continue
    await conn.query(
      'UPDATE sales_orders SET sales_items = ? WHERE sales_order_id = ?',
      [JSON.stringify(nextItems), order.sales_order_id]
    )
    updated += 1
  }

  return { updated, statements: statements.length, targets: invoiceData.size }
}
