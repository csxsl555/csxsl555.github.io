import assert from 'node:assert/strict'
import test from 'node:test'
import lines from '../../source/metro/lines.json' with { type: 'json' }
import stations from '../../source/metro/stations.json' with { type: 'json' }
import times from '../../source/metro/times.json' with { type: 'json' }

test('20 条线路的每个相邻区间均可按乘车方向查询，含 4 号线环线与各支线', () => {
  const ids = new Set(lines.map(line => line.id))
  for (const field of ['minutes', 'directionalMinutes', 'headways']) {
    assert.deepEqual(new Set(Object.keys(times[field])), ids)
  }
  let count = 0
  for (const { id, paths } of lines) {
    const edges = new Set()
    const directed = times.directionalMinutes[id]
    assert.ok(times.headways[id] > 0 && times.headways[id] <= 15)
    for (const path of paths) {
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]].sort()
        edges.add(a + '-' + b)
        const forward = directed[a + '-' + b]
        const backward = directed[b + '-' + a]
        assert.ok(forward > 0 && forward <= 12)
        assert.ok(backward > 0 && backward <= 12)
        assert.equal(times.minutes[id][a + '-' + b], (forward + backward) / 2)
      }
    }
    assert.deepEqual(new Set(Object.keys(times.minutes[id])), edges)
    assert.equal(Object.keys(directed).length, 2 * edges.size)
    count += edges.size
  }
  assert.equal(count, 511)
  for (const [id, keys] of Object.entries(times.mirrored)) {
    for (const key of keys) {
      const [a, b] = key.split('-')
      assert.ok(times.directionalMinutes[id][key] > 0)
      assert.equal(times.directionalMinutes[id][key], times.directionalMinutes[id][b + '-' + a])
    }
  }
  assert.equal(Object.values(times.mirrored).flat().length, 6)
})

test('市域机场线首末班车全程往浦东 39 分钟，往虹桥 40 分钟', () => {
  const path = lines.find(line => line.id === '机场').paths[0]
  const durations = stops => stops.slice(1).map((to, i) => times.directionalMinutes['机场'][stops[i] + '-' + to])
  assert.deepEqual(durations(path), [5, 9, 4, 8, 6, 7])
  assert.deepEqual(durations(path.toReversed()), [9, 5, 8, 4, 9, 5])
  assert.equal(times.headways['机场'], 15)
})

test('90 座多线车站的换乘步行按线路和方向区分，保留报道的站台间耗时', () => {
  const changes = stations.filter(stop => stop.lines.length > 1)
  assert.equal(changes.length, 90)
  assert.deepEqual(new Set(Object.keys(times.transfers)), new Set(changes.map(s => s.id)))
  for (const { id, lines } of changes) {
    assert.ok(times.walks[id] > 0)
    const transfers = times.transfers[id]
    assert.equal(Object.keys(transfers).length, lines.length * (lines.length - 1))
    for (const from of lines) {
      for (const to of lines) {
        if (from !== to) assert.ok(transfers[from + '-' + to] > 0)
      }
    }
  }
  const transfer = name => times.transfers[stations.find(s => s.name === name).id]
  assert.equal(transfer('景洪路')['15-机场'], 14)
  assert.equal(transfer('中春路')['机场-9'], 5)
  assert.equal(transfer('娄山关路')['15-2'], 9)
  assert.equal(transfer('上海火车站')['3-4'], 1)
  assert.equal(transfer('上海火车站')['1-3'], 10)
  assert.equal(transfer('上海火车站')['3-1'], 12)
})
