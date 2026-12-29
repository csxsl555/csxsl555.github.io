import assert from 'node:assert/strict'
import test from 'node:test'
import stations from '../../source/metro/stations.json' with { type: 'json' }
import lines from '../../source/metro/lines.json' with { type: 'json' }
import fares from '../../source/metro/fares.json' with { type: 'json' }
import { positions } from '../../source/metro/layout.js'

test('线路、车站名称、拼音与示意图位置齐全', () => {
  assert.equal(lines.length, 19)
  assert.equal(stations.length, 415)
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
  for (const table of Object.values(fares)) {
    assert.equal(table.length, stations.length)
    assert.ok(table.every(row => row.length === stations.length))
  }
  for (let i = 0; i < stations.length; i++) {
    for (let j = i + 1; j < stations.length; j++) {
      for (const key of ['old', 'current']) {
        const price = fares[key][i][j]
        const flags = fares[key + 'Estimated']
        assert.ok(Number.isInteger(price) && price >= 3 && price <= 15)
        assert.equal(price, fares[key][j][i])
        assert.equal(typeof flags[i][j], 'boolean')
        assert.equal(flags[i][j], flags[j][i])
      }
      if (fares.oldEstimated[i][j] || fares.currentEstimated[i][j]) estimated++
      else recorded++
    }
  }
  assert.equal(recorded, 84366)
  assert.equal(estimated, 1539)
})

test('核对典型行程与同名独立车站', () => {
  const index = (name, line) => stations.findIndex(s => s.name === name && s.lines.includes(line))
  const prices = (i, j) => [fares.old[i][j], fares.current[i][j], fares.oldEstimated[i][j], fares.currentEstimated[i][j]]
  assert.deepEqual(prices(index('虹桥火车站', '2'), index('南京东路', '2')), [5, 7, false, false])
  assert.deepEqual(prices(index('人民广场', '1'), index('陆家嘴', '2')), [3, 3, false, false])
  assert.deepEqual(prices(index('国家会展中心', '2'), index('国家会展中心', '17')), [3, 4, true, true])
  assert.notEqual(index('浦东南路', '2'), index('浦东南路', '14'))
})
