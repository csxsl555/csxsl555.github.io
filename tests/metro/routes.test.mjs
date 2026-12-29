import assert from 'node:assert/strict'
import test from 'node:test'
import stations from '../../source/metro/stations.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import fares from '../../source/metro/fares.json' with { type: 'json' }
import { createRoutes, selectRoute, tripLink } from '../../source/metro/routes.js'
import { calculateCommute } from '../../source/metro/commute.js'

const routes = createRoutes(stations, fares)
const airport = lines.find(line => line.id === '机场').paths[0]
const metro = new Set(stations.filter(stop => stop.lines.some(id => id !== '机场')).map(stop => stop.id))

test('行程链接保留天数和所选的机场线路线，切换普通地铁后更新链接', () => {
  const page = 'https://csxsl555.github.io/metro/'
  const trip = { from: '032', to: '059' }
  const pair = routes(trip.from, trip.to)
  const url = tripLink(page, trip, 22, selectRoute(pair, 'airport').via)
  assert.equal(url, page + '?from=032&to=059&days=22&via=airport')
  assert.equal(tripLink(url, trip, 8, selectRoute(pair, 'metro').via), page + '?from=032&to=059&days=8')
  const transfer = tripLink(url, { from: '242', to: '601' }, 18, '241')
  const params = new URL(transfer).searchParams
  assert.equal(selectRoute(routes(params.get('from'), params.get('to')), params.get('via')).current, 12)
})

test('虹桥至浦东按选择的路线显示不同基准票价和通勤费', () => {
  const options = routes('032', '059')
  const normal = selectRoute(options)
  const direct = selectRoute(options, 'airport')
  assert.deepEqual([normal.old, normal.current, normal.change], [8, 11, 3])
  assert.deepEqual([direct.old, direct.current, direct.change], [26, 26, 0])
  assert.equal(direct.estimated, false)
  assert.equal(calculateCommute(direct.old, direct.current, 22, direct.amount).best.total, 832)
})

test('机场线全部站间直达行程可双向查询，起乘价单独适用', () => {
  for (const from of airport) {
    for (const to of airport) {
      if (from === to) continue
      const options = routes(from, to)
      const direct = selectRoute(options, 'airport')
      assert.equal(direct.via, 'airport')
      assert.equal(direct.change, 0)
      assert.equal(direct.current, direct.amount)
      assert.ok(direct.amount >= 4)
      const reverse = selectRoute(routes(to, from), 'airport')
      assert.deepEqual([reverse.from, reverse.to, reverse.current], [to, from, direct.current])
      assert.equal(options[0].via === 'metro', metro.has(from) && metro.has(to))
    }
  }
  assert.equal(selectRoute(routes('032', '241'), 'airport').amount, 4)
})

test('徐家汇经中春路至虹桥机场，换乘时市域段按 2 元计', () => {
  const via = selectRoute(routes('008', '032'), '241')
  assert.deepEqual([via.via, via.amount, via.old, via.current, via.change], ['241', 2, 6, 7, 1])
  const reverse = selectRoute(routes('032', '008'), via.via)
  assert.deepEqual([reverse.via, reverse.amount, reverse.old, reverse.current], ['241', 2, 6, 7])
})

test('紫竹高新区至虹桥机场沿用景洪路站内换乘的站间报价', () => {
  const choices = routes('520', '032')
  assert.deepEqual(choices.map(r => r.via), ['metro', '513'])
  for (const preference of ['airport', '513', '241']) {
    const route = selectRoute(choices, preference)
    assert.deepEqual([route.via, route.current, route.amount, route.minutes], ['513', 10, null, 60])
    assert.ok(route.oldEstimated && !route.currentEstimated)
  }
  assert.equal(selectRoute(routes('032', '520'), '513').minutes, 59)
})

test('延安西路与三林南交换起终点时，按乘车方向更新换乘站', () => {
  const out = selectRoute(routes('066', '601'), 'airport')
  const back = selectRoute(routes('601', '066'), out.via)
  assert.deepEqual([out.via, out.current, out.minutes], ['241', 8, 60])
  assert.deepEqual([back.via, back.current, back.minutes], ['513', 8, 61])
})

test('每条机场线行程的换乘站和费用均可还原，所有路线均可计算月费', () => {
  for (const from of airport) {
    for (const { id: to } of stations) {
      if (from === to) continue
      const choices = routes(from, to)
      assert.ok(choices.length)
      assert.equal(new Set(choices.map(fare => fare.via)).size, choices.length)
      assert.equal(choices[0].via === 'metro', metro.has(from) && metro.has(to))
      for (const fare of choices) {
        const reverse = selectRoute(routes(to, from), fare.via)
        assert.equal(reverse.current, fare.current)
        if (fare.via !== 'metro' && fare.via !== 'airport') assert.ok(['241', '513'].includes(fare.via))
        const result = calculateCommute(fare.old, fare.current, 22, fare.amount)
        assert.ok(result.best.total > 0 && result.best.total <= result.currentCost)
      }
    }
  }
})
