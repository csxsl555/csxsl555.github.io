import assert from 'node:assert/strict'
import test from 'node:test'
import stations from '../../source/metro/stations.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import fares from '../../source/metro/fares.json' with { type: 'json' }
import { positions } from '../../source/metro/layout.js'

const index = (name, line) => stations.findIndex(s => s.name === name && s.lines.includes(line))
const id = (name, line) => stations[index(name, line)].id
const airport = (a, b) => fares.airport[`${a}-${b}`]

test('线路、车站名称、拼音与示意图位置齐全', () => {
  assert.equal(lines.length, 20)
  assert.equal(stations.length, 418)
  const byId = new Map(stations.map(s => [s.id, s]))
  assert.equal(byId.size, stations.length)
  for (const line of lines) {
    const stops = new Set(line.paths.flat())
    for (const id of stops) assert.ok(byId.get(id).lines.includes(line.id))
    for (const stop of stations) assert.equal(stop.lines.includes(line.id), stops.has(stop.id))
  }
  for (const stop of stations) {
    assert.ok(stop.pinyin && stop.initials && stop.lines.length > 0)
    assert.ok(positions[stop.name].every(Number.isFinite))
  }
  assert.equal(stations.find(s => s.name === '人民广场').initials, 'rmgc')
  assert.equal(stations.find(s => s.name === '莘庄').pinyin, 'xinzhuang')
})

test('正反方向的票价及估算标志相同，页面说明与两期记录的覆盖范围一致', () => {
  let recorded = 0
  let estimated = 0
  for (const table of [fares.old, fares.current, fares.oldEstimated, fares.currentEstimated]) {
    assert.equal(table.length, stations.length)
    assert.ok(table.every(row => row.length === stations.length))
  }
  for (let i = 0; i < stations.length; i++) {
    for (let j = i + 1; j < stations.length; j++) {
      const metro = [stations[i], stations[j]].every(s => s.lines.some(line => line !== '机场'))
      for (const key of ['old', 'current']) {
        const price = fares[key][i][j]
        const flags = fares[key + 'Estimated']
        assert.ok(Number.isInteger(price) && price >= 3 && price <= (metro ? 15 : 26))
        assert.equal(price, fares[key][j][i])
        assert.equal(typeof flags[i][j], 'boolean')
        assert.equal(flags[i][j], flags[j][i])
        if (!metro) {
          const primary = airport(stations[i].id, stations[j].id)[0]
          assert.equal(primary[key], price)
          assert.equal(primary[key + 'Estimated'], flags[i][j])
        }
      }
      if (!metro) continue
      if (fares.oldEstimated[i][j] || fares.currentEstimated[i][j]) estimated++
      else recorded++
    }
  }
  assert.equal(recorded, 84367)
  assert.equal(estimated, 1538)
})

test('核对典型行程与同名独立车站', () => {
  const prices = (i, j) => [fares.old[i][j], fares.current[i][j], fares.oldEstimated[i][j], fares.currentEstimated[i][j]]
  assert.deepEqual(prices(index('虹桥火车站', '2'), index('南京东路', '2')), [5, 7, false, false])
  assert.deepEqual(prices(index('人民广场', '1'), index('陆家嘴', '2')), [3, 3, false, false])
  assert.deepEqual(prices(index('国家会展中心', '2'), index('国家会展中心', '17')), [3, 4, true, true])
  const deping = index('德平路', '6')
  const xiepu = index('歇浦路', '14')
  assert.equal(fares.current[deping][xiepu], 3)
  assert.equal(fares.currentEstimated[deping][xiepu], false)
  assert.notEqual(index('浦东南路', '2'), index('浦东南路', '14'))
})

test('市域机场线的 21 段直达票价保持不变，两座机场之间还可乘坐地铁', () => {
  const names = ['虹桥2号航站楼', '中春路', '景洪路', '三林南', '康桥东', '上海国际旅游度假区', '浦东1号2号航站楼']
  const stops = names.map(name => id(name, '机场'))
  assert.deepEqual(lines.find(line => line.id === '机场').paths, [stops])
  const prices = [
    [4, 9, 11, 17, 20, 26], [7, 9, 14, 17, 24], [4, 8, 11, 17], [6, 9, 15], [4, 10], [7]
  ]
  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      const direct = airport(stops[i], stops[j])[0]
      const amount = prices[i][j - i - 1]
      assert.deepEqual([direct.from, direct.to], [stops[i], stops[j]])
      assert.deepEqual([direct.old, direct.current, direct.amount], [amount, amount, amount])
      assert.ok(!direct.oldEstimated && !direct.currentEstimated)
    }
  }
  const a = index(names[0], '2')
  const b = index(names.at(-1), '2')
  assert.deepEqual([fares.old[a][b], fares.current[a][b]], [8, 11])
})

test('站内换乘时按机场线区间金额收费，双路径保留各自的换乘站', () => {
  const hongqiao = id('虹桥2号航站楼', '机场')
  const zhongchun = id('中春路', '机场')
  const jinghong = id('景洪路', '机场')
  const [xujiahui] = airport(id('徐家汇', '9'), hongqiao)
  assert.deepEqual([xujiahui.from, xujiahui.to, xujiahui.amount], [zhongchun, hongqiao, 2])
  assert.deepEqual([xujiahui.old, xujiahui.current], [6, 7])
  assert.ok(!xujiahui.oldEstimated && !xujiahui.currentEstimated)
  const qibao = airport(id('七宝', '9'), id('三林南', '机场'))
  assert.deepEqual(qibao.map(r => [r.from, r.amount, r.current, r.old, r.oldEstimated]), [
    [zhongchun, 9, 12, 12, true], [jinghong, 2, 8, 6, false]
  ])
  assert.equal(qibao[0].minutes, 33)
  assert.equal(qibao[1].minutes, undefined)
})

test('紫竹高新区与虹桥机场按查询系统的总价计费，往返用时独立', () => {
  const zizhu = id('紫竹高新区', '15')
  const hongqiao = id('虹桥2号航站楼', '机场')
  const jinghong = id('景洪路', '机场')
  for (const [start, end, from, to, minutes] of [
    [zizhu, hongqiao, jinghong, hongqiao, 60], [hongqiao, zizhu, hongqiao, jinghong, 59]
  ]) {
    assert.deepEqual(airport(start, end), [{
      from, to, minutes, amount: null, old: 8, current: 10, oldEstimated: true, currentEstimated: false
    }])
  }
  const [viaJinghong] = airport(zizhu, id('中春路', '机场'))
  assert.deepEqual([viaJinghong.from, viaJinghong.current, viaJinghong.minutes], [jinghong, 8, 55])
})

test('延安西路和三林南之间按查询方向读取换乘站', () => {
  const yanan = id('延安西路', '3')
  const sanlin = id('三林南', '机场')
  const [outbound] = airport(yanan, sanlin)
  const [inbound] = airport(sanlin, yanan)
  assert.deepEqual([outbound.from, outbound.current, outbound.minutes, outbound.amount], [id('中春路', '机场'), 8, 60, null])
  assert.deepEqual([inbound.to, inbound.current, inbound.minutes, inbound.amount], [id('景洪路', '机场'), 8, 61, 2])
})

test('机场线各方向行程覆盖完整，能够确认市域段金额的方案与总价相符', () => {
  const indices = new Map(stations.map((s, i) => [s.id, i]))
  const transfers = new Set([id('景洪路', '机场'), id('中春路', '机场')])
  const entries = Object.entries(fares.airport)
  const routes = entries.flatMap(([, variants]) => variants)
  assert.equal(entries.length, 4188)
  assert.equal(routes.length, 4254)
  assert.equal(routes.filter(r => r.minutes).length, 4168)
  assert.equal(routes.filter(r => r.currentEstimated).length, 20)
  assert.equal(routes.filter(r => r.oldEstimated).length, 1726)
  assert.equal(routes.filter(r => r.amount === null).length, 2054)
  const hongqiao = id('虹桥2号航站楼', '机场')
  const jinghong = id('景洪路', '机场')
  const metroToHongqiao = entries.filter(([key, [route]]) =>
    key.endsWith('-' + hongqiao) && route.minutes && key !== route.from + '-' + route.to)
  assert.equal(metroToHongqiao.length, 409)
  assert.equal(metroToHongqiao.filter(([, [route]]) => route.from === jinghong).length, 61)
  for (const [key, variants] of entries) {
    const [a, b] = key.split('-')
    assert.notEqual(a, b)
    assert.deepEqual(variants.map(r => r.current), airport(b, a).map(r => r.current))
    assert.equal(new Set(variants.map(r => r.current)).size, variants.length)
    for (const route of variants) {
      const { from, to } = route
      assert.equal(typeof route.oldEstimated, 'boolean')
      assert.equal(typeof route.currentEstimated, 'boolean')
      assert.ok(Number.isInteger(route.old) && Number.isInteger(route.current))
      if (route.minutes !== undefined) {
        assert.ok(Number.isInteger(route.minutes) && route.minutes > 0)
        assert.equal(route.currentEstimated, false)
      }
      assert.ok(stations[indices.get(from)].lines.includes('机场'))
      assert.ok(stations[indices.get(to)].lines.includes('机场'))
      if (from === a && to === b) continue
      const via = from === a ? to : from
      assert.ok(transfers.has(via))
      assert.ok((from === a) !== (to === b))
      const i = indices.get(from === a ? b : a)
      const j = indices.get(via)
      if (route.amount === null) {
        assert.ok(route.minutes)
      } else {
        assert.ok(Number.isInteger(route.amount) && route.amount > 0)
        for (const key of ['old', 'current']) assert.equal(route[key], fares[key][i][j] + route.amount)
      }
    }
  }
})
