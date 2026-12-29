<template>
  <a-modal
    :title="isEdit ? t.purchaseOrder.editTitle : t.purchaseOrder.newTitle"
    width="85%"
    :visible="visible"
    @ok="handleSubmit"
    @cancel="handleCancel"
    :okText="t.common.save"
    :confirmLoading="submitting"
    :footer="null"
  >
    <div v-if="visible" class="purchase-order-form">
      <div class="purchase-order-header">
        <div class="header-top">
          <div></div>
          <h1 class="company-name">{{ t.purchaseOrder.companyName }}</h1>
          <a-radio-group v-model:value="lang" size="small" class="lang-switch">
            <a-radio-button value="zh">中文</a-radio-button>
            <a-radio-button value="en">English</a-radio-button>
          </a-radio-group>
        </div>
        <h2 class="purchase-order-title">{{ t.purchaseOrder.title }}</h2>
      </div>

      <div class="purchase-order-content">
        <div class="form-row">
          <div class="form-item">
            <label class="form-label">{{ t.purchaseOrder.defaultOrderNo }}</label>
            <a-input v-model:value="orderNumber" class="invisible-input" />
          </div>
          <div class="form-item">
            <label class="form-label"
              ><span class="required">*</span>{{ t.purchaseOrder.contractNumber }}</label
            >
            <a-input v-model:value="form.contract_number" class="invisible-input note-input" />
          </div>
          <!-- <div class="form-item">
            <label class="form-label">采购人：</label>
            <a-input v-model:value="form.purchase_person" class="invisible-input note-input" disabled />
          </div> -->
        </div>

        <div class="form-row">
          <div class="form-item">
            <label class="form-label">{{ t.purchaseOrder.supplier }}</label>
            <a-select
              v-model:value="form.supplier_name"
              :placeholder="t.purchaseOrder.selectSupplier"
              :loading="loading.suppliers"
              show-search
              :filter-option="false"
              @search="handleSupplierSearch"
              @change="handleSupplierChange"
              class="invisible-select supplier-name-input"
            >
              <a-select-option
                v-for="supplier in supplierOptions"
                :key="supplier.supplier_id"
                :value="supplier.supplier_name"
              >
                {{ supplier.supplier_name }}
              </a-select-option>
            </a-select>
          </div>
          <div class="form-item">
            <label class="form-label"
              ><span class="required">*</span>{{ t.purchaseOrder.entryDate }}</label
            >
            <a-date-picker
              v-model:value="form.entry_date"
              style="width: 100%"
              format="YYYY-MM-DD"
            />
          </div>
        </div>

        <div class="table-container">
          <div v-if="form.related_sales_orders.length > 0" class="related-sales-orders-section">
            <label class="related-sales-orders-label">{{ t.purchaseOrder.relatedSalesOrder }}</label>
            <div class="related-sales-orders-table-wrapper">
              <a-table
                :columns="relatedSalesOrderColumns"
                :data-source="form.related_sales_orders"
                :pagination="false"
                bordered
                size="small"
              >
                <template #bodyCell="{ column, record }">
                  <template v-if="column.key === 'order_number'">
                    <span>{{ record.order_number }}</span>
                  </template>
                  <template v-else-if="column.key === 'product_code'">
                    <span>{{ record.product_code }}</span>
                  </template>
                  <template v-else-if="column.key === 'quantity'">
                    <span>{{ record.quantity }}</span>
                  </template>
                </template>
              </a-table>
            </div>
          </div>
          <a-table
            v-scroll-topbar
            :columns="itemColumns"
            :data-source="form.purchase_items"
            :pagination="false"
            bordered
            size="small"
            :scroll="{ x: 2040, y: 400 }"
          >
            <template #bodyCell="{ column, record, index }">
              <template v-if="column.key === 'no'">
                {{ index + 1 }}
              </template>
              <template v-else-if="column.key === 'business_category'">
                <a-select
                  v-model:value="record.business_category"
                  :placeholder="t.purchaseOrder.selectCategory"
                  :loading="loading.businessCategories"
                  style="width: 100%"
                  class="invisible-select"
                >
                  <a-select-option
                    v-for="category in businessCategoryOptions"
                    :key="category.business_category_id"
                    :value="category.business_category_name"
                  >
                    {{ category.business_category_name }}
                  </a-select-option>
                </a-select>
              </template>
              <template v-else-if="column.key === 'product_code'">
                <a-select
                  v-model:value="record.product_code"
                  :placeholder="t.purchaseOrder.selectProduct"
                  :loading="loading.products"
                  show-search
                  :filter-option="false"
                  @search="value => handleProductSearch(value, index)"
                  @change="value => handleProductChange(value, index)"
                  style="width: 200%"
                  class="invisible-select"
                  optionLabelProp="product_code"
                >
                  <a-select-option
                    v-for="product in productOptions"
                    :key="product.product_id"
                    :value="product.product_code"
                  >
                    {{ product.product_name }}（{{ product.product_code }}）
                  </a-select-option>
                </a-select>
              </template>
              <template v-else-if="column.key === 'product_name'">
                <a-input
                  v-model:value="record.product_name"
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'model'">
                <a-input v-model:value="record.model" style="width: 100%" class="invisible-input" />
              </template>

              <template v-else-if="column.key === 'description'">
                <a-input
                  v-model:value="record.description"
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'unit'">
                <a-input v-model:value="record.unit" style="width: 100%" class="invisible-input" />
              </template>

              <template v-else-if="column.key === 'quantity'">
                <a-input-number
                  v-model:value="record.quantity"
                  :min="1"
                  :precision="0"
                  style="width: 100%"
                  @change="() => calculateRowTotal(index)"
                  class="invisible-input"
                />
              </template>
              <template v-else-if="column.key === 'inbound_quantity'">
                <a-input
                  v-model:value="record.inbound_quantity"
                  style="width: 100%"
                  disabled="true"
                  class="invisible-input"
                />
              </template>
              <template v-else-if="column.key === 'tax_rate'">
                <a-input-number
                  v-model:value="record.tax_rate"
                  :min="0"
                  :max="100"
                  :precision="2"
                  style="width: 100px"
                  class="invisible-input"
                  @change="() => calculateRowTotal(index)"
                />
              </template>

              <template v-else-if="column.key === 'tax_included_price'">
                <a-input-number
                  v-model:value="record.tax_included_price"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  @change="() => calculateRowTotal(index)"
                  class="invisible-input"
                />
              </template>
              <template v-else-if="column.key === 'tax_excluded_price'">
                <a-input
                  :value="formatMoney4(record.tax_excluded_price)"
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'tax_included_amount'">
                <a-input
                  :value="formatMoney4(record.tax_included_amount)"
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>
              <template v-else-if="column.key === 'tax_excluded_amount'">
                <a-input
                  :value="formatMoney4(record.tax_excluded_amount)"
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>
              <template v-else-if="column.key === 'tax_amount'">
                <a-input
                  :value="formatMoney4(record.tax_amount)"
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'status'">
                <a-tag :color="getStatusColor(record.status)">
                  {{ getStatusText(record.status) }}
                </a-tag>
              </template>

              <!-- <template v-else-if="column.key === 'status'">
                <a-select
                  v-model:value="record.status"
                  style="width: 150%"
                  class="invisible-select"
                >
                  <a-select-option :value="1">未入库</a-select-option>
                  <a-select-option :value="2">已全部入库</a-select-option>
                  <a-select-option :value="3">已部分入库</a-select-option>
                  <a-select-option :value="4" >退货</a-select-option>
                </a-select>
              </template> -->

              <template v-else-if="column.key === 'delivery_date'">
                <a-date-picker
                  v-model:value="record.delivery_date"
                  style="width: 100%"
                  format="YYYY-MM-DD"
                  :bordered="false"
                  size="small"
                />
              </template>

              <template v-else-if="column.key === 'settlement_date'">
                <a-date-picker
                  v-model:value="record.settlement_date"
                  format="YYYY-MM-DD"
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'settlement_amount'">
                <a-input-number
                  v-model:value="record.settlement_amount"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="invisible-input"
                  @change="
                    () => {
                      record.unsettled_amount = round4(
                        (record.tax_included_amount || 0) - (record.settlement_amount || 0)
                      )
                      record.settlement_status =
                        record.unsettled_amount === 0
                          ? '全部结算'
                          : record.settlement_amount > 0
                          ? '部分结算'
                          : '未结算'
                    }
                  "
                />
              </template>

              <template v-else-if="column.key === 'unsettled_amount'">
                <a-input
                  :value="
                    formatMoney4(
                      record.unsettled_amount ??
                      (record.tax_included_amount || 0) - (record.settlement_amount || 0)
                    )
                  "
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'settlement_status'">
                <a-tag
                  :color="
                    record.settlement_status === '全部结算'
                      ? 'green'
                      : record.settlement_status === '部分结算'
                      ? 'orange'
                      : 'red'
                  "
                >
                  {{ getSettlementStatusText(record.settlement_status) }}
                </a-tag>
              </template>

              <template v-else-if="column.key === 'remarks'">
                <a-input
                  v-model:value="record.remarks"
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'total_price'">
                <a-input
                  :value="formatMoney4(record.total_price)"
                  disabled
                  style="width: 100%"
                  class="invisible-input"
                />
              </template>

              <template v-else-if="column.key === 'actions'">
                <a-button type="link" size="small" danger @click="deleteItem(index)">
                  {{ t.common.delete }}
                </a-button>
              </template>
            </template>

            <template #footer>
              <div class="table-footer">
                <div class="total-row">
                  <span class="total-label">{{ t.purchaseOrder.totalWithTax }}</span>
                  <a-input
                    :value="formatMoney4(totalAmount)"
                    disabled
                    style="width: 150px"
                    class="invisible-input"
                  />
                </div>
                <div class="add-row">
                  <a-button type="dashed" size="small" @click="addNewItem">
                    <template #icon>
                      <PlusOutlined />
                    </template>
                    {{ t.purchaseOrder.addRow }}
                  </a-button>
                </div>
              </div>
            </template>
          </a-table>
        </div>

        <div class="purchase-order-note">
          <div class="note-row">
            <label class="note-label">{{ t.purchaseOrder.currency }}</label>
            <a-select v-model:value="form.currency" style="width: 100%" @change="handleCurrencyChange">
              <a-select-option v-for="cur in currencyList" :key="cur.currency_code" :value="cur.currency_code">
                {{ cur.currency_name }}
              </a-select-option>
            </a-select>
          </div>
          <div class="note-row">
            <label class="note-label">汇率：</label>
            <a-input-number
              v-model:value="form.exchange_rate"
              :min="0"
              :precision="6"
              :step="0.0001"
              disabled
              placeholder="系统自动填入"
              style="width: 100%"
              class="invisible-input"
            />
          </div>

          <!-- 采购费用登记 -->
          <div class="expenses-section" style="grid-column: span 2">
            <div class="expenses-label">{{ t.purchaseOrder.purchaseExpense }}</div>
            <div class="expenses-row">
              <div class="expense-item">
                <label>{{ t.purchaseOrder.transportFee }}</label>
                <a-input-number
                  v-model:value="form.expenses.transportationFee"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="expense-input"
                />
              </div>
              <div class="expense-item">
                <label>{{ t.purchaseOrder.vat }}</label>
                <a-input-number
                  v-model:value="form.expenses.valueAddedTax"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="expense-input"
                />
              </div>
              <div class="expense-item">
                <label>{{ t.purchaseOrder.handlingFee }}</label>
                <a-input-number
                  v-model:value="form.expenses.handlingFee"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="expense-input"
                />
              </div>
              <div class="expense-item">
                <label>{{ t.purchaseOrder.operatingExpenses }}</label>
                <a-input-number
                  v-model:value="form.expenses.operatingExpenses"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="expense-input"
                />
              </div>
              <div class="expense-item">
                <label>{{ t.purchaseOrder.otherFee }}</label>
                <a-input-number
                  v-model:value="form.expenses.otherFee"
                  :min="0"
                  :precision="4"
                  style="width: 100%"
                  class="expense-input"
                />
              </div>
            </div>
          </div>

          <div class="note-row">
            <label class="note-label">{{ t.common.remarks }}：</label>
            <a-textarea v-model:value="form.remarks" :rows="3" />
          </div>
        </div>

        <div class="form-footer">
          <a-space>
            <a-button @click="handleCancel">{{ t.common.cancel }}</a-button>
            <a-button v-if="!isEdit" @click="handleSaveDraft">{{ t.purchaseOrder.draft }}</a-button>
            <a-button type="primary" :loading="submitting" @click="handleSubmit">{{ t.common.save }}</a-button>
          </a-space>
        </div>
      </div>
    </div>
  </a-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed, h, onUnmounted, nextTick } from 'vue'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { message } from 'ant-design-vue'
import { PlusOutlined } from '@ant-design/icons-vue'
import { purchaseOrdersApi } from '@/api/purchaseOrders'
import { salesOrdersApi } from '@/api/salesOrders'
import { suppliersApi } from '@/api/suppliers'
import { productsApi } from '@/api/products'
import { businessCategoriesApi } from '@/api/businessCategories'
import { useUserStore } from '@/stores/user'
import { saveDraft, loadDraft, clearDraft, hasDraft, formatDraftTime } from '@/utils/draft'
import { round4, formatMoney4 } from '@/utils/money'
import { getDefaultTaxRateByCurrency, applyCurrencyTaxChange } from '@/utils/currencyTax'
import { resolveEntityCurrency } from '@/utils/currency'
import { Modal } from 'ant-design-vue'
import { getLocale, type Lang } from '@/locales'
import type {
  CreatePurchaseOrderRequest,
  PurchaseItem,
  SupplierOption,
  ProductOption,
  BusinessCategoryOption,
  SalesOrder,
  Currency,
} from '@/types'
import { getActiveCurrencies } from '@/api/currencies'
import { getCurrentCustomsRate } from '@/api/customsExchangeRates'

const userStore = useUserStore()

const lang = ref<Lang>('zh')
const t = computed(() => getLocale(lang.value))

const props = defineProps<{
  visible: boolean
  isEdit: boolean
  purchaseOrderData?: any
}>()

dayjs.locale('zh-cn')

const emit = defineEmits<{
  'update:visible': [value: boolean]
  success: [data?: CreatePurchaseOrderRequest]
}>()

// ==================== 可拖拽列宽 ====================
const resizableColumnWidths = reactive<Record<string, number>>({
  product_name: 150,
  model: 100,
  description: 120,
})

// 直接操作 DOM + 同步响应式状态
const startResize = (colKey: string, e: MouseEvent) => {
  e.preventDefault()
  e.stopPropagation()

  const thEl = (e.target as HTMLElement).closest('th') as HTMLElement
  if (!thEl) return

  const startX = e.clientX
  const startWidth = thEl.offsetWidth

  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'

  const onMouseMove = (ev: MouseEvent) => {
    const newWidth = Math.max(60, startWidth + ev.clientX - startX)
    thEl.style.width = newWidth + 'px'
    thEl.style.minWidth = newWidth + 'px'
    thEl.style.maxWidth = newWidth + 'px'
    resizableColumnWidths[colKey] = newWidth
  }

  const onMouseUp = () => {
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

// 为可拖拽列生成 customHeaderCell，包含拖拽手柄渲染
const resizableHeaderCell = (colKey: string) => ({
  style: { position: 'relative' as const, overflow: 'visible' as const },
  onMouseenter: (e: MouseEvent) => {
    const th = (e.target as HTMLElement).closest('th')
    if (th) th.style.cursor = 'col-resize'
  },
  onMouseleave: (e: MouseEvent) => {
    const th = (e.target as HTMLElement).closest('th')
    if (th) th.style.cursor = ''
  },
  onMousedown: (e: MouseEvent) => startResize(colKey, e),
})

const orderNumber = ref('')
const submitting = ref(false)
const loading = reactive({
  suppliers: false,
  products: false,
  businessCategories: false,
  salesOrders: false,
})

const supplierOptions = ref<SupplierOption[]>([])
const productOptions = ref<ProductOption[]>([])
const businessCategoryOptions = ref<BusinessCategoryOption[]>([])
const salesOrderOptions = ref<SalesOrder[]>([])
const currencyList = ref<Currency[]>([])
const exchangeRateLoading = ref(false)
// 从采购计划生成时的来源计划明细行 [{plan_id, item_index, product_code, quantity}]，
// 创建采购订单时随表单提交，由后端据此扣减计划待采购数量（仅创建时使用）
const planRows = ref<any[] | undefined>(undefined)

const form = reactive<
  CreatePurchaseOrderRequest & { purchase_items: PurchaseItem[]; expenses: any; related_sales_orders: any[] }
>({
  contract_number: '',
  supplier_name: '',
  supplier_code: '',
  purchase_items: [],
  currency: 'CNY',
  exchange_rate: 1.0,
  entry_date: dayjs(),
  remarks: '',
  purchase_person: '',
  related_sales_order_id: undefined,
  related_sales_orders: [],
  expenses: {
    transportationFee: 0,
    valueAddedTax: 0,
    handlingFee: 0,
    operatingExpenses: 0,
    otherFee: 0,
  },
})

const itemColumns = computed(() => [
  {
    title: t.value.purchaseOrder.no,
    key: 'no',
    width: 60,
    align: 'center' as const,
    fixed: 'left' as const,
  },
  {
    title: t.value.purchaseOrder.businessCategory,
    key: 'business_category',
    width: 120,
    fixed: 'left' as const,
  },
  {
    title: t.value.purchaseOrder.productCode,
    key: 'product_code',
    width: 120,
    fixed: 'left' as const,
  },
  {
    title: t.value.purchaseOrder.productName,
    key: 'product_name',
    width: resizableColumnWidths.product_name,
    customHeaderCell: () => resizableHeaderCell('product_name'),
  },
  {
    title: t.value.purchaseOrder.model,
    key: 'model',
    width: resizableColumnWidths.model,
    customHeaderCell: () => resizableHeaderCell('model'),
  },
  {
    title: t.value.purchaseOrder.description,
    key: 'description',
    width: resizableColumnWidths.description,
    customHeaderCell: () => resizableHeaderCell('description'),
  },
  { title: t.value.purchaseOrder.unit, key: 'unit', width: 70 },
  { title: t.value.purchaseOrder.quantity, key: 'quantity', width: 80 },
  // { title: '入库数', key: 'inbound_quantity', width: 80 },
  { title: t.value.purchaseOrder.taxRate, key: 'tax_rate', width: 90 },
  {
    title: t.value.purchaseOrder.taxIncludedPrice,
    key: 'tax_included_price',
    width: 100,
    align: 'right' as const,
  },
  {
    title: t.value.purchaseOrder.taxExcludedPrice,
    key: 'tax_excluded_price',
    width: 100,
    align: 'right' as const,
  },
  {
    title: t.value.purchaseOrder.taxIncludedAmount,
    key: 'tax_included_amount',
    width: 110,
    align: 'right' as const,
  },
  {
    title: t.value.purchaseOrder.taxExcludedAmount,
    key: 'tax_excluded_amount',
    width: 110,
    align: 'right' as const,
  },
  {
    title: t.value.purchaseOrder.taxAmount,
    key: 'tax_amount',
    width: 100,
    align: 'right' as const,
  },
  { title: t.value.purchaseOrder.status, key: 'status', width: 100 },
  { title: t.value.purchaseOrder.deliveryDate, key: 'delivery_date', width: 120 },
  { title: t.value.purchaseOrder.settlementDate, key: 'settlement_date', width: 130 },
  {
    title: t.value.purchaseOrder.settlementAmount,
    key: 'settlement_amount',
    width: 100,
    align: 'right' as const,
  },
  {
    title: t.value.purchaseOrder.unsettledAmount,
    key: 'unsettled_amount',
    width: 100,
    align: 'right' as const,
  },
  { title: t.value.purchaseOrder.settlementStatus, key: 'settlement_status', width: 100 },
  { title: t.value.common.remarks, key: 'remarks', width: 150 },
  { title: t.value.purchaseOrder.totalPrice, key: 'total_price', width: 110 },
  { title: t.value.common.action, key: 'actions', width: 70, fixed: 'right' as const },
])

const relatedSalesOrderColumns = computed(() => [
  {
    title: t.value.purchaseOrder.orderNumber,
    key: 'order_number',
  },
  {
    title: t.value.purchaseOrder.productCode,
    key: 'product_code',
    width: 120,
  },
  {
    title: t.value.purchaseOrder.quantity,
    key: 'quantity',
    width: 80,
  },
])

const totalAmount = computed(() => {
  return form.purchase_items.reduce((sum, item) => sum + (item.total_price || 0), 0)
})

const getNewOrderNumber = async () => {
  try {
    const { order_number } = await purchaseOrdersApi.getNewOrderNumber()
    orderNumber.value = order_number
  } catch (error) {
    message.error(t.value.purchaseOrder.getOrderNumberFail)
  }
}

const handleSupplierSearch = async (value: string) => {
  if (!value) {
    const res = await suppliersApi.getAllList()
    supplierOptions.value = res.data || []
    return
  }
  loading.suppliers = true
  try {
    const response = await suppliersApi.getAll({ name: value })
    supplierOptions.value = response.data.map((s: any) => ({
      supplier_id: s.supplier_id || s.id,
      supplier_name: s.supplier_name || s.name,
      supplier_code: s.supplier_code || s.code,
      currency: s.currency,
    }))
  } catch (error) {
    message.error(t.value.purchaseOrder.getSuppliersFail)
  }
  loading.suppliers = false
}

const handleSupplierChange = (value: string) => {
  const supplier = supplierOptions.value.find(s => s.supplier_name === value)
  if (supplier) {
    form.supplier_code = supplier.supplier_code
    // 币种跟随供应商管理中该供应商配置的币种
    const nextCurrency = resolveEntityCurrency(form.currency, supplier.currency)
    if (nextCurrency) handleCurrencyChange(nextCurrency)
  }
}

const loadSalesOrders = async () => {
  try {
    loading.salesOrders = true
    const res = await salesOrdersApi.getAll({ pageSize: 1000 })
    salesOrderOptions.value = res.data?.data || res.data || []
  } catch (error) {
    console.error('加载销售订单列表失败', error)
  } finally {
    loading.salesOrders = false
  }
}

const handleProductSearch = async (value: string, index: number) => {
  if (!value) {
    const res = await productsApi.getAllList()
    productOptions.value = res.data || []
    return
  }
  loading.products = true
  try {
    const response = await productsApi.search(value, value)
    productOptions.value = response.data.map((p: any) => ({
      product_id: p.product_id || p.id,
      product_name: p.product_name || p.name,
      product_code: p.product_code || p.code,
      model: p.model,
      description: p.description,
      unit: p.unit,
      tax_included_price: p.tax_included_price,
    }))
  } catch (error) {
    message.error(t.value.purchaseOrder.getProductsFail)
  }
  loading.products = false
}

const handleProductChange = (value: string, index: number) => {
  const product = productOptions.value.find(p => p.product_code === value)

  if (product) {
    form.purchase_items[index].product_name = product.product_name || ''
    form.purchase_items[index].model = product.model || ''
    form.purchase_items[index].description = product.description || ''
    form.purchase_items[index].unit = product.unit || ''
    if (product.tax_included_price) {
      form.purchase_items[index].tax_included_price = product.tax_included_price
    }
    // 触发价格计算
    calculateRowTotal(index)
  }
}

const handleSalesOrderChange = (value: string | undefined) => {
  if (!value) {
    // 清除关联时不做操作，保留当前商品行
    return
  }

  const salesOrder = salesOrderOptions.value.find(o => o.sales_order_id === value)
  if (!salesOrder) return

  try {
    const salesItems = JSON.parse(salesOrder.sales_items || '[]')
    if (salesItems.length === 0) {
      message.warning(t.value.purchaseOrder.noProductsInSalesOrder)
      return
    }

    // 用销售订单的商品行填充采购商品行
    form.purchase_items = salesItems.map((item: any, index: number) => ({
      no: index + 1,
      business_category: '',
      product_name: item.product_name || '',
      product_code: item.product_code || '',
      model: item.model || '',
      description: item.description || '',
      unit: item.unit || '',
      quantity: item.quantity || 1,
      inbound_quantity: 0,
      tax_rate: item.tax_rate ?? getDefaultTaxRateByCurrency(form.currency),
      tax_included_price: item.tax_included_price || 0,
      tax_excluded_price: 0,
      tax_included_amount: 0,
      tax_excluded_amount: 0,
      tax_amount: 0,
      status: 1,
      delivery_date: undefined,
      invoice_date: undefined,
      invoice_number: '',
      invoice_received: '否',
      settlement_date: undefined,
      settlement_amount: 0,
      unsettled_amount: 0,
      settlement_status: '未结算',
      remarks: '',
      total_price: 0,
    }))

    // 重新计算每行金额
    form.purchase_items.forEach((_, index) => calculateRowTotal(index))

    message.success(
      t.value.purchaseOrder.salesOrderLoaded
        .replace('{orderNumber}', salesOrder.contract_number || salesOrder.order_number)
        .replace('{count}', String(salesItems.length))
    )
  } catch (error) {
    console.error('解析销售订单商品失败', error)
    message.error(t.value.purchaseOrder.salesOrderParseFail)
  }
}

const calculateRowTotal = (index: number) => {
  const item = form.purchase_items[index]
  const taxRateDecimal = item.tax_rate / 100

  item.tax_excluded_price = round4(item.tax_included_price / (1 + taxRateDecimal))

  item.tax_included_amount = round4(item.quantity * item.tax_included_price)

  item.tax_excluded_amount = round4(item.quantity * item.tax_excluded_price)

  item.tax_amount = round4(
    (item.tax_included_amount / (1 + taxRateDecimal)) * taxRateDecimal
  )

  item.total_price = item.tax_included_amount
}

const deleteItem = (index: number) => {
  form.purchase_items.splice(index, 1)
}

const addNewItem = () => {
  form.purchase_items.push({
    no: form.purchase_items.length + 1,
    business_category: '',
    product_name: '',
    product_code: '',
    model: '',
    description: '',
    unit: '',
    quantity: 1,
    inbound_quantity: 0,
    tax_rate: getDefaultTaxRateByCurrency(form.currency),
    tax_included_price: 0,
    tax_excluded_price: 0,
    tax_included_amount: 0,
    tax_excluded_amount: 0,
    tax_amount: 0,
    status: 1,
    delivery_date: undefined,
    invoice_date: undefined,
    invoice_number: '',
    invoice_received: '否',
    settlement_date: undefined,
    settlement_amount: 0,
    unsettled_amount: 0,
    settlement_status: '未结算',
    remarks: '',
    total_price: 0,
  })
}

const handleSubmit = async () => {
  if (submitting.value) return
  if (!form.contract_number) {
    message.error(t.value.purchaseOrder.inputContractNumber)
    return
  }
  if (!form.supplier_name) {
    message.error(t.value.purchaseOrder.selectSupplierMsg)
    return
  }
  if (!form.entry_date) {
    message.error(t.value.purchaseOrder.selectEntryDate)
    return
  }
  if (form.purchase_items.length === 0) {
    message.error(t.value.purchaseOrder.addPurchaseItems)
    return
  }
  const hasMissingCategory = form.purchase_items.some((item: any) => !item.business_category)
  if (hasMissingCategory) {
    message.error(t.value.purchaseOrder.fillAllCategories)
    return
  }

  const formatDate = (date: any) => {
    if (!date) return undefined
    if (typeof date === 'string') return date
    try {
      // 如果是 dayjs 对象，直接调用 format 方法
      if (date && typeof date.format === 'function') {
        return date.format('YYYY-MM-DD')
      }
      return dayjs(date).format('YYYY-MM-DD')
    } catch {
      return undefined
    }
  }

  try {
    submitting.value = true

    // 格式化 purchase_items 中的日期字段
    const formattedItems = form.purchase_items.map((item: any) => ({
      ...item,
      delivery_date: formatDate(item.delivery_date),
      invoice_date: formatDate(item.invoice_date),
      settlement_date: formatDate(item.settlement_date),
    }))

    const submitData: CreatePurchaseOrderRequest = {
      order_number: orderNumber.value,
      contract_number: form.contract_number,
      supplier_name: form.supplier_name,
      supplier_code: form.supplier_code,
      purchase_items: formattedItems,
      currency: form.currency,
      exchange_rate: form.exchange_rate,
      entry_date: formatDate(form.entry_date),
      remarks: form.remarks,
      expenses: form.expenses,
      purchase_person: userStore.user?.username || '',
      related_sales_order_id: form.related_sales_order_id,
      related_sales_orders: form.related_sales_orders.filter(item => item.sales_order_id),
    }

    if (props.isEdit && props.purchaseOrderData?.purchase_order_id) {
      await purchaseOrdersApi.update(props.purchaseOrderData.purchase_order_id, submitData)
      message.success(t.value.purchaseOrder.orderUpdateSuccess)
    } else {
      // 创建时带上来源计划明细行，后端据此扣减计划待采购数量并记录扣减明细
      await purchaseOrdersApi.create({ ...submitData, plan_rows: planRows.value })
      message.success(t.value.purchaseOrder.orderCreateSuccess)
      clearDraft(DRAFT_KEY)
    }

    emit('success', submitData)
    emit('update:visible', false)
  } catch (error: any) {
    message.error(error?.message || t.value.common.error)
  } finally {
    submitting.value = false
  }
}

const handleCancel = () => {
  emit('update:visible', false)
}

const handleCurrencyChange = (value: string) => {
  form.currency = value
  fetchCurrentRate(value)
  applyCurrencyDefaultTaxRate(value)
}

// 币种切换：人民币默认税率 13%，外币默认税率 0%
const applyCurrencyDefaultTaxRate = (currency: string) => {
  applyCurrencyTaxChange(form.purchase_items, currency, calculateRowTotal)
}

// 监听单据日期变化，重新获取汇率（跨月时只匹配当月的汇率）
watch(
  () => form.entry_date,
  () => {
    if (form.currency && form.currency !== 'CNY') {
      fetchCurrentRate(form.currency)
    }
  }
)

// 加载币种列表
const loadCurrencies = async () => {
  try {
    const res = await getActiveCurrencies()
    currencyList.value = res.data || []
  } catch (error) {
    console.error('加载币种列表失败:', error)
  }
}

// 获取当前周汇率
const fetchCurrentRate = async (currency: string) => {
  if (currency === 'CNY') {
    form.exchange_rate = 1.0
    return
  }
  exchangeRateLoading.value = true
  try {
    // 传入单据日期，跨月时只匹配当月的汇率
    const entryDate = form.entry_date
      ? (typeof form.entry_date === 'string'
        ? form.entry_date
        : dayjs(form.entry_date).format('YYYY-MM-DD'))
      : undefined
    const res = await getCurrentCustomsRate(currency, 'CNY', entryDate)
    if (res.data) {
      form.exchange_rate = Number(res.data.rate)
    } else {
      form.exchange_rate = undefined
      message.warning('该日期所在月份尚未设置该币种的海关汇率，请先在海关汇率管理中维护')
    }
  } catch (error) {
    console.error('获取海关汇率失败:', error)
    form.exchange_rate = undefined
  } finally {
    exchangeRateLoading.value = false
  }
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadBasicData()
      loadCurrencies()
      if (!props.isEdit && props.purchaseOrderData) {
        // 预填充模式（从采购计划生成）
        getNewOrderNumber()
        resetForm()
        // 来源计划明细行，创建采购订单时提交给后端扣减计划数量
        planRows.value = props.purchaseOrderData.plan_rows
        form.contract_number = props.purchaseOrderData.contract_number || ''
        form.supplier_name = props.purchaseOrderData.supplier_name || ''
        form.supplier_code = props.purchaseOrderData.supplier_code || ''
        form.currency = props.purchaseOrderData.currency || 'CNY'
        form.purchase_person = userStore.user?.username || ''
        form.related_sales_order_id = props.purchaseOrderData.related_sales_order_id || undefined
        form.entry_date = props.purchaseOrderData.entry_date ? dayjs(props.purchaseOrderData.entry_date) : dayjs()
        form.remarks = props.purchaseOrderData.remarks || ''
        fetchCurrentRate(form.currency)
        if (props.purchaseOrderData.related_sales_orders && Array.isArray(props.purchaseOrderData.related_sales_orders)) {
          form.related_sales_orders = props.purchaseOrderData.related_sales_orders.map((item: any) => ({
            sales_order_id: item.sales_order_id || undefined,
            order_number: item.order_number || '',
            product_code: item.product_code || '',
            quantity: item.quantity || 1,
          }))
        }
        if (props.purchaseOrderData.purchase_items && Array.isArray(props.purchaseOrderData.purchase_items)) {
          form.purchase_items = props.purchaseOrderData.purchase_items.map((item: any) => ({
            ...item,
            delivery_date: item.delivery_date ? dayjs(item.delivery_date) : undefined,
            invoice_date: item.invoice_date ? dayjs(item.invoice_date) : undefined,
            settlement_date: item.settlement_date ? dayjs(item.settlement_date) : undefined,
          }))
        }
      } else if (!props.isEdit) {
        getNewOrderNumber()
        resetForm()
        form.purchase_person = userStore.user?.username || ''
        checkDraft()
      } else if (props.purchaseOrderData) {
        form.contract_number = props.purchaseOrderData.contract_number || ''
        form.supplier_name = props.purchaseOrderData.supplier_name
        form.supplier_code = props.purchaseOrderData.supplier_code
        form.currency = props.purchaseOrderData.currency || 'CNY'
        form.purchase_person = props.purchaseOrderData.purchase_person || ''
        form.related_sales_order_id = props.purchaseOrderData.related_sales_order_id || undefined
        fetchCurrentRate(form.currency)
        if (props.purchaseOrderData.entry_date) {
          form.entry_date = dayjs(props.purchaseOrderData.entry_date)
        } else {
          form.entry_date = dayjs()
        }
        form.remarks = props.purchaseOrderData.remarks || ''
        orderNumber.value = props.purchaseOrderData.order_number || ''
        try {
          const items = JSON.parse(props.purchaseOrderData.purchase_items || '[]')
          // 将 purchase_items 中的日期字符串转换为 dayjs 对象
          form.purchase_items = items.map((item: any) => ({
            ...item,
            delivery_date: item.delivery_date ? dayjs(item.delivery_date) : undefined,
            invoice_date: item.invoice_date ? dayjs(item.invoice_date) : undefined,
            settlement_date: item.settlement_date ? dayjs(item.settlement_date) : undefined,
          }))
        } catch {
          form.purchase_items = []
        }
        try {
          const relatedSalesOrdersRaw = props.purchaseOrderData.related_sales_orders
          if (relatedSalesOrdersRaw) {
            form.related_sales_orders = typeof relatedSalesOrdersRaw === 'string'
              ? JSON.parse(relatedSalesOrdersRaw)
              : relatedSalesOrdersRaw
          } else {
            form.related_sales_orders = []
          }
        } catch {
          form.related_sales_orders = []
        }
        try {
          const expensesRaw = props.purchaseOrderData.expenses
          if (expensesRaw) {
            form.expenses = typeof expensesRaw === 'string'
              ? JSON.parse(expensesRaw)
              : expensesRaw
          } else {
            form.expenses = {
              transportationFee: 0,
              valueAddedTax: 0,
              handlingFee: 0,
              operatingExpenses: 0,
              otherFee: 0,
            }
          }
        } catch {
          form.expenses = {
            transportationFee: 0,
            valueAddedTax: 0,
            handlingFee: 0,
            operatingExpenses: 0,
            otherFee: 0,
          }
        }
      }
    }
  }
)

watch(
  () => props.visible,
  visible => {
    if (visible && !props.isEdit) {
      if (form.purchase_items.length === 0) {
        addNewItem()
      }
    }
  }
)

const loadBasicData = async () => {
  try {
    const [suppliers, products, businessCategories] = await Promise.all([
      suppliersApi.getAllList(),
      productsApi.getAllList(),
      businessCategoriesApi.getAllList(),
    ])
    supplierOptions.value = suppliers.data || []
    productOptions.value = products.data || []
    businessCategoryOptions.value = businessCategories.data || []
  } catch (error) {
    message.error(t.value.purchaseOrder.loadBasicDataFail)
  }
  await loadSalesOrders()
}

const resetForm = () => {
  form.contract_number = ''
  form.supplier_name = ''
  form.supplier_code = ''
  form.purchase_items = []
  planRows.value = undefined
  form.currency = 'CNY'
  form.exchange_rate = 1.0
  form.entry_date = dayjs()
  form.remarks = ''
  form.purchase_person = ''
  form.related_sales_order_id = undefined
  form.related_sales_orders = []
  form.expenses = {
    transportationFee: 0,
    valueAddedTax: 0,
    handlingFee: 0,
    operatingExpenses: 0,
    otherFee: 0,
  }
  orderNumber.value = ''
}

// ==================== 暂存功能 ====================
const DRAFT_KEY = 'purchase_order'

const handleSaveDraft = () => {
  const draftData = {
    contract_number: form.contract_number,
    supplier_name: form.supplier_name,
    supplier_code: form.supplier_code,
    purchase_items: form.purchase_items,
    currency: form.currency,
    exchange_rate: form.exchange_rate,
    entry_date: form.entry_date
      ? typeof form.entry_date === 'string'
        ? form.entry_date
        : dayjs(form.entry_date).format('YYYY-MM-DD')
      : '',
    remarks: form.remarks,
    expenses: form.expenses,
    related_sales_order_id: form.related_sales_order_id,
    related_sales_orders: form.related_sales_orders,
  }
  const summary = form.supplier_name
    ? `${form.supplier_name} - ${form.purchase_items.length}个商品`
    : `${form.purchase_items.length}个商品`
  saveDraft(DRAFT_KEY, draftData, summary)
  message.success(t.value.purchaseOrder.draftSuccess)
}

const restoreDraft = () => {
  const draft = loadDraft(DRAFT_KEY)
  if (!draft) return
  form.contract_number = draft.data.contract_number || ''
  form.supplier_name = draft.data.supplier_name || ''
  form.supplier_code = draft.data.supplier_code || ''
  // 将 purchase_items 中的 delivery_date 字符串转换为 dayjs 对象
  const items = draft.data.purchase_items || []
  form.purchase_items = items.map((item: any) => ({
    ...item,
    delivery_date: item.delivery_date ? dayjs(item.delivery_date) : undefined,
  }))
  form.currency = draft.data.currency || 'CNY'
  // 将日期字符串转换为 dayjs 对象
  form.entry_date = draft.data.entry_date ? dayjs(draft.data.entry_date) : dayjs()
  form.remarks = draft.data.remarks || ''
  form.related_sales_order_id = draft.data.related_sales_order_id || undefined
  form.related_sales_orders = draft.data.related_sales_orders || []
  form.expenses = draft.data.expenses || {
    transportationFee: 0,
    valueAddedTax: 0,
    handlingFee: 0,
    operatingExpenses: 0,
    otherFee: 0,
  }
  fetchCurrentRate(form.currency)
}

const checkDraft = () => {
  if (hasDraft(DRAFT_KEY)) {
    const draft = loadDraft(DRAFT_KEY)
    if (draft) {
      const timeText = formatDraftTime(draft.timestamp)
      Modal.confirm({
        title: t.value.purchaseOrder.restoreDraftTitle,
        content: t.value.purchaseOrder.restoreDraftContent
          .replace('{summary}', draft.summary)
          .replace('{time}', timeText),
        okText: t.value.purchaseOrder.restore,
        cancelText: t.value.purchaseOrder.discard,
        zIndex: 1050,
        onOk: () => {
          restoreDraft()
          message.success(t.value.purchaseOrder.draftRestored)
        },
        onCancel: () => {
          clearDraft(DRAFT_KEY)
        },
      })
    }
  }
}

const getStatusColor = (status: number) => {
  const colorMap: Record<number, string> = {
    1: 'blue', // 未入库
    2: 'green', // 已全部入库
    3: 'orange', // 已部分入库
  }
  return colorMap[status] || 'default'
}
const getStatusText = (status: number) => {
  const textMap: Record<number, string> = {
    1: t.value.purchaseOrder.notInStock,
    2: t.value.purchaseOrder.fullyInStock,
    3: t.value.purchaseOrder.partiallyInStock,
  }
  return textMap[status] || t.value.purchaseOrder.unknown
}

const getSettlementStatusText = (status: string) => {
  const textMap: Record<string, string> = {
    全部结算: t.value.purchaseOrder.fullySettled,
    部分结算: t.value.purchaseOrder.partiallySettled,
    未结算: t.value.purchaseOrder.unsettled,
  }
  return textMap[status] || t.value.purchaseOrder.unsettled
}
</script>

<style scoped lang="scss">
.purchase-order-form {
  padding: 20px;
}

.purchase-order-header {
  text-align: center;
  margin-bottom: 30px;

  .header-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;

    .lang-switch {
      flex-shrink: 0;
    }
  }

  .company-name {
    font-size: 22px;
    font-weight: bold;
    margin: 0;
    color: #000;
  }

  .purchase-order-title {
    font-size: 20px;
    font-weight: bold;
    margin: 0;
    color: #000;
  }
}

.purchase-order-content {
  margin-bottom: 20px;
}

.form-row {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;

  .form-item {
    flex: 1;
    display: flex;
    align-items: center;

    .supplier-name-input {
      min-width: 300px !important;
    }

    .form-label {
      white-space: nowrap;
      margin-right: 8px;
      min-width: 100px;
      font-size: 14px;
    }

    .form-input {
      flex: 1;
    }
  }
}

.table-container {
  margin-bottom: 20px;

  .related-sales-orders-section {
    margin-bottom: 12px;
    padding: 8px;
    background: #fafafa;
    border: 1px solid #e8e8e8;
    border-radius: 4px;

    .related-sales-orders-label {
      display: block;
      margin-bottom: 6px;
      font-size: 13px;
      font-weight: bold;
      color: #333;
    }

    .related-sales-orders-table-wrapper {
      width: 50%;
    }

    :deep(.ant-table) {
      .ant-table-tbody > tr > td,
      .ant-table-thead > tr > th {
        padding: 2px 8px;
        font-size: 12px;
        line-height: 1.2;
      }
    }
  }

  :deep(.ant-table) {
    .ant-table-tbody > tr > td {
      padding: 4px 8px;
    }
  }
}

.table-footer {
  padding: 12px;

  .total-row {
    display: flex;
    align-items: center;
    gap: 16px;

    .total-label {
      font-weight: bold;
      font-size: 16px;
      white-space: nowrap;
    }
  }

  .add-row {
    text-align: right;
    padding-top: 12px;
  }
}

.purchase-order-note {
  padding: 16px;
  background: #fafafa;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;

  .note-row {
    display: flex;
    align-items: center;

    &:nth-child(n + 3):nth-child(-n + 4) {
      margin-top: 12px;
    }

    .note-label {
      white-space: nowrap;
      margin-right: 12px;
      min-width: 100px;
      font-size: 14px;
    }

    .note-input {
      flex: 1;
    }
  }
}

.expenses-section {
  margin: 20px 0;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 4px;
  border: 1px solid #e8e8e8;

  .expenses-label {
    font-weight: bold;
    font-size: 14px;
    margin-bottom: 12px;
    color: #333;
  }

  .expenses-row {
    display: flex;
    gap: 20px;

    .expense-item {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;

      label {
        font-size: 13px;
        color: #666;
      }

      .expense-input {
        border: 1px solid #d9d9d9;
        border-radius: 4px;
        padding: 4px 8px;

        &:hover {
          border-color: #40a9ff;
        }
      }
    }
  }
}

.form-footer {
  text-align: right;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}

.invisible-input {
  border: none !important;
  background: transparent !important;
  box-shadow: none !important;
  padding: 4px 8px !important;

  &:hover {
    background: #f5f5f5 !important;
    border: 1px dashed #d9d9d9 !important;
  }
}

.invisible-select {
  :deep(.ant-select-selector) {
    border: none !important;
    background: transparent !important;
    box-shadow: none !important;
  }

  :deep(.ant-select-arrow) {
    display: none !important;
  }
}

.required {
  color: #ff4d4f;
  margin-right: 4px;
}

.resize-handle {
  position: absolute;
  top: 0;
  right: -4px;
  width: 8px;
  height: 100%;
  cursor: col-resize;
  z-index: 10;
  user-select: none;

  &::after {
    content: '';
    position: absolute;
    top: 25%;
    right: 3px;
    width: 2px;
    height: 50%;
    background: #d9d9d9;
    border-radius: 1px;
    transition: background 0.2s;
  }

  &:hover::after,
  &:active::after {
    background: #1890ff;
  }

  &:hover,
  &:active {
    background-color: rgba(24, 144, 255, 0.08);
  }
}
</style>
