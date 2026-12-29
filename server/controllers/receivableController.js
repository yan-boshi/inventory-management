import Receivable from '../models/Receivable.js'
import pool from '../config/database.js'
import { handleDbError } from '../utils/errorHandler.js'
import { escapeLike } from '../utils/sql.js'
import { attachReceivableContractNumbers } from '../utils/accountContractNumber.js'

export const getAllReceivables = async (req, res) => {
  try {
    const { page = 1, pageSize = 10, customer_name, status, billing_status, start_date, end_date, delivery_time_start, delivery_time_end, amount_filter, received_amount_filter, balance_amount_filter, handling_fee_filter, source_bill_id } = req.query
    const where = []
    const params = []

    if (customer_name) {
      where.push('customer_name LIKE ?')
      params.push(`%${escapeLike(customer_name)}%`)
    }

    if (source_bill_id) {
      where.push('source_bill_id LIKE ?')
      params.push(`%${escapeLike(source_bill_id)}%`)
    }

    // 支持多选状态查询
    if (status !== undefined && status !== '' && status !== null) {
      const statusList = Array.isArray(status) ? status.map(Number) : [parseInt(status)]
      if (statusList.length === 1) {
        where.push('status = ?')
        params.push(statusList[0])
      } else if (statusList.length > 1) {
        where.push(`status IN (${statusList.map(() => '?').join(',')})`)
        params.push(...statusList)
      }
    }

    // 支持多选开票状态查询
    if (billing_status !== undefined && billing_status !== '' && billing_status !== null) {
      const billingStatusList = Array.isArray(billing_status) ? billing_status.map(Number) : [parseInt(billing_status)]
      if (billingStatusList.length === 1) {
        where.push('billing_status = ?')
        params.push(billingStatusList[0])
      } else if (billingStatusList.length > 1) {
        where.push(`billing_status IN (${billingStatusList.map(() => '?').join(',')})`)
        params.push(...billingStatusList)
      }
    }

    if (start_date) {
      where.push('due_date >= ?')
      params.push(start_date)
    }

    if (end_date) {
      where.push('due_date <= ?')
      params.push(end_date)
    }

    // 出库时间范围筛选（delivery_time 是 DATETIME，日期要补时分秒，否则末日整天被漏掉）
    if (delivery_time_start) {
      where.push('delivery_time >= ?')
      params.push(delivery_time_start.length === 10 ? delivery_time_start + ' 00:00:00' : delivery_time_start)
    }

    if (delivery_time_end) {
      where.push('delivery_time <= ?')
      params.push(delivery_time_end.length === 10 ? delivery_time_end + ' 23:59:59' : delivery_time_end)
    }

    // 金额筛选条件
    if (amount_filter === '0') {
      where.push('(amount = 0 OR amount IS NULL)')
    } else if (amount_filter === 'not_empty') {
      where.push('(amount > 0 AND amount IS NOT NULL)')
    }

    if (received_amount_filter === '0') {
      where.push('(received_amount = 0 OR received_amount IS NULL)')
    } else if (received_amount_filter === 'not_empty') {
      where.push('(received_amount > 0 AND received_amount IS NOT NULL)')
    }

    if (balance_amount_filter === '0') {
      where.push('(balance_amount = 0 OR balance_amount IS NULL)')
    } else if (balance_amount_filter === 'not_empty') {
      where.push('(balance_amount > 0 AND balance_amount IS NOT NULL)')
    }

    if (handling_fee_filter === '0') {
      where.push('(handling_fee = 0 OR handling_fee IS NULL)')
    } else if (handling_fee_filter === 'not_empty') {
      where.push('(handling_fee > 0 AND handling_fee IS NOT NULL)')
    }

    const whereClause = where.length > 0 ? where.join(' AND ') : ''
    const result = await Receivable.paginate({
      where: whereClause,
      orderBy: 'create_time DESC',
      page,
      pageSize,
      params
    })

    const data = await attachReceivableContractNumbers(result.data)
    res.json({
      success: true,
      data,
      pagination: {
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages
      }
    })
  } catch (error) {
    const { statusCode, message } = handleDbError(error, '操作应收账款')
    res.status(statusCode).json({ success: false, message })
  }
}

export const getReceivableById = async (req, res) => {
  try {
    const { id } = req.params
    const receivable = await Receivable.findById(id)
    if (!receivable) {
      return res.status(404).json({ success: false, message: '应收账款不存在' })
    }
    const [data] = await attachReceivableContractNumbers([receivable])
    res.json({ success: true, data })
  } catch (error) {
    const { statusCode, message } = handleDbError(error, '操作应收账款')
    res.status(statusCode).json({ success: false, message })
  }
}

export const deleteReceivable = async (req, res) => {
  try {
    const { id } = req.params

    const existing = await Receivable.findById(id)
    if (!existing) {
      return res.status(404).json({ success: false, message: '应收账款不存在' })
    }

    // 已有收款/核销/对账单引用的应收不允许直接删除，防止核销明细悬挂、已收金额灭失
    if (parseFloat(existing.received_amount || 0) > 0) {
      return res.status(400).json({ success: false, message: '该应收账款已有收款/核销记录，不能删除；请先作废相关核销单' })
    }
    const [writeOffRefs] = await pool.query('SELECT COUNT(*) AS c FROM write_off_items WHERE source_id = ?', [id])
    const [settleRefs] = await pool.query('SELECT COUNT(*) AS c FROM settlement_statement_items WHERE source_id = ?', [id])
    if ((writeOffRefs[0]?.c || 0) > 0 || (settleRefs[0]?.c || 0) > 0) {
      return res.status(400).json({ success: false, message: '该应收账款已被核销单/对账单引用，不能删除；请先处理相关单据' })
    }

    await Receivable.delete(id)
    res.json({ success: true, message: '应收账款删除成功' })
  } catch (error) {
    const { statusCode, message } = handleDbError(error, '操作应收账款')
    res.status(statusCode).json({ success: false, message })
  }
}

export const updateReceivable = async (req, res) => {
  try {
    const { id } = req.params
    const { billing_status, handling_fee, status, received_amount, balance_amount, due_date } = req.body

    const existing = await Receivable.findById(id)
    if (!existing) {
      return res.status(404).json({ success: false, message: '应收账款不存在' })
    }

    const updateData = {}
    if (billing_status !== undefined) updateData.billing_status = billing_status
    if (handling_fee !== undefined) updateData.handling_fee = handling_fee
    if (status !== undefined) updateData.status = status
    if (received_amount !== undefined) updateData.received_amount = received_amount
    if (balance_amount !== undefined) updateData.balance_amount = balance_amount
    if (due_date !== undefined) updateData.due_date = due_date

    const receivable = await Receivable.update(id, updateData)
    res.json({ success: true, data: receivable })
  } catch (error) {
    const { statusCode, message } = handleDbError(error, '操作应收账款')
    res.status(statusCode).json({ success: false, message })
  }
}
