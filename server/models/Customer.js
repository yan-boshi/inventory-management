import BaseModel from './BaseModel.js'
import { generateUUID } from '../utils/uuid.js'

class Customer extends BaseModel {
  constructor() {
    super('customers', 'customer_id')
  }

  async create(data) {
    const customerData = {
      customer_id: generateUUID(),
      customer_name: data.customer_name,
      customer_code: data.customer_code,
      customer_tax_number: data.customer_tax_number || null,
      register_address: data.register_address || null,
      customer_phone: data.customer_phone || null,
      customer_email: data.customer_email || null,
      bank_name: data.bank_name || null,
      bank_account: data.bank_account || null,
      bank_code: data.bank_code || null,
      contact: data.contact || null,
      contact_phone: data.contact_phone || null,
      receiver: data.receiver || null,
      receiver_phone: data.receiver_phone || null,
      receiver_address: data.receiver_address || null,
      zip_code: data.zip_code || null,
      express_account: data.express_account || null,
      currency: data.currency || null,
      country: data.country || null,
      region: data.region || null,
      remarks: data.remarks || null,
      created_by: data.created_by || null
    }
    return super.create(customerData)
  }
}

export default new Customer()
