// 根据订单明细数量推导行状态：1=未执行，2=全部执行，3=部分执行
export function deriveItemStatus(quantity, fulfilledQuantity) {
  const qty = Number(quantity) || 0
  const fulfilled = Number(fulfilledQuantity) || 0
  if (fulfilled <= 1e-6) return 1
  if (Math.abs(fulfilled - qty) <= 1e-6) return 2
  return 3
}
