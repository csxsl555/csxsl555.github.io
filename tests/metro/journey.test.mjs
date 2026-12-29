import assert from 'node:assert/strict'
import test from 'node:test'
import stations from '../../source/metro/stations.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import fares from '../../source/metro/fares.json' with { type: 'json' }
import times from '../../source/metro/times.json' with { type: 'json' }
import { createPlanner } from '../../source/metro/journey.js'
import { createRoutes, selectRoute } from '../../source/metro/routes.js'

const plan = createPlanner(lines, times)
const routes = createRoutes(stations, fares)
const travel = (from, to, via) => plan(from, to, selectRoute(routes(from, to), via))

test('紫竹高新区至虹桥机场计入两次候车和一次景洪路换乘', () => {
  const trip = travel('520', '032', '513')
  assert.deepEqual(trip.legs.map(leg => [leg.line, leg.to, leg.count, leg.wait, leg.walk, leg.ride]), [
    ['15', '513', 7, 4, 0, 17],
    ['机场', '032', 2, 7.5, 14, 14],
  ])
  assert.equal(trip.total, 56.5)
  const metro = travel('520', '032', 'metro')
  assert.deepEqual(metro.legs.map(leg => leg.line), ['15', '2'])
  assert.equal(metro.walk, 9)
  assert.equal(metro.total, 69.5)
})

test('机场线直达区分方向，直达只计算首次候车', () => {
  const out = travel('032', '059', 'airport')
  const back = travel('059', '032', 'airport')
  assert.deepEqual([out.ride, back.ride, out.wait, out.walk], [39, 40, 7.5, 0])
  assert.equal(out.legs.length, 1)
})

test('支线之间需重新候车，环线可以跨越线路表首尾', () => {
  for (const line of lines.filter(line => line.paths.length > 1)) {
    const [a, b] = line.paths
    const from = a.find(id => !b.includes(id))
    const to = b.find(id => !a.includes(id))
    const { legs, wait } = travel(from, to, 'metro')
    assert.ok(legs.length >= 2)
    assert.ok(wait > legs[0].wait)
  }
  const ring = lines.find(line => line.id === '4').paths[0]
  assert.equal(travel(ring.at(-2), ring[1], 'metro').legs[0].count, 2)
})

test('核对全网每个乘车方向的分段、换乘和费用选项', () => {
  let checked = 0
  for (const { id: from } of stations) {
    for (const { id: to } of stations) {
      if (from === to) continue
      const choices = routes(from, to)
      assert.ok(choices.length)
      for (const route of choices) {
        const { legs, ride, wait, walk, total } = plan(from, to, route)
        assert.ok(total > 0 && total === ride + wait + walk)
        assert.equal(legs[0].from, from)
        assert.equal(legs[0].walk, 0)
        assert.equal(legs.at(-1).to, to)
        assert.equal(legs.filter(leg => leg.line === '机场').length, route.via === 'metro' ? 0 : 1)
        for (const [i, leg] of legs.entries()) {
          assert.ok(leg.ride > 0 && leg.count > 0)
          assert.equal(leg.wait, times.headways[leg.line] / 2)
          if (i > 0) {
            assert.ok(leg.walk > 0)
            assert.equal(legs[i - 1].to, leg.from)
          }
          if (leg.line === '机场') {
            assert.equal(leg.from, route.from)
            assert.equal(leg.to, route.to)
          }
        }
      }
      checked++
    }
  }
  assert.equal(checked, 174306)
})
