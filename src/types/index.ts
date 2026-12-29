export interface Expenses {
  transportationFee?: number
  valueAddedTax?: number
  handlingFee?: number
  operatingExpenses?: number
  otherFee?: number
}

export interface Customer {
  customer_id: string
  customer_name: string
  customer_code: string
  customer_tax_number: string
  register_address: string
  customer_phone: string
  customer_email: string
  bank_name: string
  bank_account: string
  bank_code: string
  contact: string
  contact_phone: string
  receiver: string
  receiver_phone?: string
  receiver_address: string
  zip_code?: string
  express_account?: string
  currency?: string
  country?: string
  region?: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateCustomerRequest {
  customer_name: string
  customer_code: string
  customer_tax_number?: string
  register_address?: string
  customer_phone?: string
  customer_email?: string
  bank_name?: string
  bank_account?: string
  bank_code?: string
  contact?: string
  contact_phone?: string
  receiver?: string
  receiver_phone?: string
  receiver_address?: string
  zip_code?: string
  express_account?: string
  currency?: string
  country?: string
  region?: string
  remarks?: string
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> { }

export interface CustomerQueryParams {
  page?: number
  pageSize?: number
  name?: string
  code?: string
  taxNumber?: string
  sortOrder?: 'asc' | 'desc'
}

export interface Supplier {
  supplier_id: string
  supplier_name: string
  supplier_code: string
  supplier_tax_number: string
  register_address: string
  supplier_phone: string
  supplier_email: string
  bank_name: string
  bank_account: string
  bank_code: string
  contact: string
  contact_phone: string
  currency?: string
  country?: string
  region?: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateSupplierRequest {
  supplier_name: string
  supplier_code: string
  supplier_tax_number?: string
  register_address?: string
  supplier_phone?: string
  supplier_email?: string
  bank_name?: string
  bank_account?: string
  bank_code?: string
  contact?: string
  contact_phone?: string
  currency?: string
  country?: string
  region?: string
  remarks?: string
}

export interface UpdateSupplierRequest extends Partial<CreateSupplierRequest> { }

export interface SupplierQueryParams {
  page?: number
  pageSize?: number
  name?: string
  code?: string
}

export interface SupplierOption {
  supplier_id: string
  supplier_name: string
  supplier_code: string
  currency?: string
}

export interface PaymentMethod {
  payment_method_id: string
  payment_method_name: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreatePaymentMethodRequest {
  payment_method_name: string
  remarks?: string
}

export interface UpdatePaymentMethodRequest extends Partial<CreatePaymentMethodRequest> { }

export interface PaymentMethodQueryParams {
  page?: number
  pageSize?: number
  name?: string
}

export interface ProductClassificationSelection {
  classification_name: string
  level1: string
  level2: string
}

export interface Product {
  product_id: string
  product_name: string
  model?: string
  description?: string
  product_code: string
  unit?: string
  stock?: number
  tax_included_price?: number
  tax_excluded_price?: number
  product_classification?: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateProductRequest {
  product_name: string
  model?: string
  description?: string
  product_code: string
  unit?: string
  stock?: number
  tax_included_price?: number
  tax_excluded_price?: number
  product_classification?: string
  remarks?: string
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> { }

export interface ProductQueryParams {
  page?: number
  pageSize?: number
  name?: string
  code?: string
  model?: string
}

export interface WarehousingExpenseReportParams {
  startDate?: string
  endDate?: string
  orderNumber?: string
  contractNumber?: string
  productKeyword?: string
}

export interface WarehousingExpenseReportItem {
  warehousing_order_id: string
  order_number: string
  warehousing_time: string
  supplier_name: string
  contract_number: string
  currency: string
  remarks: string
  product_code: string
  product_name: string
  model: string
  unit: string
  quantity: number
  tax_included_price: number
  total_price: number
  tariff: number
  transportation_fee: number
  customs_fee: number
  warehousing_other_fee: number
  warehousing_expense_subtotal: number
  purchase_transportation_fee: number
  purchase_tariff: number
  purchase_value_added_tax: number
  purchase_handling_fee: number
  purchase_other_fee: number
  purchase_expense_subtotal: number
  total_expenses: number
  warehousing_person: string
}

export interface DeliveryExpenseReportParams {
  startDate?: string
  endDate?: string
  orderNumber?: string
  contractNumber?: string
  productKeyword?: string
}

export interface DeliveryExpenseReportItem {
  delivery_order_id: string
  order_number: string
  delivery_time: string
  contract_number: string
  customer_name: string
  currency: string
  remarks: string
  product_code: string
  product_name: string
  specification: string
  unit: string
  quantity: number
  tax_included_price: number
  total_price: number
  express_delivery_fee: number
  transportation_fee: number
  customs_fee: number
  delivery_other_fee: number
  delivery_expense_subtotal: number
  sales_transportation_fee: number
  sales_handling_fee: number
  sales_other_fee: number
  sales_expense_subtotal: number
  total_expenses: number
  delivery_person: string
}

export interface InventoryReportItem {
  product_id: string
  product_name: string
  product_code: string
  model: string
  unit: string
  // 期初
  opening_stock: number
  opening_stock_included_price: number
  opening_stock_excluded_price: number
  opening_stock_included_amount: number
  opening_stock_excluded_amount: number
  // 本期入库
  inbound_quantity: number
  inbound_included_price: number
  inbound_excluded_price: number
  inbound_included_amount: number
  inbound_excluded_amount: number
  // 本期出库
  outbound_quantity: number
  outbound_included_price: number
  outbound_excluded_price: number
  outbound_included_amount: number
  outbound_excluded_amount: number
  // 结余
  closing_stock: number
  closing_stock_included_price: number
  closing_stock_excluded_price: number
  closing_stock_included_amount: number
  closing_stock_excluded_amount: number
}

export interface BusinessCategory {
  business_category_id: string
  business_category_name: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateBusinessCategoryRequest {
  business_category_name: string
  remarks?: string
}

export interface UpdateBusinessCategoryRequest extends Partial<CreateBusinessCategoryRequest> { }

export interface BusinessCategoryQueryParams {
  page?: number
  pageSize?: number
  name?: string
}

export interface SalesOrderItem {
  no: number
  business_category: string
  product_name: string
  model?: string
  description?: string
  unit?: string
  quantity: number
  outbound_quantity: number
  tax_rate: number
  tax_included_price: number
  tax_excluded_price: number
  tax_included_amount: number
  tax_excluded_amount: number
  tax_amount: number
  status?: number
  purchase_status?: number
  remarks?: string
  product_code?: string
}

export interface SalesOrder {
  sales_order_id: string
  order_number: string
  contract_number?: string
  customer_name: string
  customer_code: string
  payment_method: string
  sales_items: string
  sales_date: string
  status: 1 | 2 | 3
  tax_included_amount: number
  currency: string
  exchange_rate: number
  entry_date?: string
  remarks?: string
  expenses?: string
  sales_person?: string
  created_at: string
  updated_at: string
}

export interface CreateSalesOrderRequest {
  contract_number?: string
  customer_name: string
  customer_code: string
  payment_method: string
  sales_items: SalesOrderItem[]
  currency?: string
  exchange_rate?: number
  entry_date?: string
  remarks?: string
  expenses?: Expenses
  sales_person?: string
  tax_included_amount?: number
}

export interface UpdateSalesOrderRequest extends Partial<CreateSalesOrderRequest> { }

export interface SalesOrderQueryParams {
  page?: number
  pageSize?: number
  orderNumber?: string
  customerName?: string
  customerCode?: string
  contractNumber?: string
  quotationNumber?: string
  salesDate?: string
  startDate?: string
  endDate?: string
}

export interface CustomerOption {
  customer_id: string
  customer_name: string
  customer_code: string
  currency?: string
}

export interface ProductOption {
  product_id: string
  product_name: string
  product_code: string
  model?: string
  description?: string
  unit?: string
  stock?: number
  tax_included_price?: number
}

export interface PaymentMethodOption {
  payment_method_id: string
  payment_method_name: string
}

export interface BusinessCategoryOption {
  business_category_id: string
  business_category_name: string
}

// 产品分类相关类型
export interface ClassificationTree {
  [level1Name: string]: {
    [level2Name: string]: string
  }
}

export interface ProductClassification {
  product_classification_id: string
  classification_name: string
  classification_data: ClassificationTree
  description?: string
  creator?: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateProductClassificationRequest {
  classification_name: string
  classification_data?: ClassificationTree
  description?: string
  remarks?: string
}

export interface UpdateProductClassificationRequest {
  classification_name?: string
  classification_data?: ClassificationTree
  description?: string
  remarks?: string
}

export interface ProductClassificationQueryParams {
  page?: number
  pageSize?: number
  name?: string
}

export interface ProductClassificationOption {
  product_classification_id: string
  classification_name: string
}

export interface ApiResponse<T> {
  success: boolean
  data: T
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    total: number
    page: number
    pageSize: number
    totalPages: number
  }
}

export interface PurchaseItem {
  no: number
  business_category: string
  product_name: string
  product_code: string
  model?: string
  description?: string
  unit?: string
  quantity: number
  inbound_quantity: number
  tax_rate: number
  tax_included_price: number
  tax_excluded_price: number
  tax_included_amount: number
  tax_excluded_amount: number
  tax_amount: number
  status: number
  delivery_date?: string
  remarks?: string
  total_price?: number
}

export interface RelatedSalesOrderItem {
  sales_order_id: string
  order_number: string
  product_code: string
  quantity: number
}

export interface PurchaseOrder {
  purchase_order_id: string
  order_number: string
  contract_number?: string
  /** 创建时的计划扣减记录（删除时据此原路回补计划数量），历史单据为 null */
  plan_deductions?: string | null
  supplier_name: string
  supplier_code: string
  purchase_items: string
  currency: string
  exchange_rate: number
  entry_date?: string
  status: 1 | 2 | 3
  remarks?: string
  expenses?: string
  purchase_person?: string
  related_sales_order_id?: string
  related_sales_orders?: string
  related_sales_order_numbers?: string[]
  created_at: string
  updated_at: string
}

export interface CreatePurchaseOrderRequest {
  contract_number?: string
  supplier_name: string
  supplier_code: string
  purchase_items: PurchaseItem[]
  currency?: string
  exchange_rate?: number
  entry_date?: string
  remarks?: string
  expenses?: Expenses
  purchase_person?: string
  related_sales_order_id?: string
  related_sales_orders?: RelatedSalesOrderItem[]
  /** 从采购计划生成时的来源计划明细行，后端据此扣减待采购数量并记录扣减明细 */
  plan_rows?: PlanRow[]
}

export interface UpdatePurchaseOrderRequest extends Partial<CreatePurchaseOrderRequest> { }

export interface PurchaseOrderQueryParams {
  page?: number
  pageSize?: number
  supplierName?: string
  supplierCode?: string
  orderNumber?: string
  contractNumber?: string
  relatedSalesOrderNumber?: string
  productCode?: string
  productName?: string
  productModel?: string
  startDate?: string
  endDate?: string
}

export interface PurchasePlanItem {
  no: number
  product_code: string
  product_name: string
  model?: string
  description?: string
  quantity: number
  sales_quantity?: number
  unit?: string
  delivery_date?: string
  remarks?: string
  purchase_status?: string
}

export interface PurchasePlan {
  purchase_plan_id: string
  plan_number: string
  sales_order_id?: string
  contract_number?: string
  customer_name?: string
  plan_items: string
  currency: string
  entry_date?: string
  sales_person?: string
  status: 'pending' | 'partial' | 'purchased' | 'cancelled'
  remarks?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface PurchasePlanQueryParams {
  page?: number
  pageSize?: number
  planNumber?: string
  contractNumber?: string
  customerName?: string
  salesPerson?: string
  status?: string[]
  startDate?: string
  endDate?: string
}

// 入库计划
export interface InboundPlanItem {
  no: number
  product_code: string
  product_name: string
  model?: string
  description?: string
  quantity: number
  purchase_quantity?: number
  unit?: string
  tax_included_price?: number
  tax_rate?: number
  delivery_date?: string
  remarks?: string
  inbound_status?: string
}

export interface InboundPlan {
  inbound_plan_id: string
  plan_number: string
  purchase_order_id?: string
  contract_number?: string
  supplier_name?: string
  plan_items: string
  currency: string
  entry_date?: string
  purchase_person?: string
  status: 'pending' | 'partial' | 'completed' | 'cancelled'
  remarks?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface InboundPlanQueryParams {
  page?: number
  pageSize?: number
  planNumber?: string
  contractNumber?: string
  supplierName?: string
  purchasePerson?: string
  statusList?: string[]
  startDate?: string
  endDate?: string
}

// 出库计划
export interface OutboundPlanItem {
  no: number
  product_code: string
  product_name: string
  model?: string
  description?: string
  quantity: number
  sales_quantity?: number
  unit?: string
  tax_included_price?: number
  tax_rate?: number
  delivery_date?: string
  remarks?: string
  outbound_status?: string
}

export interface OutboundPlan {
  outbound_plan_id: string
  plan_number: string
  sales_order_id?: string
  contract_number?: string
  customer_name?: string
  plan_items: string
  currency: string
  entry_date?: string
  sales_person?: string
  status: 'pending' | 'partial' | 'completed' | 'cancelled'
  remarks?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface OutboundPlanQueryParams {
  page?: number
  pageSize?: number
  planNumber?: string
  contractNumber?: string
  customerName?: string
  salesPerson?: string
  statusList?: string[]
  startDate?: string
  endDate?: string
}

// 计划生成单据时的来源计划明细行（创建单据时提交，后端据此扣减计划待办数量并记录扣减明细）
export interface PlanRow {
  plan_id: string
  item_index: number
  product_code: string
  quantity: number
}

// 删除单据时回补计划数量的摘要（DELETE 响应的 data）
export interface PlanRestoreSummary {
  restoredPlans: number
  restoredQty: number
  unmatchedQty: number
}

export interface User {
  user_id: string
  username: string
  role: 'admin' | 'advanced' | 'normal'
  phone: string
  email: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  password: string
  phone: string
  email: string
  remarks?: string
}

export interface UpdateUserRequest {
  username?: string
  password?: string
  role?: 'admin' | 'advanced' | 'normal'
  phone?: string
  email?: string
  remarks?: string
}

export interface CreateUserRequest {
  username: string
  password: string
  role: 'admin' | 'advanced' | 'normal'
  phone: string
  email: string
  remarks?: string
}

export interface UserQueryParams {
  page?: number
  pageSize?: number
  username?: string
  role?: string
}

export interface AuthResponse {
  user: {
    userId: string
    username: string
    role: string
    phone?: string
    email?: string
  }
  token: string
}

export type UserRole = 'admin' | 'advanced' | 'normal'

export interface QuotationItem {
  no: number
  product_name: string
  product_code?: string
  model?: string
  description?: string
  unit?: string
  quantity: string
  unit_price: number
  total_amount: number
  status: 1 | 2
  remarks?: string
}

export interface Quotation {
  quotation_id: string
  quotation_number: string
  customer_name: string
  customer_code: string
  quotation_items: string
  created_at: string
  status: 1 | 2 | 3 | 4
  remarks?: string
  validity_period?: string
  delivery_method?: string
  tax_rate?: number
  tax_included_amount: number
  currency: string
  entry_date?: string
  updated_at: string
}

export interface CreateQuotationRequest {
  customer_name: string
  customer_code: string
  quotation_items: string
  validity_period?: string
  delivery_method?: string
  tax_rate?: number
  currency?: string
  remarks?: string
  entry_date?: string
}

export interface UpdateQuotationRequest extends Partial<CreateQuotationRequest> { }

export interface QuotationQueryParams {
  page?: number
  pageSize?: number
  customerName?: string
  customerCode?: string
  quotationNumber?: string
  startDate?: string
  endDate?: string
}

export interface QuotationResponse {
  quotation_id: string
  quotation_number: string
  customer_name: string
  customer_code: string
  quotation_items: QuotationItem[]
  created_at: string
  status: 1 | 2 | 3 | 4
  remarks?: string
  validity_period?: string
  delivery_method?: string
  tax_rate?: number
  updated_at: string
}

export interface WarehousingItem {
  no: number
  product_code: string
  product_name: string
  description?: string
  unit?: string
  quantity: number
  max_quantity?: number
  remarks?: string
  total_price?: number
  model?: string
  tax_rate?: number
  tax_included_price?: number
}

export interface WarehousingExpenses {
  tariff?: number
  transportationFee?: number
  customsFee?: number
  otherFee?: number
}

export interface WarehousingOrder {
  warehousing_order_id: string
  order_number: string
  contract_number?: string
  /** 创建时关联的采购订单（删除时据此回退到同一张订单） */
  purchase_order_id?: string
  /** 创建时的计划扣减记录（删除时据此原路回补计划数量），历史单据为 null */
  plan_deductions?: string | null
  warehousing_items: string
  warehousing_time: string
  entry_date?: string
  tracking_number?: string
  customer_name?: string
  customer_address?: string
  total_amount: number
  currency: string
  exchange_rate?: number
  warehousing_person?: string
  contact_phone?: string
  remarks?: string
  expenses?: string
  created_at: string
  updated_at: string
}

export interface CreateWarehousingOrderRequest {
  contract_number?: string
  /** 具体采购订单（同一合同编号可能对应多张采购订单，仅用于后端定位明细） */
  purchase_order_id?: string
  warehousing_items?: WarehousingItem[]
  warehousing_time?: string
  entry_date?: string
  tracking_number?: string
  customer_name?: string
  customer_address?: string
  total_amount?: number
  currency?: string
  exchange_rate?: number
  warehousing_person?: string
  contact_phone?: string
  remarks?: string
  expenses?: WarehousingExpenses
  /** 从入库计划生成时的来源计划明细行，后端据此扣减待入库数量并记录扣减明细 */
  plan_rows?: PlanRow[]
}

export interface UpdateWarehousingOrderRequest extends Partial<CreateWarehousingOrderRequest> { }

export interface WarehousingOrderQueryParams {
  page?: number
  pageSize?: number
  productName?: string
  productCode?: string
  productModel?: string
  orderNumber?: string
  contractNumber?: string
  customerName?: string
  warehousingDate?: string
  trackingNumber?: string
}

export interface DeliveryExpenses {
  expressDeliveryFee?: number
  transportationFee?: number
  customsFee?: number
  otherFee?: number
}

export interface DeliveryItem {
  no: number
  product_code: string
  product_name: string
  model?: string
  specification: string
  unit: string
  quantity: number
  max_quantity?: number
  stock?: number
  tax_rate?: number
  tax_included_price?: number
  amount?: number
  remarks?: string
}

export interface DeliveryOrder {
  delivery_order_id: string
  order_number: string
  contract_number?: string
  /** 创建时关联的销售订单（删除时据此回退到同一张订单） */
  sales_order_id?: string
  /** 创建时的计划扣减记录（删除时据此原路回补计划数量），历史单据为 null */
  plan_deductions?: string | null
  customer_name: string
  customer_address: string
  delivery_items: string
  delivery_time: string
  delivery_date?: string
  entry_date?: string
  currency: string
  exchange_rate?: number
  total_amount: number
  expenses?: string
  tracking_number?: string
  delivery_person: string
  contact_phone: string
  remarks?: string
  created_at: string
  updated_at: string
}

export interface CreateDeliveryOrderRequest {
  contract_number?: string
  /** 具体销售订单（同一合同编号可能对应多张销售订单，仅用于后端定位明细） */
  sales_order_id?: string
  customer_name: string
  customer_address: string
  delivery_items: DeliveryItem[] | string
  delivery_time?: string
  delivery_date?: string
  entry_date?: string
  currency?: string
  exchange_rate?: number
  total_amount?: number
  tracking_number?: string
  delivery_person?: string
  contact_phone?: string
  remarks?: string
  expenses?: DeliveryExpenses
  /** 从出库计划生成时的来源计划明细行，后端据此扣减待出库数量并记录扣减明细 */
  plan_rows?: PlanRow[]
}

export interface UpdateDeliveryOrderRequest extends Partial<CreateDeliveryOrderRequest> { }

export interface DeliveryOrderQueryParams {
  page?: number
  pageSize?: number
  productName?: string
  productCode?: string
  productModel?: string
  orderNumber?: string
  contractNumber?: string
  customerName?: string
  deliveryDate?: string
  trackingNumber?: string
}

export interface UndeliveredSalesOrder {
  sales_order_id: string
  order_number: string
  customer_name: string
  customer_address?: string
  sales_items: string
  currency: string
  tax_included_amount: number
  remarks?: string
}

// 应收账款
export interface Receivable {
  receivable_id: string
  customer_id: string
  customer_name?: string
  source_bill_type: 1 | 2  // 1=出库单, 2=销售退货单
  source_bill_id: string
  contract_number?: string
  amount: number
  received_amount: number
  balance_amount: number
  due_date: string
  status: 0 | 1 | 2  // 0=未结算, 1=部分结算, 2=已结算
  billing_status: 0 | 1 | 2  // 0=未开票, 1=已开票, 2=部分开票
  handling_fee: number
  payment_method?: string  // 结算方式
  delivery_time?: string  // 出库时间
  create_time: string
  update_time: string
}

export interface ReceivableQueryParams {
  page?: number
  pageSize?: number
  customer_name?: string
  source_bill_id?: string
  status?: number | number[]
  billing_status?: number | number[]
  start_date?: string
  end_date?: string
  delivery_time_start?: string
  delivery_time_end?: string
  amount_filter?: string
  received_amount_filter?: string
  balance_amount_filter?: string
  handling_fee_filter?: string
}

// 应付账款
export interface Payable {
  payable_id: string
  supplier_id: string
  supplier_name?: string
  source_bill_type: 1 | 2  // 1=入库单, 2=采购退货单
  source_bill_id: string
  contract_number?: string
  amount: number
  received_amount: number
  balance_amount: number
  due_date: string
  status: 0 | 1 | 2  // 0=未结算, 1=部分结算, 2=已结算
  billing_status: 0 | 1 | 2  // 0=未开票, 1=已开票, 2=部分开票
  handling_fee: number
  payment_method?: string  // 结算方式
  warehousing_time?: string  // 入库时间
  create_time: string
  update_time: string
}

export interface PayableQueryParams {
  page?: number
  pageSize?: number
  supplier_name?: string
  source_bill_id?: string
  status?: number | number[]
  billing_status?: number | number[]
  start_date?: string
  end_date?: string
  warehousing_time_start?: string
  warehousing_time_end?: string
  amount_filter?: string
  received_amount_filter?: string
  balance_amount_filter?: string
  handling_fee_filter?: string
}

// 对账单
export interface SettlementStatement {
  statement_id: string
  statement_number: string
  type: 1 | 2  // 1=应收, 2=应付
  entity_id: string
  entity_name: string
  settlement_date: string  // 结算日期 YYYY-MM-DD
  payment_method: string
  sales_amount: number
  is_invoiced: 0 | 1  // 0=未开票, 1=已开票
  invoice_date: string
  invoice_number: string
  document_date: string
  total_amount: number
  invoiced_amount: number
  uninvoiced_amount: number
  billing_status: 0 | 1 | 2  // 0=未开票, 1=已开票, 2=部分开票
  handling_fee: number  // 手续费
  remarks: string
  create_time: string
  update_time: string
}

export interface SettlementStatementItem {
  item_id: string
  statement_id: string
  source_type: 1 | 2  // 1=应收, 2=应付
  source_id: string
  amount: number
  delivery_date: string
  delivery_number: string
  product_code: string
  product_name: string
  product_model: string
  product_description: string
  quantity: number
  currency: string
  unit: string
  unit_price: number
  amount_with_tax: number
  remarks: string
  create_time: string
}

// 对账单开票记录
export interface SettlementInvoiceRecord {
  invoice_record_id: string
  statement_id: string
  invoice_date: string | null
  invoice_number: string | null
  invoiced_amount: number
  uninvoiced_amount: number
  create_time: string
  update_time: string
}

export interface SettlementDetail extends SettlementStatement {
  items: SettlementStatementItem[]
}

export interface SettlementSummary {
  total_receivable: number
  total_payable: number
  net_amount: number
  invoiced_receivable: number
  invoiced_payable: number
  uninvoiced_receivable: number
  uninvoiced_payable: number
}

export interface SettlementQueryParams {
  page?: number
  pageSize?: number
  type?: 1 | 2
  billing_status?: 0 | 1 | 2
  settlement_date_start?: string
  settlement_date_end?: string
  document_date_start?: string
  document_date_end?: string
  entity_name?: string
}

// 核销单
export interface WriteOffDocument {
  write_off_id: string
  write_off_number: string
  type: 1 | 2  // 1=应收核销, 2=应付核销
  entity_id: string
  entity_name: string
  write_off_date: string
  total_amount: number
  payment_method: string
  bank_reference: string
  remarks: string
  status: 0 | 1  // 1=已核销, 0=已作废
  document_date: string
  create_time: string
  update_time: string
}

export interface WriteOffItem {
  item_id: string
  write_off_id: string
  source_type: 1 | 2
  source_id: string
  source_bill_id: string
  target_amount: number
  write_off_amount: number
  before_received: number
  after_received: number
  remarks: string
  create_time: string
}

export interface WriteOffDetail extends WriteOffDocument {
  items: WriteOffItem[]
}

export interface WriteOffSummary {
  total_receivable_write_off: number
  total_payable_write_off: number
  net_write_off: number
  total_count: number
  active_total: number
  voided_total: number
}

export interface WriteOffQueryParams {
  page?: number
  pageSize?: number
  type?: 1 | 2
  status?: 0 | 1
  entity_name?: string
  write_off_date_start?: string
  write_off_date_end?: string
  document_date_start?: string
  document_date_end?: string
}

export interface PendingRecord {
  record_id: string
  source_bill_id: string
  source_bill_type: number
  amount: number
  handling_fee: number
  receivable_total: number
  received_amount: number
  balance_amount: number
  status: number
  payment_method: string
  delivery_time?: string
  warehousing_time?: string
}

// 入库退货单接口
export interface InboundReturnItem {
  product_code: string
  product_name: string
  specifications: string
  unit: string
  quantity: number
  unit_price: number
  amount_with_tax: number
}

export interface InboundReturnOrder {
  inbound_return_id: string
  order_number: string
  source_order_id: string
  source_order_number: string
  contract_number: string
  supplier_name: string
  supplier_code: string
  return_items: string
  total_amount: number
  return_time: string
  entry_date: string
  currency: string
  return_person: string
  reason: string
  remarks: string
  created_at: string
  updated_at: string
}

export interface InboundReturnQueryParams {
  page?: number
  pageSize?: number
  orderNumber?: string
  contractNumber?: string
  supplierName?: string
  startDate?: string
  endDate?: string
}

// 出库退货单接口
export interface OutboundReturnItem {
  product_code: string
  product_name: string
  specifications: string
  unit: string
  quantity: number
  unit_price: number
  amount_with_tax: number
}

export interface OutboundReturnOrder {
  outbound_return_id: string
  order_number: string
  source_order_id: string
  source_order_number: string
  contract_number: string
  customer_name: string
  customer_code: string
  return_items: string
  total_amount: number
  return_time: string
  entry_date: string
  currency: string
  return_person: string
  reason: string
  remarks: string
  created_at: string
  updated_at: string
}

export interface OutboundReturnQueryParams {
  page?: number
  pageSize?: number
  orderNumber?: string
  contractNumber?: string
  customerName?: string
  startDate?: string
  endDate?: string
}

// 币种
export interface Currency {
  currency_id: string
  currency_code: string
  currency_name: string
  currency_symbol: string
  decimal_places: number
  is_base_currency: number
  is_active: number
  sort_order: number
  created_at: string
  updated_at: string
}

export interface CurrencyQueryParams {
  page?: number
  pageSize?: number
  currency_code?: string
  currency_name?: string
  is_active?: number
}

// 汇率
export interface ExchangeRate {
  exchange_rate_id: string
  source_currency: string
  target_currency: string
  rate: number
  effective_week: string
  remarks?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface ExchangeRateQueryParams {
  page?: number
  pageSize?: number
  source_currency?: string
  target_currency?: string
  effective_week?: string
}

// 海关汇率
export interface CustomsExchangeRate {
  customs_exchange_rate_id: string
  source_currency: string
  target_currency: string
  rate: number
  effective_month: string
  remarks?: string
  created_by?: string
  created_at: string
  updated_at: string
}

export interface CustomsExchangeRateQueryParams {
  page?: number
  pageSize?: number
  source_currency?: string
  target_currency?: string
  effective_month?: string
}
