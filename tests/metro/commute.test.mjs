import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateCommute } from '../../source/metro/commute.js'

test('虹桥火车站至南京东路，往返 22 天购买 45 次票最省钱', () => {
  const result = calculateCommute(5, 7, 22)
  assert.equal(result.trips, 44)
  assert.equal(result.oldCost, 204.5)
  assert.equal(result.currentCost, 286.3)
  assert.equal(result.change, 81.8)
  assert.deepEqual(result.options.map(plan => plan.total), [286.3, 253, 210, 270, 390])
  assert.equal(result.options[1].extraTrips, 9)
  assert.equal(result.options[1].extraCost, 63)
  assert.equal(result.best.rides, 45)
  assert.equal(result.best.unused, 1)
  assert.equal(result.savings, 76.3)
  assert.equal(result.bestChange, 5.5)
})

test('人民广场至陆家嘴，单程票价相同时分别应用两期满额优惠', () => {
  const result = calculateCommute(3, 3, 22)
  assert.equal(result.oldCost, 125.7)
  assert.equal(result.currentCost, 127.8)
  assert.equal(result.best.rides, 0)
  assert.equal(result.bestChange, 2.1)
  assert.equal(result.savings, 0)
})

test('交通卡旧价从累计满 70 元的当次开始打折', () => {
  assert.equal(calculateCommute(5, 7, 6).oldCost, 60)
  assert.equal(calculateCommute(5, 7, 7).oldCost, 69.5)
  assert.equal(calculateCommute(5, 7, 8).oldCost, 78.5)
})

test('现行交通卡累计正好达到或超过 90 元的下一程起享九折', () => {
  assert.equal(calculateCommute(3, 3, 15).currentCost, 90)
  assert.equal(calculateCommute(3, 3, 16).currentCost, 95.4)
  assert.equal(calculateCommute(5, 7, 7).currentCost, 97.3)
})

test('计次票用完后单独累计交通卡消费，覆盖 31 天的往返', () => {
  const result = calculateCommute(15, 15, 31)
  assert.equal(result.trips, 62)
  assert.deepEqual(result.options.map(plan => plan.total), [846, 563.5, 448.5, 300, 390])
  assert.equal(result.best.rides, 60)
  assert.equal(result.best.extraTrips, 2)
  assert.equal(result.bestChange, -543)
  assert.equal(result.options[4].unused, 28)
})

test('调价后开通的车站只比较现行方案', () => {
  const result = calculateCommute(null, 7, 18)
  assert.equal(result.oldCost, null)
  assert.equal(result.change, null)
  assert.equal(result.bestChange, null)
  assert.equal(result.best.rides, 35)
  assert.equal(result.best.total, 197)
})

test('虹桥至浦东机场单独乘坐市域机场线，20 次票用完可续购', () => {
  const result = calculateCommute(26, 26, 22, 26)
  assert.equal(result.oldCost, 1034.8)
  assert.equal(result.currentCost, 1040)
  assert.equal(result.change, 5.2)
  assert.deepEqual(result.options.map(plan => plan.total), [1040, 936, 832, 1092])
  assert.ok(result.options.every(plan => plan.metroRides === 0))
  assert.equal(result.best.airportPasses, 2)
  assert.equal(result.best.price, 728)
  assert.equal(result.best.extraTrips, 4)
  assert.equal(result.best.extraCost, 104)
  assert.equal(result.best.supplement, 0)
  assert.equal(result.savings, 208)
})

test('虹桥 2 号航站楼至中春路，市域 4 元区间按每次最低 3 元购票', () => {
  const result = calculateCommute(4, 4, 10, 4)
  assert.equal(result.best.price, 60)
  assert.equal(result.best.unused, 0)
  assert.equal(result.best.total, 60)
  assert.equal(calculateCommute(4, 4, 1, 4).best.total, 8)
})

test('徐家汇经中春路至虹桥 2 号航站楼，市域段按 2 元另付', () => {
  const result = calculateCommute(6, 7, 22, 2)
  assert.equal(result.currentCost, 286.3)
  assert.ok(result.options.every(plan => plan.airportPasses === 0))
  const metro = result.options.find(plan => plan.metroRides === 35)
  assert.equal(metro.supplement, 70)
  assert.equal(metro.extraTrips, 9)
  assert.equal(metro.extraCost, 63)
  assert.equal(metro.total, 323)
  assert.equal(result.best.rides, 0)
})

test('紫竹高新区经景洪路至虹桥 2 号航站楼，只有合乘总价时按交通卡计算月费', () => {
  const result = calculateCommute(null, 10, 22, null)
  assert.equal(result.trips, 44)
  assert.equal(result.currentCost, 405)
  assert.equal(result.oldCost, null)
  assert.equal(result.change, null)
  assert.equal(result.bestChange, null)
  assert.equal(result.options.length, 1)
  assert.equal(result.best, result.options[0])
  assert.equal(result.best.label, '按次付费')
  assert.equal(result.best.extraTrips, 44)
  assert.equal(result.best.extraCost, 405)
  assert.equal(result.best.supplement, 0)
  assert.equal(result.best.total, 405)
  assert.equal(result.savings, 0)
})

test('上海松江站经中春路至浦东机场，两种计次票分别扣次，补扣票款不计满额优惠', () => {
  const result = calculateCommute(29, 32, 22, 24)
  assert.deepEqual(result.options.map(plan => plan.total), [1276.8, 1266, 1116.8, 978])
  assert.equal(result.best.metroRides, 45)
  assert.equal(result.best.airportPasses, 2)
  assert.equal(result.best.price, 210 + 2 * 336)
  assert.equal(result.best.supplement, 4 * 24)
  assert.equal(result.best.extraTrips, 0)
  assert.equal(result.best.unused, 1)
  assert.equal(result.options[2].supplement, 40 * 8)
  assert.equal(result.options[2].extraCost, 3 * 32 + 28.8)
  assert.equal(result.savings, 298.8)
})

test('市域与地铁组合票用完后，两次行程使用交通卡单独累计', () => {
  const { best } = calculateCommute(29, 32, 31, 24)
  assert.equal(best.metroRides, 60)
  assert.equal(best.airportPasses, 3)
  assert.equal(best.extraTrips, 2)
  assert.equal(best.total, 270 + 3 * 336 + 2 * 32)
})

test('通勤天数和普通地铁单程票价须在允许的范围内', () => {
  for (const days of [0, 1.5, 32]) {
    assert.throws(() => calculateCommute(5, 7, days), RangeError)
  }
  assert.throws(() => calculateCommute(5, null, 22), RangeError)
  assert.throws(() => calculateCommute(0, 3, 22), RangeError)
  assert.throws(() => calculateCommute(4, 4, 22, 5), RangeError)
  assert.throws(() => calculateCommute(3, 3, 22, 3), RangeError)
  assert.throws(() => calculateCommute(6, 7, 22, 6), RangeError)
})
