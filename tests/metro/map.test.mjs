import assert from 'node:assert/strict'
import test from 'node:test'
import lines from '../../source/metro/lines.json' with { type: 'json' }
import stations from '../../source/metro/stations.json' with { type: 'json' }
import { positions } from '../../source/metro/layout.js'
import { originMarkers, routeSections } from '../../source/metro/map.js'

const id = name => stations.find(stop => stop.name === name).id
const pathOf = line => lines.find(item => item.id === line).paths[0]

test('所有正反向整条线路及支线的高亮均沿原有轨道绘制', () => {
  for (const line of lines) {
    for (const stops of line.paths) {
      for (const path of [stops, stops.toReversed()]) {
        assert.deepEqual(routeSections(lines, path), [{ id: line.id, stops }])
      }
    }
  }
})

test('从紫竹高新区经景洪路往虹桥时，反向市域列车沿机场线原有弯道行驶', () => {
  const first = pathOf('15').slice(pathOf('15').indexOf(id('景洪路')))
  const second = pathOf('机场').slice(0, 3)
  assert.equal(first.at(-1), id('紫竹高新区'))
  assert.equal(second[0], id('虹桥2号航站楼'))
  assert.equal(first[0], second.at(-1))
  const expected = [{ id: '15', stops: first }, { id: '机场', stops: second }]
  const route = [...first.toReversed(), ...second.toReversed().slice(1)]
  assert.deepEqual(routeSections(lines, route), expected)
  assert.deepEqual(routeSections(lines, route.toReversed()), expected.toReversed())
  assert.deepEqual(routeSections(lines, [...first.toReversed(), ...second.toReversed()]), expected)
  assert.throws(() => routeSections(lines, [route[0], route.at(-1)]), RangeError)
})

test('4 号线经过宜山路的两种方向都能连续显示', () => {
  const loop = pathOf('4')
  const around = [...loop.slice(-3), ...loop.slice(1, 3)]
  for (const path of [around, around.toReversed()]) {
    const parts = routeSections(lines, path)
    assert.equal(parts.reduce((sum, part) => sum + part.stops.length - 1, 0), 4)
    assert.ok(parts.every(section => section.stops.includes(id('宜山路'))))
  }
})

test('同站和相邻站的八个起点编号均避开会面站名称及地图控件', () => {
  const center = ['人民广场', '南京东路', '陆家嘴', '大世界', '新闸路', '一大会址·新天地', '曲阜路', '人民广场']
  const outskirts = ['富锦路', '友谊西路', '西岑', '东方绿舟', '花桥', '光明路', '滴水湖', '临港大道']
  for (const [width, height] of [[290, 340], [345, 385], [620, 420], [1024, 580]]) {
    const project = name => {
      const [x, y] = positions[name]
      const scale = Math.min(width / 147, height / 105)
      return { px: (x - 66) * scale + width / 2, py: (y - 48.5) * scale + height / 2 }
    }
    for (const names of [center, outskirts, Array(8).fill('人民广场')]) {
      const { px, py } = project(names[0])
      const boxes = [
        { x: 0, y: 0, w: 196, h: 58 },
        { x: width - 58, y: height - 140, w: 58, h: 140 },
        { x: px - 6, y: py - 6, w: 12, h: 12 },
        { x: px - 47, y: py - 46, w: 94, h: 34 }
      ]
      const markers = originMarkers(names.map(project), boxes, width, height)
      assert.deepEqual(markers.map(m => m.number), [1, 2, 3, 4, 5, 6, 7, 8])
      for (const { x, y } of markers) {
        assert.ok(x >= 12 && x <= width - 12 && y >= 12 && y <= height - 12)
        assert.ok(boxes.every(box => box.x + box.w <= x - 12 || box.x >= x + 12 ||
          box.y + box.h <= y - 12 || box.y >= y + 12))
        boxes.push({ x: x - 12, y: y - 12, w: 24, h: 24 })
      }
    }
  }
})
