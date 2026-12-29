1.供应商管理表新增币种列，绑定供应商信息中的币种属性，和客户管理的币种一样显示中文
2.销售订单的产品信息的税率列要根据币种类型变更,外币则默认税率为0，人民币则默认税率为13%
3.采购订单的币种选项要根据供应商名称在供应商管理中的币种类型变更，同时税率也要根据币种和税率自动变更
4.出库单点击退货之后，出库明细表为什么查不到该出库单的信息？请修复。入库单和入库管理如果有同样的bug也要修复
5.新增出库单的销售合同编号选项的数据是如何获取的？为什么有的销售订单的状态为部分出库，但是新增出库单的销售合同编号选项没有这个销售订单

---

## 修复记录（2026-12-25）

### 1. 供应商管理新增币种列并显示中文

- **排查结果**：`SupplierForm` 已有币种字段，但后端 `Supplier` 模型、供应商新增/编辑接口都没有接收和落库 `currency`、`country`、`region`；`/suppliers/list` 也没有返回 `currency`，供应商列表没有币种列。
- **修复**：
  - `server/models/Supplier.js`、`server/controllers/supplierController.js`：新增/编辑供应商时落库 `currency`、`country`、`region`；`/suppliers/list` 返回 `currency`。
  - `src/views/suppliers/Suppliers.vue`：新增“币种”列，加载币种管理列表，将 `currency` 代码映射为币种中文名称；导出 Excel 同步显示中文名称。
  - `src/utils/currency.ts`：抽取币种中文名称映射逻辑，客户管理和供应商管理共用。
  - `src/types/index.ts`：`SupplierOption` 增加 `currency?: string`。
- **验证**：后端集成测试验证供应商新增 `USD`、编辑为 `EUR` 后数据库和 `/suppliers/list` 均返回新币种；前端测试验证 `USD -> 美元`、未知代码原样显示。

### 2. 销售订单税率随币种联动

- **排查结果**：销售订单明细行 `tax_rate` 固定初始化为 `13`，客户币种切换、手动切换币种时都没有更新税率。
- **修复**：
  - 新增 `src/utils/currencyTax.ts`：人民币（`CNY`）默认税率 `13`，外币默认税率 `0`。
  - `src/components/SalesOrderForm.vue`：选择客户后按客户币种切换销售订单币种；手动切换币种同样生效；切换币种时重置所有明细行默认税率并逐行重算金额；新增行按当前币种设置默认税率。
- **验证**：前端单元测试覆盖 `CNY -> 13`、`USD/EUR/HKD -> 0`、切换币种重置税率并逐行重算。

### 3. 采购订单币种、税率随供应商联动

- **排查结果**：采购订单选择供应商时只回填了供应商代码，没有使用供应商管理中维护的币种；税率也没有随币种切换。
- **修复**：
  - `server/controllers/supplierController.js`：供应商下拉列表接口返回 `currency`。
  - `src/components/PurchaseOrderForm.vue`：供应商搜索结果保留 `currency`；选择供应商时若其配置了币种且与当前不同，则切换订单币种、重新获取海关汇率并重置明细行默认税率；手动切换币种同样重置税率并重算；新增行按当前币种设置默认税率；从销售订单带入明细时缺省税率也按当前币种取默认值。
- **验证**：后端测试覆盖供应商币种持久化与列表返回；前端测试覆盖币种切换后的税率重置、逐行重算及币种切换判定。

### 4. 退货后出库/入库明细表查不到单据

- **排查结果**：
  - 明细表页面被 `keep-alive` 缓存，`onMounted` 只在首次打开时加载；在其他页签点击退货后切回已打开的明细表，页面不会重新请求数据，导致查不到最新单据。
  - 出库/入库明细表按“原单号”搜索时，退货单只按自身 `order_number` 匹配，没有匹配 `source_order_number`，搜索原单号时退货行查不到。
- **修复**：
  - 新增 `src/utils/activatedRefresh.ts`，为以下页面增加 `onActivated` 刷新（首次激活不重复加载）：出库单、入库单、出库明细表、入库明细表、出库退货单、入库退货单。
  - `server/controllers/deliveryExpenseReportController.js`、`server/controllers/warehousingExpenseReportController.js`：按单号搜索时，退货单同时匹配 `source_order_number`，搜索原单号可同时查到原单和对应退货单。
- **验证**：后端集成测试插入临时出库单/入库单及对应退货单，按原单号查询明细表，原单行和退货行均返回；前端测试验证 keep-alive 首次激活不重复刷新、后续激活触发刷新。

### 5. 新增出库单的销售合同编号选项缺少部分出库订单

- **排查结果**：新增出库单的销售订单选项来自 `GET /delivery-orders/undelivered-sales-orders`。该接口先用主表 `sales_orders.status` 过滤 `1/3`，但销售订单列表状态是按 `sales_items` 明细行动态计算的；主表状态字段滞后时，明细显示“部分出库”的订单会被主表旧状态提前过滤掉。
- **修复**：
  - `server/controllers/deliveryOrderController.js`：去掉按主表 `status` 的初始过滤，查询全部订单后按明细实际剩余出库数量 `quantity - outbound_quantity > 0` 判断是否可出库（后续历史遗留修复已彻底移除状态 `4` 语义，见下节）。
- **验证**：后端集成测试构造“主表状态为已全部出库但明细仍有剩余”的订单，接口已返回；同时验证明细已全部出库的订单、状态为 `4` 的订单不会返回。

### 自动化测试与回归结果

- 新增测试：
  - `tests/bugfix-20261225.frontend.test.ts`
  - `tests/bugfix-20261225.backend.test.ts`
  - `vitest.node.config.ts`（Node 环境测试配置）
- 测试命令：`npm test`
- 测试结果：`2` 个测试文件、`8` 个用例全部通过。
- 构建验证：`npm run build` 构建成功。
- 类型检查：`npm run typecheck` 仍存在项目原有的类型错误（主要是 axios 响应类型未解包等历史问题），本次改动未新增类型错误。

> 部署提醒：供应商 `currency/country/region` 相关数据库字段需确认生产库已执行 `server/migrations/20260828_add_customer_currency_country_region.js`；后端代码更新后需要重启 Node 服务，前端需重新构建部署。

---

## 状态逻辑一致性排查与修复（2026-12-28）

排查结论：**存在**入库/采购侧与出库/销售侧状态逻辑不一致的情况，主要问题及修复如下。

1. **新增入库单的采购订单选项仍按主表旧状态过滤**
   - 原逻辑：`getPurchaseOrdersForWarehousing` 使用 `purchase_orders.status = '1' OR '3'` 预过滤，再进行明细未入库数量判断。该主表状态可能滞后于明细行，导致明细仍有待入库数量的“部分入库”采购订单被漏掉，与已修复的出库侧 Bug5 完全同源。
   - 修复：改为查询全部采购订单，按明细 `quantity - inbound_quantity > 0` 判断是否可入库（后续历史遗留修复已彻底移除状态 `4` 语义，见下节）。
   - 文件：`server/controllers/warehousingOrderController.js`。
   - 同步清理：`server/models/DeliveryOrder.js` 中未使用的旧方法 `getUndeliveredSalesOrders` 也改为按明细剩余量判断，避免后续误用旧逻辑。

2. **销售订单“采购状态”多销售订单关联与分摊错误**
   - 原逻辑：`updateSalesOrderPurchaseStatus` 只查 `related_sales_order_id = ?` 的采购订单，忽略 `related_sales_orders` 多订单 JSON；且简单汇总该订单全部采购数量，未按各销售订单需求分摊。共享采购订单的次要销售订单会显示未采购/部分采购错误，同一采购单关联多个销售订单时也可能高估采购数量。
   - 修复：抽取 `server/utils/salesPurchaseStatus.js`，查询同时匹配 `related_sales_order_id` 和 `related_sales_orders`，按 `related_sales_orders` 的需求顺序与产品分摊采购数量，再按分摊数量计算每个销售订单行的采购状态（保留 `4=无需采购`）。
   - 同时在销售订单编辑/数量变更后重新计算采购状态（`server/controllers/salesOrderController.js`），避免旧采购状态残留。

3. **出库退货未同步出库计划，入库退货有同步，两边不对称**
   - 原逻辑：入库退货会调用 `syncInboundPlanForReturn` 回补入库计划待入库数量和状态；出库退货只回退销售订单数量与应收账款，没有回补出库计划，出库计划可能停留在已完成而销售订单已回退为部分出库/未出库。
   - 修复：`server/controllers/outboundReturnController.js` 新增 `syncOutboundPlanForReturn`，在出库退货创建、编辑、删除时对称同步出库计划待出库数量、行状态和计划状态。

4. **订单编辑数量后明细状态/订单状态未重算**
   - 原逻辑：销售/采购订单修改明细数量时，明细行 `status` 和订单级 `status` 仍沿用旧值，可能数量已变化但状态仍为原值；采购订单编辑也没有校验新数量不得低于已入库数量（销售订单已有已出库数量下限校验）。
   - 修复：新增 `server/utils/orderStatus.js` 的 `deriveItemStatus`，在 `SalesOrder.update` / `PurchaseOrder.update` 修改明细时按最新数量与已出库/已入库数量重算行状态和订单状态；采购订单编辑补充与销售侧对称的“不得低于已入库数量、已入库行不得删除”校验。

5. **状态推导公式本身一致性**
   - 核对确认：`SalesOrder.deriveOrderStatus` 与 `PurchaseOrder.deriveOrderStatus` 均为“全部行完成=2 / 有任意完成或部分=3 / 其余=1”；出库单/入库单以及出库退货/入库退货控制器内的状态推导公式一致。历史遗留状态 `4` 已在下节“历史遗留状态问题修复”中移除。

### 状态一致性测试补充

- 新增/扩展后端测试：
  - 入库单采购订单选项：主表旧状态滞后但明细仍有待入库数量时必须返回；全部入库的订单必须排除。
  - 多销售订单共享一张采购订单：按 `related_sales_orders` 分摊后各销售订单采购状态为部分采购。
  - 出库退货同步出库计划：退货后待出库数量加回且状态恢复为 pending/partial，撤销后退回原状态。
  - 销售/采购订单数量修改后明细行与订单状态自动重算；采购订单数量低于已入库数量时拒绝保存。
- 测试命令：`npm test`
- 测试结果：`2` 个测试文件、`13` 个用例全部通过。

---

## 历史遗留状态问题修复（2026-12-28）

1. **移除订单状态 `4=退货` 的历史语义**
   - `SalesOrder.calculateStatus` / `PurchaseOrder.calculateStatus` 不再读取主表旧 `status=4` 直接返回 4，统一按明细行状态推导；`SalesOrder.status` / `PurchaseOrder.status` 类型收窄为 `1 | 2 | 3`。
   - 新增迁移脚本 `server/migrations/20261228_retire_order_status_4.js`：先将历史 `status=4` 订单按明细数量重新归一化明细行状态与订单状态，再将 `sales_orders`、`purchase_orders` 的 status 枚举收窄为 `('1','2','3')`；`server/migrations/init.sql` 同步更新。
   - 可入库/可出库候选订单判断不再按主表 `status=4` 排除，全部按明细剩余数量判断。
   - 已在本机实测迁移：临时插入 `status=4` 的采购订单，执行迁移后订单 status 变为 `3`、明细行状态变为 `3`、枚举变为 `enum('1','2','3')`；执行 `down` 后枚举恢复为包含 `4` 的旧结构，再次执行 `up` 后本地使用新枚举。

2. **移除采购订单“手动更新状态”的历史接口与死代码**
   - 删除 `PUT /purchase-orders/:id/status` 路由及 `updatePurchaseOrderStatus` 控制器、`PurchaseOrder.updateStatus` 模型方法、前端 `purchaseOrdersApi.updateStatus` 与未使用的 `handleStatusChange` 函数。状态统一由入库明细自动推导，避免手动写主表状态与列表推导状态不一致。
   - 销售订单更新接口若传入非法状态（非 1/2/3）会返回 400，阻止手动写入不一致状态。
   - 前端类型 `PurchaseOrder.status` / `SalesOrder.status` 同步收窄为 `1 | 2 | 3`。

### 回归结果

- `npm test`：`2` 个测试文件、`14` 个用例全部通过。
- `npm run build`：构建成功。
- 提醒：生产库升级前请备份数据库；先部署后端代码再执行 `node server/migrations/20261228_retire_order_status_4.js`，随后重启后端并重新构建部署前端。该迁移会把历史状态 `4` 数据归一化为 1/2/3，并移除枚举中的 `4`。

---

## 对账单开票记录同步到销售订单（2026-12-29）

### 问题

对账单的“开票记录”（可有多条）中的开票日期、发票号码没有回写到销售订单明细；历史对账单中的开票记录也未同步。

### 修复

- 新增 `server/utils/salesInvoiceSync.js`：
  - 对账单（应收类，`type=1`）明细通过 `source_id` → 应收账款 → 出库单/销售退货单 → 销售订单的链路定位销售订单；兼容历史出库单没有 `sales_order_id` 时按合同号+商品代码匹配。
  - 按对账单所有开票记录同步到对应销售订单匹配商品的明细行，多条开票记录全部保留，开票日期、发票号码分别按顺序用“、”合并（同一值去重）。
  - 同一销售订单关联多张对账单时，会汇总所有对账单的开票记录；删除/修改对账单后会按剩余对账单重新计算，旧开票信息可正确清除或保留。
  - 对账单详情/开票记录只影响销售订单明细的 `invoice_date`、`invoice_number` 字段；全量回填只更新有关联开票信息的销售订单。
- `server/controllers/settlementController.js`：创建、编辑、删除对账单时同步触发开票信息重建，且与对账单事务在同一事务内完成。
- 历史数据回填脚本：`server/migrations/20261229_sync_settlement_invoices_to_sales_orders.js`。

### 前端展示兼容

- `src/utils/date.ts` 增加 `formatInvoiceDates` / `normalizeInvoiceDates`，销售订单列表、导出、销售订单编辑保存均可正确展示/保留多条开票日期。
- `src/views/sales/SalesOrders.vue` 开票日期列按多条日期逐项格式化展示。

### 测试与回填

- 新增 `tests/settlement-invoice-sync.test.ts`，覆盖：创建对账单同步多条开票记录、编辑替换开票记录、删除对账单清空、多个对账单汇总、历史全量回填、无关联记录时清空旧开票字段。
- `npm test`：`3` 个测试文件、`21` 个用例全部通过。
- `npm run build`：构建成功。
- 已在本机执行历史回填脚本（本机历史对账单未关联现存出库单，更新 0 张）；生产环境部署代码后执行：
  `node server/migrations/20261229_sync_settlement_invoices_to_sales_orders.js`

---

## 应收账款表/应付账款表增加合同号列（2026-12-29）

- 新增 `server/utils/accountContractNumber.js`：
  - 应收账款列表/详情按来源单据类型关联出库单或销售退货单获取合同号；来源单据合同号为空时回退关联销售订单合同号。
  - 应付账款列表/详情按来源单据类型关联入库单或采购退货单获取合同号；来源单据合同号为空时回退关联采购订单合同号。
- `server/controllers/receivableController.js`、`server/controllers/payableController.js` 的列表和详情接口返回 `contract_number`。
- `src/views/receivables/Receivables.vue`、`src/views/payables/Payables.vue` 在“来源单据编号”列后增加“合同号”列。
- `src/types/index.ts` 的 `Receivable`、`Payable` 增加 `contract_number?: string`。
- 新增 `tests/account-contract-number.test.ts`，覆盖应收/应付来源单据合同号查询及详情返回值。
- `npm test`：`4` 个测试文件、`23` 个用例全部通过；`npm run build` 构建成功。
