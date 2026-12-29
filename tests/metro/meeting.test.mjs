import assert from 'node:assert/strict'
import test from 'node:test'
import stations from '../../source/metro/stations.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import fares from '../../source/metro/fares.json' with { type: 'json' }
import times from '../../source/metro/times.json' with { type: 'json' }
import { createMeetingFinder } from '../../source/metro/meeting.js'
import { createPlanner } from '../../source/metro/journey.js'
import { createRoutes } from '../../source/metro/routes.js'

const plan = createPlanner(lines, times)
const routes = createRoutes(stations, fares)
const find = createMeetingFinder(stations, routes, plan)
const origins = ['520', '290', '049']
const get = (results, id) => results.find(choice => choice.station.id === id)

test('紫竹高新区、五角场和张江高科的均衡推荐包含逐人车程、换乘和现价', () => {
  const [first] = find(origins)
  assert.equal(first.station.name, '上海体育馆')
  assert.deepEqual(first.trips.map(trip => trip.from), origins)
  assert.deepEqual(first.trips.map(trip => trip.journey.total), [44, 45.5, 45.5])
  assert.deepEqual([first.min, first.average, first.max, first.spread], [44, 45, 45.5, 1.5])
  assert.equal(first.totalFare, 21)
  assert.equal(first.estimated, false)
  assert.equal(first.transfers, 3)
  for (const trip of first.trips) {
    assert.equal(trip.to, first.station.id)
    assert.equal(trip.journey.legs[0].from, trip.from)
    assert.equal(trip.journey.legs.at(-1).to, trip.to)
    assert.equal(trip.journey.total, trip.journey.ride + trip.journey.walk + trip.journey.wait)
    assert.equal(trip.transfers, trip.journey.legs.length - 1)
  }
})

test('三种排序分别检验全网得分、名次和返回数量', () => {
  const scores = {
    balanced: r => r.average + (r.max - r.min),
    average: r => r.average,
    max: r => r.max,
  }
  for (const [mode, score] of Object.entries(scores)) {
    const results = find(origins, { mode })
    assert.equal(results.length, 415)
    assert.equal(new Set(results.map(r => r.station.id)).size, 415)
    assert.equal(results[0].station.name, mode === 'average' ? '南京东路' : '上海体育馆')
    for (let i = 1; i < results.length; i++) {
      assert.ok(score(results[i - 1]) <= score(results[i]))
    }
    const top = find(origins.toReversed(), { mode, limit: 5 })
    assert.deepEqual(top.map(r => r.station.id), results.slice(0, 5).map(r => r.station.id))
    assert.deepEqual(top[0].trips.map(t => t.from), origins.toReversed())
  }
})

test('多人可以选择同一出发站，原地等候的人无需乘车或购票', () => {
  const [same] = find(['049', '049'])
  assert.equal(same.station.id, '049')
  assert.equal(same.totalFare, 0)
  assert.equal(same.transfers, 0)
  assert.equal(same.max, 0)
  assert.equal(same.trips[0].route.via, 'same')
  assert.deepEqual(same.trips[0].journey.legs, [])
  const meeting = get(find(['049', '049', '290']), '290')
  assert.equal(meeting.totalFare, 2 * meeting.trips[0].route.current)
  assert.equal(meeting.average, 2 * meeting.trips[0].journey.total / 3)
  assert.equal(meeting.min, 0)
})

test('开启机场线的每条路线均采用允许范围内的最快方案，关闭时保留普通地铁路线', () => {
  const regular = find(origins)
  const all = find(origins, { allowAirport: true })
  assert.equal(all.length, 418)
  assert.equal(get(regular, '601'), undefined)
  assert.equal(get(regular, '032').trips[0].route.via, 'metro')
  assert.equal(get(all, '032').trips[0].route.via, '513')
  assert.equal(get(all, '032').trips[0].journey.total, 56.5)
  assert.equal(get(all, '032').trips[0].route.current, 10)
  for (const result of all) {
    for (const trip of result.trips) {
      if (trip.from === trip.to) continue
      const times = routes(trip.from, trip.to).map(route => plan(trip.from, trip.to, route).total)
      assert.equal(trip.journey.total, Math.min(...times))
    }
  }
  assert.ok(find(origins).every(result => result.trips.every(trip =>
    trip.journey.legs.every(leg => leg.line !== '机场'))))
})

test('市域机场线独有车站需要允许机场线，支持八位参与者共同查询', () => {
  const group = [...origins, '032', '059', '601', '602', '603']
  assert.deepEqual(find(group), [])
  const results = find(group, { allowAirport: true })
  assert.equal(results.length, 418)
  for (const result of results) {
    assert.equal(result.trips.length, 8)
    assert.equal(result.totalFare, result.trips.reduce((sum, t) => sum + t.route.current, 0))
    assert.equal(result.transfers, result.trips.reduce((sum, t) => sum + t.transfers, 0))
  }
  const [same] = find(['601', '601'], { allowAirport: true })
  assert.equal(same.station.id, '601')
  assert.equal(same.max, 0)
})

test('候选车站区分途中出站换乘、到站后需要另约出口和同名独立车站', () => {
  const results = find(['520', '031', '601'], { allowAirport: true })
  for (const id of ['032', '059', '040', '016', '193', '069']) {
    assert.equal(get(results, id).separateExits, true)
  }
  assert.equal(get(results, '032').outside, false)
  const longhua = get(find(origins), '348')
  assert.equal(longhua.separateExits, false)
  assert.equal(longhua.outside, true)
  assert.ok(longhua.trips[2].journey.legs.some(leg => leg.outside && leg.from === '040'))
  const separate = find(['030', '535'])
  assert.equal(get(separate, '030').station.name, get(separate, '535').station.name)
  assert.equal(get(separate, '030').estimated, true)
  assert.equal(get(separate, '030').trips[1].route.current, 4)
})

test('参与人数、车站编号、排序方式及数量超出范围时明确报错', () => {
  for (const input of [[], ['049'], Array(9).fill('049'), ['520', '不存在']]) {
    assert.throws(() => find(input), RangeError)
  }
  assert.throws(() => find(origins, { mode: 'distance' }), RangeError)
  assert.throws(() => find(origins, { limit: 0 }), RangeError)
})
