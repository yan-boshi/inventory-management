import pool from '../config/database.js'
import { syncSalesOrderInvoices } from '../utils/salesInvoiceSync.js'

async function up() {
  const result = await syncSalesOrderInvoices(pool)
  console.log(`已同步对账单开票记录到销售订单：更新 ${result.updated} 张销售订单（关联开票销售订单 ${result.targets} 张）`)
}

async function down() {
  // 开票信息属于业务数据同步，不做自动清空回滚，避免误删销售订单手工/历史开票信息
  console.log('该迁移仅做开票信息回填，不支持自动回滚（未清除销售订单上的开票信息）')
}

const action = process.argv[2]
const run = action === 'down' ? down : up
run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('开票记录同步失败:', error)
    process.exit(1)
  })
  .finally(async () => {
    try { await pool.end() } catch {}
  })
