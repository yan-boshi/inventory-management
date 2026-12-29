import mysql from 'mysql2/promise'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import { deriveItemStatus } from '../utils/orderStatus.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'aabbcc123!',
  database: process.env.DB_NAME || 'inventory_management',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
})

const deriveOrderStatus = (items) => {
  if (!items.length) return '1'
  const statuses = items.map(item => item.status || 1)
  if (statuses.every(s => s === 2)) return '2'
  if (statuses.some(s => s === 2 || s === 3)) return '3'
  return '1'
}

const normalizeOrders = async (connection, table, idField, itemsField, fulfilledField) => {
  const [rows] = await connection.query(`SELECT ${idField}, ${itemsField}, status FROM ${table}`)
  let updated = 0
  for (const row of rows) {
    let items = []
    try {
      items = JSON.parse(row[itemsField] || '[]')
      if (!Array.isArray(items)) items = []
    } catch {
      items = []
    }
    const normalizedItems = items.map(item => ({
      ...item,
      status: deriveItemStatus(item.quantity, item[fulfilledField])
    }))
    const nextStatus = deriveOrderStatus(normalizedItems)
    const nextItems = JSON.stringify(normalizedItems)
    if (String(row.status) !== nextStatus || nextItems !== JSON.stringify(items)) {
      await connection.query(
        `UPDATE ${table} SET ${itemsField} = ?, status = ? WHERE ${idField} = ?`,
        [nextItems, nextStatus, row[idField]]
      )
      updated += 1
    }
  }
  return updated
}

async function up() {
  const connection = await pool.getConnection()
  try {
    await connection.query('START TRANSACTION')
    const salesUpdated = await normalizeOrders(connection, 'sales_orders', 'sales_order_id', 'sales_items', 'outbound_quantity')
    const purchaseUpdated = await normalizeOrders(connection, 'purchase_orders', 'purchase_order_id', 'purchase_items', 'inbound_quantity')
    await connection.query('COMMIT')
    console.log(`Normalized sales_orders: ${salesUpdated}, purchase_orders: ${purchaseUpdated}`)

    await connection.query(`
      ALTER TABLE sales_orders
      MODIFY COLUMN status ENUM('1', '2', '3') NOT NULL DEFAULT '1'
      COMMENT '1:未出库, 2:已全部出库, 3:已部分出库'
    `)
    await connection.query(`
      ALTER TABLE purchase_orders
      MODIFY COLUMN status ENUM('1', '2', '3') NOT NULL DEFAULT '1'
      COMMENT '1:未入库, 2:已全部入库, 3:已部分入库'
    `)
    console.log('Retired legacy order status 4 successfully')
  } catch (error) {
    try { await connection.query('ROLLBACK') } catch {}
    console.error('Migration failed:', error.message)
    throw error
  } finally {
    connection.release()
    await pool.end()
  }
}

async function down() {
  const connection = await pool.getConnection()
  try {
    await connection.query(`
      ALTER TABLE sales_orders
      MODIFY COLUMN status ENUM('1', '2', '3', '4') NOT NULL DEFAULT '1'
      COMMENT '1:未出库, 2:已全部出库, 3:已部分出库, 4:退货'
    `)
    await connection.query(`
      ALTER TABLE purchase_orders
      MODIFY COLUMN status ENUM('1', '2', '3', '4') NOT NULL DEFAULT '1'
      COMMENT '1:未入库, 2:已全部入库, 3:已部分入库, 4:退货'
    `)
    console.log('Restored legacy order status 4 enum value')
  } finally {
    connection.release()
    await pool.end()
  }
}

const action = process.argv[2]
if (action === 'down') {
  down().then(() => process.exit(0)).catch(() => process.exit(1))
} else {
  up().then(() => process.exit(0)).catch(() => process.exit(1))
}
