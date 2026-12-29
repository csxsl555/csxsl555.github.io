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

test('通勤天数和普通地铁单程票价须在允许的范围内', () => {
  for (const days of [0, 1.5, 32]) {
    assert.throws(() => calculateCommute(5, 7, days), RangeError)
  }
  assert.throws(() => calculateCommute(5, null, 22), RangeError)
  assert.throws(() => calculateCommute(0, 3, 22), RangeError)
})
