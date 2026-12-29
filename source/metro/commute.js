const metroPasses = [
  { rides: 35, price: 190 },
  { rides: 45, price: 210 },
  { rides: 60, price: 270 },
  { rides: 90, price: 390 },
]
const noPass = { rides: 0, price: 0 }

// 单程票价以元计，九折后的费用以角计算。
function cardCostInJiao(fare, trips, fullPriceTrips) {
  const discountedTrips = Math.max(0, trips - fullPriceTrips)
  return fare * (10 * trips - discountedTrips)
}

function cheapest(options) {
  return options.reduce((best, next) =>
    next.total < best.total || (next.total === best.total && next.price < best.price) ? next : best)
}

function passLabel(metroRides, airportPasses, airportFare) {
  const metro = (airportFare ? '地铁 ' : '') + metroRides + ' 次票'
  if (!airportPasses) return metro
  const airport = '市域 20 次票' + (airportPasses > 1 ? ' × ' + airportPasses : '')
  return metroRides ? metro + '＋' + airport : airport
}

function comparePlans(trips, fare, airportFare) {
  const fullPriceTrips = Math.ceil(90 / fare)
  const cardCost = cardCostInJiao(fare, trips, fullPriceTrips) / 10
  const card = {
    ...noPass,
    label: '按次付费',
    metroRides: 0,
    airportPasses: 0,
    extraTrips: trips,
    extraCost: cardCost,
    supplement: 0,
    detail: '',
    unused: 0,
    total: cardCost,
  }
  // 合乘只有全程票价时，无法确定各类计次票的抵扣金额。
  if (airportFare === null) return [card]

  const metroFare = fare - airportFare
  if (!Number.isInteger(airportFare) || airportFare < 0 ||
      (metroFare === 0 ? airportFare < 4 : metroFare < 3)) {
    throw new RangeError('市域机场线的区间票价与单程票价不符')
  }
  // 市域票每次最低 3 元，合乘时市域段不足 4 元直接按原价支付。
  const airportPrice = 20 * Math.max(30, 7 * airportFare) / 10
  const airportCounts = Array.from(
    { length: airportFare >= 4 ? Math.ceil(trips / 20) : 0 }, (_, i) => i + 1)

  function quote(metro, airportPasses) {
    const airportRides = 20 * airportPasses
    const price = metro.price + airportPasses * airportPrice
    // 同一行程可以同时使用两种计次票，各扣一次。单独使用时另一段原价补扣。
    const metroUsed = Math.min(trips, metro.rides)
    const airportUsed = Math.min(trips, airportRides)
    const supplementFare = metroUsed > airportUsed ? airportFare : metroFare
    const supplement = Math.abs(metroUsed - airportUsed) * supplementFare
    const extraTrips = trips - Math.max(metroUsed, airportUsed)
    const extraJiao = cardCostInJiao(fare, extraTrips, fullPriceTrips)
    return {
      label: passLabel(metro.rides, airportPasses, airportFare),
      rides: Math.max(metro.rides, airportRides),
      metroRides: metro.rides,
      airportPasses,
      price,
      extraTrips,
      extraCost: extraJiao / 10,
      supplement,
      detail: supplement ? (metroUsed > airportUsed ? '另付市域段 ' : '另付地铁段 ') + supplement + ' 元' : '',
      unused: metro.rides - metroUsed + airportRides - airportUsed,
      total: ((price + supplement) * 10 + extraJiao) / 10,
    }
  }

  const airportOnly = airportCounts.map(count => quote(noPass, count))
  if (!metroFare) return [card, ...airportOnly]
  const metroOnly = metroPasses.map(pass => quote(pass, 0))
  if (!airportCounts.length) return [card, ...metroOnly]
  const combined = metroPasses.flatMap(pass => airportCounts.map(count => quote(pass, count)))
  return [card, cheapest(metroOnly), cheapest(airportOnly), cheapest(combined)]
}

export function calculateCommute(oldFare, currentFare, days, airportFare = 0) {
  if (!Number.isInteger(days) || days < 1 || days > 31) {
    throw new RangeError('每月通勤天数须为 1 到 31 之间的整数')
  }
  if (!Number.isInteger(currentFare) || currentFare < 3 ||
      (oldFare !== null && (!Number.isInteger(oldFare) || oldFare < 3))) {
    throw new RangeError('单程票价须为至少 3 元的整数')
  }
  const trips = 2 * days
  // 旧优惠从满 70 元的当次开始，新优惠按满 90 元后的下一次计算。
  const oldJiao = oldFare === null
    ? null
    : cardCostInJiao(oldFare, trips, Math.ceil(70 / oldFare) - 1)
  const options = comparePlans(trips, currentFare, airportFare)
  const best = cheapest(options)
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
