import pool from '../config/database.js'
import SalesOrder from '../models/SalesOrder.js'

const parseJsonArray = (value) => {
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

// 把采购订单的商品数量按 related_sales_orders 的需求顺序分摊到各销售订单，
// 返回 Map<salesOrderId, Map<productCode, quantity>>。
const allocatePurchaseQuantities = (purchaseOrder) => {
  const result = new Map()
  const add = (salesOrderId, productCode, quantity) => {
    if (!salesOrderId || !productCode || !(quantity > 1e-6)) return
    if (!result.has(salesOrderId)) result.set(salesOrderId, new Map())
    const byProduct = result.get(salesOrderId)
    byProduct.set(productCode, (byProduct.get(productCode) || 0) + quantity)
  }

  const items = parseJsonArray(purchaseOrder.purchase_items)
  const related = parseJsonArray(purchaseOrder.related_sales_orders)
  const primarySalesOrderId = purchaseOrder.related_sales_order_id
  const itemQtyByProduct = new Map()
  for (const item of items) {
    if (!item?.product_code) continue
    itemQtyByProduct.set(item.product_code, (itemQtyByProduct.get(item.product_code) || 0) + (Number(item.quantity) || 0))
  }

  if (related.length === 0) {
    for (const [productCode, quantity] of itemQtyByProduct) {
      add(primarySalesOrderId, productCode, quantity)
    }
    return result
  }

  const hasProductCode = related.some(rel => rel?.product_code)
  for (const [productCode, totalQty] of itemQtyByProduct) {
    let remaining = totalQty

    if (hasProductCode) {
      const demandBySalesOrder = new Map()
      for (const rel of related) {
        if (!rel || rel.product_code !== productCode || !rel.sales_order_id) continue
        demandBySalesOrder.set(
          rel.sales_order_id,
          (demandBySalesOrder.get(rel.sales_order_id) || 0) + (Number(rel.quantity) || 0)
        )
      }
      // 同商品分摊到多个销售订单时，按 related_sales_orders 原始顺序依次满足
      const seen = new Set()
      for (const rel of related) {
        if (remaining <= 1e-6) break
        const salesOrderId = rel?.sales_order_id
        if (!salesOrderId || rel.product_code !== productCode || seen.has(salesOrderId)) continue
        seen.add(salesOrderId)
        const allocated = Math.min(remaining, demandBySalesOrder.get(salesOrderId) || 0)
        add(salesOrderId, productCode, allocated)
        remaining -= allocated
      }
    } else {
      // 兼容旧数据：related_sales_orders 没有 product_code 时按订单级需求顺序分摊
      const seen = new Set()
      for (const rel of related) {
        if (remaining <= 1e-6) break
        const salesOrderId = rel?.sales_order_id
        if (!salesOrderId || seen.has(salesOrderId)) continue
        seen.add(salesOrderId)
        const allocated = Math.min(remaining, Number(rel.quantity) || 0)
        add(salesOrderId, productCode, allocated)
        remaining -= allocated
      }
    }

    // related_sales_orders 未覆盖到的剩余采购数量归主关联销售订单，避免漏算
    if (remaining > 1e-6 && primarySalesOrderId) {
      add(primarySalesOrderId, productCode, remaining)
    }
  }

  return result
}

/**
 * 重新计算销售订单商品行的采购状态：
 * - 采购数量 >= 销售数量 → 3（已采购）
 * - 0 < 采购数量 < 销售数量 → 2（部分采购）
 * - 采购数量 = 0 → 1（未采购）
 * - 原本为 4（无需采购）的行保持不变
 */
export async function updateSalesOrderPurchaseStatus(salesOrderId) {
  try {
    const salesOrder = await SalesOrder.findById(salesOrderId)
    if (!salesOrder) return

    const salesItems = parseJsonArray(salesOrder.sales_items)
    if (salesItems.length === 0) return

    const [purchaseOrders] = await pool.query(
      `SELECT purchase_order_id, related_sales_order_id, related_sales_orders, purchase_items
       FROM purchase_orders
       WHERE related_sales_order_id = ?
          OR JSON_CONTAINS(related_sales_orders, JSON_OBJECT('sales_order_id', ?))`,
      [salesOrderId, salesOrderId]
    )

    const purchasedByProduct = new Map()
    for (const purchaseOrder of purchaseOrders) {
      const allocation = allocatePurchaseQuantities(purchaseOrder)
      const forThisOrder = allocation.get(salesOrderId)
      if (!forThisOrder) continue
      for (const [productCode, quantity] of forThisOrder) {
        purchasedByProduct.set(productCode, (purchasedByProduct.get(productCode) || 0) + quantity)
      }
    }

    let updated = false
    const updatedItems = salesItems.map(item => {
      if (Number(item.purchase_status) === 4) return item

      const productCode = item.product_code
      const purchasedQty = purchasedByProduct.get(productCode) || 0
      const salesQty = Number(item.quantity) || 0

      let newStatus = 1
      if (salesQty > 0 && purchasedQty >= salesQty - 1e-6) {
        newStatus = 3
      } else if (purchasedQty > 1e-6) {
        newStatus = 2
      }

      if (Number(item.purchase_status) !== newStatus) {
        updated = true
        return { ...item, purchase_status: newStatus }
      }
      return item
    })

    if (updated) {
      await SalesOrder.update(salesOrderId, {
        sales_items: JSON.stringify(updatedItems)
      })
    }
  } catch (error) {
    console.error('更新销售订单采购状态失败:', error)
  }
}
