const plans = [
  { label: '按次付费', rides: 0, price: 0 },
  { label: '35 次票', rides: 35, price: 190 },
  { label: '45 次票', rides: 45, price: 210 },
  { label: '60 次票', rides: 60, price: 270 },
  { label: '90 次票', rides: 90, price: 390 },
]

// 单程票价以元计，九折后的费用以角计算。
function cardCostInJiao(fare, trips, fullPriceTrips) {
  const discountedTrips = Math.max(0, trips - fullPriceTrips)
  return fare * (10 * trips - discountedTrips)
}

export function calculateCommute(oldFare, currentFare, days) {
  if (!Number.isInteger(days) || days < 1 || days > 31) {
    throw new RangeError('每月通勤天数须为 1 到 31 之间的整数')
  }
  if (!Number.isInteger(currentFare) || currentFare < 3 ||
      (oldFare !== null && (!Number.isInteger(oldFare) || oldFare < 3))) {
    throw new RangeError('普通地铁的单程票价须为至少 3 元的整数')
  }

  const trips = 2 * days
  // 旧优惠从满 70 元的当次开始，新优惠按满 90 元后的下一次计算。
  const oldJiao = oldFare === null
    ? null
    : cardCostInJiao(oldFare, trips, Math.ceil(70 / oldFare) - 1)
  const fullPriceTrips = Math.ceil(90 / currentFare)

  const options = plans.map(plan => {
    const extraTrips = Math.max(0, trips - plan.rides)
    const extraJiao = cardCostInJiao(currentFare, extraTrips, fullPriceTrips)
    return {
      ...plan,
      extraTrips,
      extraCost: extraJiao / 10,
      unused: Math.max(0, plan.rides - trips),
      total: (plan.price * 10 + extraJiao) / 10,
    }
  })
  const best = options.reduce((lowest, plan) => plan.total < lowest.total ? plan : lowest)
  const currentCost = options[0].total
  return {
    trips,
    oldCost: oldJiao === null ? null : oldJiao / 10,
    currentCost,
    change: oldJiao === null ? null : (currentCost * 10 - oldJiao) / 10,
    options,
    best,
    savings: (currentCost * 10 - best.total * 10) / 10,
    bestChange: oldJiao === null ? null : (best.total * 10 - oldJiao) / 10,
  }
}
