import { prepareCatalogImage } from '@/utils/catalog-image'
import { ElMessage } from 'element-plus'
import http from '@/utils/request'
import { getToken } from '@/utils/auth'
async function request(options) {
  try { return await http({ ...options, expectedSessionToken: getToken() || '' }) }
  catch (cause) { const error = cause instanceof Error ? cause : new Error(String(cause)); error.qicaiHandled = true; throw error }
}

const base = '/qicai/admin'
export const getStoreSettings = () => request({ url: `${base}/store-settings`, method: 'get' })
export const saveStoreSettings = (data) => request({ url: `${base}/store-settings`, method: 'put', data })
export const listBrands = () => request({ url: `${base}/brands`, method: 'get' })
export const listForwardWarehouses = () => request({ url: `${base}/forward-warehouses`, method: 'get' })
export const createForwardWarehouse = (data) => request({ url: `${base}/forward-warehouses`, method: 'post', data })
export const updateForwardWarehouse = (id, data) => request({ url: `${base}/forward-warehouses/${id}`, method: 'put', data })
export const createBrand = (data) => request({ url: `${base}/brands`, method: 'post', data })
export const updateBrand = (id, data) => request({ url: `${base}/brands/${id}`, method: 'put', data })
export const uploadProductImage = async (file) => { let prepared; try { prepared = await prepareCatalogImage(file) } catch (error) { ElMessage.error(error.message); error.qicaiHandled = true; throw error } const data = new FormData(); data.append('file', prepared); return request({ url: `${base}/product-images`, method: 'post', data, headers: { 'Content-Type': undefined, repeatSubmit: false }, timeout: 30000 }) }
export const listReconciliation = (params) => request({ url: `${base}/reconciliation`, method: 'get', params })
export const importReconciliation = (file, billDate) => { const data = new FormData(); data.append('file', file); data.append('billDate', billDate); return request({ url: `${base}/reconciliation/import`, method: 'post', data, headers: { 'Content-Type': undefined, repeatSubmit: false }, timeout: 60000 }) }
export const rerunReconciliation = (id) => request({ url: `${base}/reconciliation/bills/${id}/rerun`, method: 'post', timeout: 60000 })
export const getReconciliation = (id) => request({ url: `${base}/reconciliation/${id}`, method: 'get' })
export const listReconciliationItems = (id, params) => request({ url: `${base}/reconciliation/${id}/items`, method: 'get', params })
export const exportReconciliation = (id) => request({ url: `${base}/reconciliation/${id}/export`, method: 'get', responseType: 'blob' })
export const noticeSummary = () => request({ url: `${base}/notices/summary`, method: 'get', qicaiSilent: true })
export const listNotices = (params) => request({ url: `${base}/notices`, method: 'get', params })
export const readNotice = (id) => request({ url: `${base}/notices/${id}/read`, method: 'post' })
export const readAllNotices = (throughId) => request({ url: `${base}/notices/read-all`, method: 'post', data: { throughId } })

export const getDashboard = () => request({ url: `${base}/dashboard`, method: 'get' })
export const listCustomers = (params) => request({ url: `${base}/customers`, method: 'get', params })
export const reviewCustomer = (id, status, version) => request({ url: `${base}/customers/${id}/review`, method: 'put', data: { status, version } })
export const listProducts = (params) => request({ url: `${base}/products`, method: 'get', params })
export const createProduct = (data) => request({ url: `${base}/products`, method: 'post', data })
export const updateProduct = (id, data) => request({ url: `${base}/products/${id}`, method: 'put', data })
export const deleteProduct = (id) => request({ url: `${base}/products/${id}`, method: 'delete' })
export const listOrders = (params) => request({ url: `${base}/orders`, method: 'get', params })
export const getOrder = (id) => request({ url: `${base}/orders/${id}`, method: 'get' })
export const cancelOrder = (id) => request({ url: `${base}/orders/${id}/cancel`, method: 'post' })
export const getRefund = (id) => request({ url: `${base}/orders/${id}/refund`, method: 'get' })
export const requestRefund = (id, data) => request({ url: `${base}/orders/${id}/refund`, method: 'post', data })
export const reviewRefund = (id, data) => request({ url: `${base}/orders/${id}/refund/review`, method: 'post', data })
export const refreshRefund = (id) => request({ url: `${base}/orders/${id}/refund/refresh`, method: 'post' })
export const listCouriers = () => request({ url: `${base}/couriers`, method: 'get' })
export const createCourier = (data) => request({ url: `${base}/couriers`, method: 'post', data })
export const updateCourier = (id, data) => request({ url: `${base}/couriers/${id}`, method: 'put', data })
export const deleteCourier = (id) => request({ url: `${base}/couriers/${id}`, method: 'delete' })
export const listDeliveries = (params) => request({ url: `${base}/deliveries`, method: 'get', params })
export const assignDelivery = (data) => request({ url: `${base}/deliveries/assign`, method: 'post', data })
export const getProofImage = (file) => {
  if (!/^\/profile\/(?:upload|qicai-proof)\//.test(file)) return Promise.reject(new Error('凭证文件路径无效'))
  return request({ url: file, method: 'get', responseType: 'blob' })
}
export const listCoupons = (params) => request({ url: `${base}/coupons`, method: 'get', params })
export const createCoupon = (data) => request({ url: `${base}/coupons`, method: 'post', data })
export const updateCoupon = (id, data) => request({ url: `${base}/coupons/${id}`, method: 'put', data })
export const deleteCoupon = (id, version) => request({ url: `${base}/coupons/${id}`, method: 'delete', params: { version } })
export const grantCoupon = (couponId, customerId) => request({ url: `${base}/coupons/${couponId}/grant/${customerId}`, method: 'post' })

export const listSales = () => request({ url: `${base}/sales`, method: 'get' })
export const createSales = (data) => request({ url: `${base}/sales`, method: 'post', data })
export const updateSales = (id, data) => request({ url: `${base}/sales/${id}`, method: 'put', data })
export const assignCustomerSales = (id, data) => request({ url: `${base}/customers/${id}/sales`, method: 'put', data })
export const listOrderWarehouses = () => request({ url: `${base}/order-warehouses`, method: 'get' })
export const mySalesCustomers = (params) => request({ url: '/qicai/sales/customers', method: 'get', params })
export const approveSalesCustomer = (id, version) => request({ url: `/qicai/sales/customers/${id}/approve`, method: 'put', data: { version } })
