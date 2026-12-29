import BaseModel from './BaseModel.js'
import pool from '../config/database.js'
import { generateUUID } from '../utils/uuid.js'
import { round4 } from '../utils/round.js'
import { nextSequence, localDateStr, localDateISO } from '../utils/sequence.js'
import { deriveItemStatus } from '../utils/orderStatus.js'

class SalesOrder extends BaseModel {
  constructor() {
    super('sales_orders', 'sales_order_id')
  }

  async generateOrderNumber() {
    return nextSequence(this.tableName, 'order_number', `XSD-S-${localDateStr().slice(2)}-`)
  }

  // 税率换算：0 是合法税率（出口免税），只拦 null/undefined/NaN，不拦 0；
  // tax_rate=null/'' 表示未知税率，保持旧语义返回 0（Number(null)=0 会误把未税价算成含税全价）
  calculateTaxExcludedPrice(taxIncludedPrice, taxRate) {
    const price = Number(taxIncludedPrice)
    if (taxRate === null || taxRate === undefined || taxRate === '') return 0
    const rate = Number(taxRate)
    if (Number.isNaN(price) || Number.isNaN(rate)) return 0
    return round4(price / (1 + rate))
  }

  calculateTaxIncludedAmount(quantity, taxIncludedPrice) {
    const qty = Number(quantity)
    const price = Number(taxIncludedPrice)
    if (Number.isNaN(qty) || Number.isNaN(price)) return 0
    return round4(qty * price)
  }

  calculateTaxExcludedAmount(quantity, taxExcludedPrice) {
    const qty = Number(quantity)
    const price = Number(taxExcludedPrice)
    if (Number.isNaN(qty) || Number.isNaN(price)) return 0
    return round4(qty * price)
  }

  calculateTaxAmount(taxIncludedAmount, taxRate) {
    const amount = Number(taxIncludedAmount)
    if (taxRate === null || taxRate === undefined || taxRate === '') return 0
    const rate = Number(taxRate)
    if (Number.isNaN(amount) || Number.isNaN(rate)) return 0
    return round4((amount / (1 + rate)) * rate)
  }

  // JSON 字段归一化：字符串原样保留，对象/数组序列化，
  // 避免 mysql2 把数组参数写成 '[object Object]'、字符串被二次编码
  normalizeJson(value, fallback = '[]') {
    if (value === null || value === undefined) return fallback
    if (typeof value === 'string') return value
    return JSON.stringify(value)
  }

  async create(data, conn) {
    const salesItemsRaw = this.normalizeJson(data.sales_items)
    const expensesJson = data.expenses ? this.normalizeJson(data.expenses, null) : null

    // 初始化每个商品行的 outbound_quantity 和 status
    let processedSalesItems = salesItemsRaw
    if (typeof salesItemsRaw === 'string') {
      try {
        const items = JSON.parse(salesItemsRaw)
        const processedItems = items.map((item, index) => ({
          ...item,
          no: item.no || index + 1,
          outbound_quantity: item.outbound_quantity || 0,
          status: item.status || 1
        }))
        processedSalesItems = JSON.stringify(processedItems)
      } catch (e) {
        // 解析失败时保持原样
      }
    }

    // 取号撞号（ER_DUP_ENTRY）重试：每次重试重新取号，不复用已冲突的编号
    const maxRetries = 3
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const orderData = {
          sales_order_id: generateUUID(),
          order_number: data.order_number || await this.generateOrderNumber(),
          contract_number: data.contract_number || null,
          customer_name: data.customer_name,
          customer_code: data.customer_code,
          payment_method: data.payment_method,
          sales_items: processedSalesItems,
          sales_date: data.sales_date || localDateISO(),
          status: 1,
          tax_included_amount: data.tax_included_amount || 0,
          currency: data.currency || 'CNY',
          exchange_rate: parseFloat(data.exchange_rate) || 1.0,
          entry_date: data.entry_date || null,
          remarks: data.remarks || null,
          expenses: expensesJson,
          sales_person: data.sales_person || null
        }
        return await super.create(orderData, conn)
      } catch (error) {
        if (error.code === 'ER_DUP_ENTRY' && attempt < maxRetries - 1) {
          console.warn(`订单号冲突，重试第 ${attempt + 1} 次...`)
          continue
        }
        throw error
      }
    }
  }

  async update(id, data, conn) {
    let taxIncludedAmount = null

    if (data.sales_items !== undefined) {
      data.sales_items = this.normalizeJson(data.sales_items)
      try {
        const items = JSON.parse(data.sales_items)
        // 编辑订单数量后，按明细最新数量与已出库数量重新推导行状态，避免状态停留在旧值
        const normalizedItems = items.map(item => ({
          ...item,
          status: deriveItemStatus(item.quantity, item.outbound_quantity)
        }))
        data.sales_items = JSON.stringify(normalizedItems)
        taxIncludedAmount = normalizedItems.reduce((sum, item) => {
          return sum + (parseFloat(item.tax_included_amount) || 0)
        }, 0)
        data.tax_included_amount = round4(taxIncludedAmount) || 0
        if (data.status === undefined) {
          data.status = this.deriveOrderStatus(normalizedItems)
        }
      } catch (e) {
        console.error('Error parsing sales_items:', e)
      }
    }

    if (data.expenses !== undefined) {
      data.expenses = data.expenses ? this.normalizeJson(data.expenses, null) : null
    }

    return super.update(id, data, conn)
  }

  async getNewOrderNumber() {
    return await this.generateOrderNumber()
  }

  /**
   * 根据商品行状态推导订单整体状态
   * @param {Array} salesItems - 销售商品列表
   * @returns {number} 状态值: 1=未出库, 2=已全部出库, 3=已部分出库
   */
  deriveOrderStatus(salesItems) {
    const statuses = salesItems.map(item => item.status || 1)
    if (statuses.every(s => s === 2)) return 2
    if (statuses.some(s => s === 2 || s === 3)) return 3
    return 1
  }

  /**
   * 计算销售订单的出库状态（读取已存储的商品行状态）
   * @param {string} orderId - 销售订单ID
   * @returns {number} 状态值: 1=未出库, 2=已全部出库, 3=已部分出库
   */
  async calculateStatus(orderId) {
    try {
      const order = await this.findById(orderId)
      if (!order) return 1

      // 从 sales_items 中读取每个商品的已存储状态
      const salesItems = JSON.parse(order.sales_items || '[]')
      if (salesItems.length === 0) return 1

      return this.deriveOrderStatus(salesItems)
    } catch (error) {
      console.error('计算销售订单状态失败:', error)
      return 1
    }
  }

  /**
   * 获取所有销售订单（带动态计算的状态）
   */
  async findAllWithStatus(options = {}) {
    const { where = '', orderBy = 'created_at DESC', params = [] } = options

    let query = `SELECT * FROM ${this.tableName}`
    if (where) {
      query += ` WHERE ${where}`
    }
    query += ` ORDER BY ${orderBy}`

    const [rows] = await pool.query(query, params)

    // 为每个订单计算状态
    const ordersWithStatus = await Promise.all(
      rows.map(async (order) => {
        const status = await this.calculateStatus(order.sales_order_id)
        return { ...order, status }
      })
    )

    return ordersWithStatus
  }

  /**
   * 分页获取销售订单（带动态计算的状态）
   */
  async paginateWithStatus(options = {}) {
    const { where = '', orderBy = 'created_at DESC', page = 1, pageSize = 10, params = [] } = options

    // 验证分页参数
    const validPage = Math.max(1, parseInt(page) || 1)
    const validPageSize = Math.min(1000, Math.max(1, parseInt(pageSize) || 10))

    // 验证排序字段（只允许字母、数字、下划线、逗号、空格、ASC、DESC）
    const sanitizedOrderBy = orderBy.replace(/[^a-zA-Z0-9_,\s]/g, '') || 'sales_date DESC'

    // 查询总数
    let countQuery = `SELECT COUNT(*) as total FROM ${this.tableName}`
    if (where) {
      countQuery += ` WHERE ${where}`
    }
    const [countResult] = await pool.query(countQuery, params)
    const total = countResult[0]?.total || 0

    // 查询分页数据
    const offset = (validPage - 1) * validPageSize
    let query = `SELECT * FROM ${this.tableName}`
    if (where) {
      query += ` WHERE ${where}`
    }
    query += ` ORDER BY ${sanitizedOrderBy} LIMIT ? OFFSET ?`

    const [rows] = await pool.query(query, [...params, validPageSize, offset])

    // 为每个订单计算状态
    const ordersWithStatus = await Promise.all(
      rows.map(async (order) => {
        const status = await this.calculateStatus(order.sales_order_id)
        return { ...order, status }
      })
    )

    return {
      data: ordersWithStatus,
      total,
      page: validPage,
      pageSize: validPageSize,
      totalPages: Math.ceil(total / validPageSize)
    }
  }
}

export default new SalesOrder()
