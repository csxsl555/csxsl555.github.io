import test from 'node:test'
import assert from 'node:assert/strict'
import timetable from '../../source/metro/last-trains.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import stations from '../../source/metro/stations.json' with { type: 'json' }
import times from '../../source/metro/times.json' with { type: 'json' }
import { createLastTrainPlanner, formatTrainTime, stationDepartures } from '../../source/metro/last-trains.js'

const plan = createLastTrainPlanner(timetable, times)
const clock = route => [formatTrainTime(route.depart), formatTrainTime(route.arrive)]

test('车站时刻表只展示可乘坐的方向，保留各区段的末班车', () => {
  for (const { id, lines } of stations) {
    const board = stationDepartures(timetable, id, 'weekday')
    assert.deepEqual(new Set(board.map(train => train.line)), new Set(lines))
    assert.ok(board.every((train, i) => !train.extended && (!i || train.depart >= board[i - 1].depart)))
  }
  const airport = stationDepartures(timetable, '513', 'weekday').filter(t => t.line === '机场')
  assert.deepEqual(airport.map(t => [t.direction, formatTrainTime(t.depart)]), [
    ['往浦东1号2号航站楼', '22:14'], ['往虹桥2号航站楼', '22:41'],
  ])
  const extended = stationDepartures(timetable, '005', 'friday').filter(t => t.extended)
  assert.deepEqual(extended.map(t => t.direction), ['往富锦路', '往莘庄'])
  const board = stationDepartures(timetable, '029', 'weekday')
  assert.deepEqual(board.map(t => t.direction), ['往浦东1号2号航站楼', '往广兰路'])
})

test('20 条线路的 1,022 个乘车方向均在普通运营日有末班时刻', () => {
  assert.equal(timetable.date, '2026-11-30')
  const byId = new Map(stations.map(stop => [stop.id, stop]))
  let total = 0
  for (const { id } of lines) {
    const edges = new Set()
    for (const service of timetable.services.filter(s => s.line === id)) {
      assert.equal(service.stops.length, service.times.length)
      assert.ok(service.stops.length >= 2)
      for (const [i, stop] of service.stops.entries()) {
        assert.ok(byId.get(stop).lines.includes(id))
        if (i === 0) continue
        const pair = service.stops[i - 1] + '-' + stop
        assert.ok(times.directionalMinutes[id][pair] > 0)
        assert.ok(service.times[i] > service.times[i - 1])
        if (service.day === 'weekday') edges.add(pair)
      }
    }
    assert.deepEqual(edges, new Set(Object.keys(times.directionalMinutes[id])))
    total += edges.size
  }
  assert.equal(total, 1022)
})

test('延时运营仅覆盖公布的六条线路及指定区段，跨零点后按次日显示', () => {
  assert.deepEqual(clock(plan('001', '028')), ['22:32', '23:37'])
  assert.deepEqual(clock(plan('059', '029')), ['22:30', '次日 00:05'])
  for (const day of ['friday', 'saturday']) {
    const extended = timetable.services.filter(s => s.day === day)
    assert.deepEqual(new Set(extended.map(s => s.line)), new Set(['1', '7', '8', '9', '10', '13']))
    assert.deepEqual(clock(plan('001', '028', { day })), ['次日 00:00', '次日 01:05'])
    assert.deepEqual(clock(plan('031', '294', { day })), ['次日 00:00', '次日 00:57'])
    assert.deepEqual(clock(plan('011', '302', { day })), ['23:13', '23:34'])
    assert.equal(plan('031', '294', { day }).legs[0].extended, true)
    assert.equal(plan('011', '302', { day }).legs[0].extended, false)
  }
})

test('周末短交路只在各自终点以内延时，往返两个方向独立查询', () => {
  for (const day of ['friday', 'saturday']) {
    for (const [a, b, end, regular] of [
      ['201', '174', '169', '22:30'],
      ['238', '257', '266', '22:50'],
      ['031', '294', '300', '22:30'],
      ['430', '452', '460', '22:30'],
    ]) {
      for (const [from, to] of [[a, b], [b, a]]) {
        const route = plan(from, to, { day })
        assert.equal(route.depart, 1440)
        assert.equal(route.legs.length, 1)
        assert.equal(route.legs[0].extended, true)
      }
      const longer = plan(a, end, { day })
      assert.equal(formatTrainTime(longer.depart), regular)
      assert.equal(longer.legs[0].extended, false)
    }
  }
})

test('同一方向按目的地选择区间车或全程车，支线换车留出步行和候车时间', () => {
  assert.deepEqual(clock(plan('029', '051')), ['22:42', '23:44'])
  assert.deepEqual(clock(plan('029', '052')), ['21:57', '23:04'])
  const branch = plan('140', '129')
  assert.deepEqual(branch.legs.map(leg => leg.to), ['121', '129'])
  assert.equal(branch.legs[0].estimated, true)
  assert.equal(branch.legs[0].estimatedDeparture, false)
  assert.equal(branch.legs[1].walk, 1)
  assert.deepEqual(clock(plan('578', '548')), ['22:16', '23:27'])
  assert.deepEqual(clock(plan('366', '360')), ['22:14', '23:44'])
})

test('4 号线全程车可越过宜山路，清客班次在宜山路结束', () => {
  const loop = timetable.services.filter(s => s.line === '4')
  assert.equal(loop.length, 2)
  for (const service of loop) {
    assert.equal(service.stops[service.loop], '064')
    assert.equal(service.stops.at(-1), '064')
    assert.ok(service.loopArrival < service.times[service.loop])
    assert.equal(service.times[service.loop], 22 * 60 + 35)
  }
  const route = plan('113', '064')
  assert.deepEqual(clock(route), ['23:34', '23:38'])
  assert.equal(route.legs[0].direction, '内圈 · 终到宜山路')
})

test('两座机场独立计时，航站楼不作为市域机场线和地铁的站内换乘点', () => {
  const mode = 'airport'
  assert.deepEqual(clock(plan('032', '059', { mode })), ['22:00', '22:39'])
  assert.deepEqual(clock(plan('059', '032', { mode })), ['22:15', '22:55'])
  assert.deepEqual(clock(plan('032', '059', { mode: 'metro' })), ['22:05', '23:31'])
  assert.equal(plan('601', '031', { mode: 'metro' }), null)
  assert.equal(plan('601', '520').legs[1].from, '513')
  assert.equal(plan('241', '032', { mode }).legs[0].ride, 5)
})

test('紫竹高新区至虹桥 2 号航站楼按实际换乘方式倒推可衔接的列车', () => {
  const ordinary = plan('520', '032')
  assert.deepEqual(clock(ordinary), ['22:30', '23:58'])
  assert.equal(ordinary.estimated, false)
  assert.equal(ordinary.legs[1].from, '036')
  assert.equal(ordinary.legs[1].walk, 9)
  assert.equal(ordinary.legs[1].wait, 25)
  const airport = plan('520', '032', { mode: 'airport' })
  assert.deepEqual(clock(airport), ['22:00', '22:55'])
  assert.equal(airport.estimated, true)
  assert.equal(airport.legs[0].estimatedDeparture, true)
  assert.equal(airport.legs[1].estimated, false)
  assert.equal(airport.legs[1].from, '513')
  assert.equal(airport.legs[1].walk, 14)
  assert.equal(airport.legs[1].wait, 10)
  const earlier = plan('520', '032', { mode: 'airport', buffer: 11 })
  assert.ok(earlier.depart < airport.depart)
  assert.ok(earlier.legs[1].wait >= 11)
})

test('跨线行程各段连续、时间递增，换乘预留时间充足', () => {
  for (const [i, line] of lines.entries()) {
    const origin = line.paths[0][0]
    const end = lines[(i + 4) % lines.length].paths[0].at(-1)
    const buffer = i % 8
    const route = plan(origin, end, { day: i % 2 ? 'weekday' : 'friday', buffer })
    assert.equal(route.legs[0].from, origin)
    assert.equal(route.legs.at(-1).to, end)
    assert.equal(route.total, route.ride + route.wait + route.walk)
    for (const [j, leg] of route.legs.entries()) {
      assert.equal(leg.stops.at(0), leg.from)
      assert.equal(leg.stops.at(-1), leg.to)
      assert.equal(leg.stops.length, leg.count + 1)
      assert.ok(leg.ride > 0)
      if (!j) continue
      const previous = route.legs[j - 1]
      assert.equal(previous.to, leg.from)
      assert.equal(leg.depart - previous.arrive, leg.walk + leg.wait)
      assert.ok(leg.wait >= buffer)
      if ([leg.line, previous.line].includes('机场')) assert.ok(['241', '513'].includes(leg.from))
    }
  }
})
