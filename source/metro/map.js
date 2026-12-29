import { positions, airportBends } from './layout.js?v=2'

const colors = ['#168564', '#e5b231', '#ef812c', '#d94943']
const center = { x: 66, y: 48.5 }
const important = [
  '人民广场', '虹桥火车站', '徐家汇', '陆家嘴', '静安寺', '世纪大道', '上海火车站',
  '上海南站', '五角场', '南京东路', '中山公园', '龙阳路', '莘庄', '迪士尼', '滴水湖',
  '浦东1号2号航站楼', '虹桥2号航站楼', '三林南', '康桥东', '上海国际旅游度假区',
  '花桥', '新江湾城', '顾村公园', '西岑', '奉贤新城', '东方体育中心', '景洪路', '中春路',
  '上海松江站', '嘉定新城', '七宝', '沈杜公路', '长江南路', '嘉定北', '佘山', '曹路'
]

const river = 'M-16 83 Q9 87 24 92 T45 91 C59 90 61 95 65 86 S72 75 69 68 S60 62 65 60 Q69 58 74 58.3 C83 59 84 57 81 53 S74 45 79 42 C82 40 89 45 94 38 S91 32 97 29 C106 24 93 20 92 13 S90 5 85 -6'

function element(tag, attrs = {}, value) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [key, attr] of Object.entries(attrs)) node.setAttribute(key, attr)
  if (value !== undefined) node.textContent = value
  return node
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function lineName(id) {
  if (id === '机场') return '市域机场线'
  return id === '浦江' ? '浦江线' : id + '号线'
}

function position(station) {
  if (station.name === '国家会展中心' && station.lines.includes('17')) return [24, 48]
  if (station.name === '浦东南路' && station.lines.includes('14')) return [85, 42]
  return positions[station.name]
}

// 每个转弯处使用一小段圆弧，共用区间的两条线路并排显示。
function track(stops, line, spacing) {
  const points = stops.flatMap((stop, index) => {
    let { x, y } = stop
    if (line === '机场' && index < stops.length - 1) return [[x, y], ...(airportBends[stop.name] ?? [])]
    if (stop.lines.includes('3') && stop.lines.includes('4') && (line === '3' || line === '4')) {
      const gap = line === '3' ? -spacing : spacing
      if (x < 55) x += gap
      if (y < 40) y += gap
    }
    if (['虹桥火车站', '虹桥2号航站楼'].includes(stop.name)) y += line === '10' ? spacing : -spacing
    return [[x, y]]
  })
  let path = 'M' + points[0]
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]
    const near = ([u, v]) => {
      const k = Math.min(.25, .7 / Math.hypot(u - x, v - y))
      return [x + (u - x) * k, y + (v - y) * k]
    }
    path += ' L' + near(points[i - 1]) + ' Q' + [x, y] + ' ' + near(points[i + 1])
  }
  return path + ' L' + points.at(-1)
}

function changeText(change) {
  if (change == null) return '暂无对比'
  if (!change) return '票价不变'
  return (change > 0 ? '上涨 ' : '下降 ') + Math.abs(change) + ' 元'
}

// 在原线路上截取连续区间，反向行车同样沿用示意图上的转弯顺序。
export function routeSections(lines, path) {
  const sections = []
  for (let i = 0; i < path.length - 1;) {
    if (path[i] === path[i + 1]) { i++; continue }
    let best
    for (const line of lines) {
      for (const stops of line.paths) {
        const start = stops.indexOf(path[i])
        if (start < 0) continue
        for (const direction of [1, -1]) {
          const first = !start && direction === -1 && stops[0] === stops.at(-1) ? stops.length - 1 : start
          let end = first
          let count = 0
          while (i + count + 1 < path.length && stops[end + direction] === path[i + count + 1]) {
            end += direction
            count++
          }
          if (count && (!best || count > best.stops.length - 1)) {
            best = { id: line.id, stops: stops.slice(Math.min(first, end), Math.max(first, end) + 1) }
          }
        }
      }
    }
    if (!best) throw new RangeError('途经车站未相邻：' + path[i] + '、' + path[i + 1])
    sections.push(best)
    i += best.stops.length - 1
  }
  return sections
}

function timeColor(minutes) {
  if (!Number.isFinite(minutes)) return '#9baabe'
  return colors[minutes <= 30 ? 0 : minutes <= 45 ? 1 : minutes <= 60 ? 2 : 3]
}

function overlaps(box, x, y, w, h) {
  return box.x < x + w && box.y < y + h && box.x + box.w > x && box.y + box.h > y
}

// 优先在站点上放置编号。起点相邻、重复或与会面站重合时，用引线把编号移到空处。
export function originMarkers(origins, occupied, width, height) {
  const markers = []
  const boxes = [...occupied]
  for (const [index, stop] of origins.entries()) {
    const { px, py } = stop
    if (px < 0 || px > width || py < 0 || py > height) continue
    const fits = (x, y) => x >= 14 && x <= width - 14 && y >= 14 && y <= height - 14 &&
      !boxes.some(box => overlaps(box, x - 13, y - 13, 26, 26)) &&
      !origins.some((other, i) => i !== index && Math.hypot(x - other.px, y - other.py) < 17)
    let point
    if (fits(px, py)) point = [px, py]
    for (let radius = 21; !point && radius <= Math.hypot(width, height); radius += 9) {
      const steps = Math.ceil(2 * Math.PI * radius / 10)
      for (let step = 0; step < steps; step++) {
        const angle = 2 * Math.PI * step / steps
        const x = px + radius * Math.sin(angle)
        const y = py - radius * Math.cos(angle)
        if (fits(x, y)) { point = [x, y]; break }
      }
    }
    if (!point) continue
    const [x, y] = point
    markers.push({ stop, number: index + 1, x, y })
    boxes.push({ x: x - 13, y: y - 13, w: 26, h: 26 })
  }
  return markers
}

export function createMap(container, stations, onSelect, lines) {
  const svg = element('svg', {
    class: 'metro-diagram', role: 'group', tabindex: 0,
    'aria-label': '地铁线路示意图，可选择车站。方向键移动，加号、减号缩放。'
  })
  const drawing = element('g')
  const rails = element('g', { class: 'metro-rails' })
  const selectedTrack = element('g', { class: 'metro-path' })
  const halo = element('path', { stroke: 'white' })
  const highlight = element('path', { stroke: '#2255d8' })
  selectedTrack.append(halo, highlight)
  const dots = element('g')
  const labels = element('g')
  const pins = element('g')
  drawing.append(element('path', { class: 'metro-river', d: river }), rails, selectedTrack, dots)
  svg.append(drawing, labels, pins)
  const tip = document.createElement('div')
  tip.className = 'metro-tooltip'
  tip.hidden = true
  container.replaceChildren(svg, tip)

  const byLine = new Map(lines.map(line => [line.id, line.color]))
  const stops = stations.map(station => {
    const [x, y] = position(station)
    const dot = element('circle', { cx: x, cy: y, 'data-stop': station.id })
    dots.append(dot)
    return { ...station, x, y, dot, terminal: null }
  })
  const byId = new Map(stops.map(stop => [stop.id, stop]))
  const tracks = []
  for (const { id, color, paths } of lines) {
    for (const path of paths) {
      const route = path.map(key => byId.get(key))
      if (route[0] !== route.at(-1) && id !== '机场') {
        route[0].terminal = id
        route.at(-1).terminal = id
      }
      const node = element('path', { stroke: color, 'data-line': id })
      tracks.push({ route, id, node })
      rails.append(node)
    }
  }

  // 优先标注交通枢纽，缩放时依次显示换乘站和普通站。
  const priority = stop => {
    const rank = important.indexOf(stop.name)
    return rank === -1 ? (stop.terminal ? 30 : stop.lines.length) : 100 - rank
  }
  stops.sort((a, b) => priority(b) - priority(a))

  let from, to, changes, estimated, origins, minutes
  let sections = []
  let selected = new Set()
  let width, height, minScale, scale
  let originX, originY
  let aspect = 1
  let cx = center.x
  let cy = center.y
  let radius
  let frame = 0
  let hovered
  const pointers = new Map()
  let tap

  function description(stop) {
    if (origins) {
      const names = origins.flatMap((origin, index) => origin === stop ? ['起点 ' + (index + 1)] : [])
      if (stop.id === to) names.push('会面站')
      if (minutes) {
        const value = minutes[stop.id]
        names.push(Number.isFinite(value) ? '最长 ' + value + ' 分钟' : '暂无用时')
      }
      return names.join(' · ')
    }
    if (!changes || stop.id === from) return ''
    const amount = changes[stop.id]
    return changeText(amount) + (estimated?.[stop.id] && amount != null ? '（估算）' : '')
  }

  function paint() {
    const spacing = Math.min(.35, radius * .56)
    for (const { node, route, id } of tracks) {
      node.setAttribute('d', track(route, id, spacing))
    }
    const d = sections.map(section => track(section.stops.map(id => byId.get(id)), section.id, spacing)).join(' ')
    halo.setAttribute('d', d)
    highlight.setAttribute('d', d)
    halo.setAttribute('stroke-width', 2.6 * radius)
    highlight.setAttribute('stroke-width', 1.55 * radius)
    for (const stop of stops) {
      const { id, lines, dot } = stop
      const change = changes?.[id]
      const transfer = lines.length > 1
      let color = transfer ? '#384e6a' : byLine.get(lines[0])
      let fill = 'white'
      if (minutes) {
        color = 'white'
        fill = timeColor(minutes[id])
      } else if (changes) {
        color = 'white'
        fill = change == null ? '#9baabe' : colors[clamp(change, 0, 3)]
      } else if (sections.length) {
        color = selected.has(id) ? '#2255d8' : '#a7b8d1'
      }
      dot.setAttribute('fill', fill)
      dot.setAttribute('stroke', color)
      dot.setAttribute('stroke-width', (changes || minutes ? .29 : .42) * radius)
      dot.classList.toggle('on-path', selected.has(id))
      dot.setAttribute('r', radius * (transfer ? 1.12 : .9))
      dot.setAttribute('aria-label', [stop.name, description(stop)].filter(Boolean).join('，'))
    }
  }

  function labelStations() {
    const visible = []
    for (const stop of stops) {
      stop.px = (stop.x - cx) * scale * aspect + originX
      stop.py = (stop.y - cy) * scale + originY
      if (stop.px > 0 && stop.px < width && stop.py > 0 && stop.py < height) visible.push(stop)
    }
    const occupied = [
      { x: 0, y: 0, w: 196, h: 58 },
      { x: width - 58, y: height - 140, w: 58, h: 140 }
    ]
    const clash = (x, y, w, h) => occupied.some(box => overlaps(box, x, y, w, h))
    const annotations = document.createDocumentFragment()
    const flags = document.createDocumentFragment()
    const size = clamp(10 + scale / 4, 11, 14)
    const r = radius * scale

    const endpoints = origins ? [[to, '会面', '#116954']] : [[from, '起点', '#2255d8'], [to, '终点', '#152b55']]
    for (const [id] of endpoints) {
      if (!id) continue
      const { px, py } = byId.get(id)
      occupied.push({ x: px - 6, y: py - 6, w: 12, h: 12 })
    }
    for (const [id, caption, color] of endpoints) {
      if (!id) continue
      const { px, py, name } = byId.get(id)
      if (px < 0 || px > width || py < 0 || py > height) continue
      const w = 51 + name.length * 12
      const h = 26
      const mid = clamp(px - w / 2, 4, width - 4 - w)
      const choices = [
        [mid, py - h - 16], [mid, py + 16],
        [px + 14, py - h / 2], [px - w - 14, py - h / 2],
        [mid, py - h * 2 - 24], [mid, py + h + 24],
        [4, py - h - 16], [width - 4 - w, py - h - 16]
      ]
      const fits = ([left, top]) =>
        left >= 3 && top >= 3 && left + w <= width - 3 && top + h <= height - 3 &&
        !clash(left, top, w, h)
      const placements = choices.filter(fits)
      if (origins || sections.length) {
        // 尽量保留标志附近的路线和站点，便于直接点选相邻站。
        const weight = ([x, y]) => {
          const covers = (stop, gap) => stop.px >= x - gap && stop.px <= x + w + gap &&
            stop.py >= y - gap && stop.py <= y + h + gap
          const length = Math.hypot(px - clamp(px, x, x + w), py - clamp(py, y, y + h))
          const hidden = visible.filter(s => covers(s, r + 2))
          return length / 12 + hidden.length + 100 * hidden.filter(s => selected.has(s.id)).length +
            100 * (origins?.filter(s => covers(s, 12)).length ?? 0)
        }
        placements.sort((a, b) => weight(a) - weight(b))
      }
      const [x, y] = placements[0] ?? [mid, py < height / 2 ? py + 16 : py - 16 - h]
      const group = element('g', { class: 'metro-flag', fill: color, 'data-stop': id })
      group.append(
        element('path', { d: 'M' + [px, py] + 'L' + [clamp(px, x + 8, x + w - 8), y + h / 2], stroke: color, 'stroke-width': 2 }),
        element('circle', { cx: px, cy: py, r: Math.max(6, r + 2), stroke: 'white', 'stroke-width': 2 }),
        element('circle', { cx: px, cy: py, r: 2.2, fill: 'white' }),
        element('rect', { x, y, width: w, height: h, rx: 7 }),
        element('text', { x: x + w / 2, y: y + 17 }, caption + ' · ' + name)
      )
      flags.append(group)
      occupied.push({ x: x - 4, y: y - 4, w: w + 8, h: h + 8 })
    }

    if (origins) {
      const connectors = document.createDocumentFragment()
      for (const { stop, number, x, y } of originMarkers(origins, occupied, width, height)) {
        if (stop.px !== x || stop.py !== y) {
          connectors.append(element('line', { class: 'metro-leader', x1: stop.px, y1: stop.py, x2: x, y2: y }))
          if (stop.id !== to) connectors.append(element('circle', {
            class: 'metro-anchor', cx: stop.px, cy: stop.py, r: 4, 'data-stop': stop.id
          }))
        }
        const group = element('g', {
          class: 'metro-origin', 'data-stop': stop.id, 'aria-label': '起点 ' + number + ' · ' + stop.name
        })
        group.append(
          element('circle', { cx: x, cy: y, r: 11 }),
          element('text', { x, y: y + 4 }, number)
        )
        flags.append(group)
        occupied.push({ x: x - 13, y: y - 13, w: 26, h: 26 })
      }
      flags.prepend(connectors)
    }

    // 两座机场站同时服务普通地铁，在线路中段标注市域机场线。
    if (!changes && !minutes && !sections.length && byLine.has('机场')) {
      const x = (64 - cx) * scale * aspect + originX - 31
      const y = (74 - cy) * scale + originY + r + 4
      if (x > 0 && x + 62 < width && y > 0 && y + 16 < height &&
        !clash(x, y, 62, 16) && !visible.some(s => s.px > x - r && s.px < x + 62 + r &&
          s.py > y - r && s.py < y + 16 + r)) {
        annotations.append(
          element('rect', { x, y, width: 62, height: 16, rx: 4, fill: byLine.get('机场') }),
          element('text', { class: 'metro-number', x: x + 31, y: y + 11.5 }, lineName('机场'))
        )
        occupied.push({ x, y, w: 62, h: 16 })
      }
    }

    if (selected.size) visible.sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
    for (const stop of visible) {
      if (stop.id === from || stop.id === to) continue
      const { px, py, name, terminal, lines } = stop
      if (!selected.has(stop.id)) {
        if (scale < 6 && priority(stop) < 30) continue
        if (scale < 9 && priority(stop) < 2) continue
      }
      const badge = !changes && !minutes && !sections.length && terminal
      const w = size * name.length + (badge ? 23 : 0)
      const h = size + 4
      const gap = r + 3
      const choices = [
        [px + gap, py - h / 2], [px - w - gap, py - h / 2],
        [px - w / 2, py + gap], [px - w / 2, py - h - gap],
        [px + gap, py + gap], [px - w - gap, py - h - gap],
        [px + gap, py - h - gap], [px - w - gap, py + gap]
      ]
      if (lines.includes('机场')) choices.unshift([px - w / 2, py + gap])
      const margin = scale < 8 && priority(stop) > 80 ? (scale < 3.5 ? 1.5 : 0) : r
      const place = choices.find(([x, y]) => x >= 3 && x + w <= width - 3 &&
        y >= 3 && y + h <= height - 3 && !clash(x - 3, y - 2, w + 6, h + 4) &&
        !visible.some(other => other !== stop &&
          other.px >= x - margin && other.px <= x + w + margin && other.py >= y - margin && other.py <= y + h + margin))
      if (!place) continue
      const [x, y] = place
      occupied.push({ x, y, w, h })
      const group = element('g', { 'data-stop': stop.id })
      if (badge) {
        const line = terminal
        group.append(
          element('rect', { x, y, width: 21, height: h, rx: 4, fill: byLine.get(line) }),
          element('text', { class: 'metro-number', x: x + 10.5, y: y + h / 2 + 3.5 }, line)
        )
      }
      group.append(element('text', {
        class: selected.has(stop.id) ? 'metro-label on-path' : 'metro-label', x: x + (badge ? 23 : 0), y: y + size + .8,
        'font-size': size, 'font-weight': lines.length > 1 || terminal ? 650 : 500
      }, name))
      annotations.append(group)
    }
    labels.replaceChildren(annotations)
    pins.replaceChildren(flags)
  }

  function draw() {
    frame = 0
    if (!scale) return
    cx = clamp(cx, -3, 135)
    cy = clamp(cy, 0, 97)
    const next = clamp(.16 * scale + 2.45, 2, 7) / scale
    if (next !== radius) {
      radius = next
      rails.setAttribute('stroke-width', radius * (changes || minutes ? .76 : .9))
      paint()
    }
    drawing.setAttribute('transform', 'translate(' + [originX - cx * scale * aspect, originY - cy * scale] + ') scale(' + [scale * aspect, scale] + ')')
    labelStations()
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw)
    clearTip()
  }

  function reset() {
    cx = center.x
    cy = center.y
    scale = minScale
    schedule()
  }

  function zoom(factor, x = originX, y = originY, dx = 0, dy = 0) {
    const next = clamp(scale * factor, minScale, Math.max(42, minScale * 6))
    cx += ((x - originX) * (1 / scale - 1 / next) - dx / next) / aspect
    cy += (y - originY) * (1 / scale - 1 / next) - dy / next
    scale = next
    schedule()
  }

  new ResizeObserver(() => {
    width = svg.clientWidth
    height = svg.clientHeight
    if (!width || !height) return
    const factor = minScale ? scale / minScale : 1
    // 窄屏时为左上角的选站提示、右下角的缩放按钮留出空白。
    const top = width < 590 ? 49 : 0
    const usableHeight = height - top
    const right = width < 590 && height < 380 ? 42 : width < 380 ? 12 : 0
    const usableWidth = width - right
    aspect = clamp(usableWidth / usableHeight * 105 / 147, .86, 1.23)
    minScale = Math.min(usableWidth / 147 / aspect, usableHeight / 105)
    originX = usableWidth / 2
    originY = Math.max(height / 2, top + minScale * 48)
    dots.setAttribute('transform', 'scale(' + 1 / aspect + ',1)')
    for (const stop of stops) stop.dot.setAttribute('cx', stop.x * aspect)
    scale = minScale * factor
    schedule()
  }).observe(container)

  function clearTip() {
    tip.hidden = true
    hovered?.dot.classList.remove('is-hover')
    hovered = null
    svg.classList.remove('is-over')
  }

  function locate(event) {
    const rect = svg.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function nearest(event, point) {
    const target = event.target.closest('[data-stop]')
    if (target) return byId.get(target.dataset.stop)
    let distance = event.pointerType === 'touch' ? 15 : Math.max(8, scale * radius + 2)
    let best
    for (const stop of stops) {
      const current = Math.hypot(stop.px - point.x, stop.py - point.y)
      if (current < distance) {
        distance = current
        best = stop
      }
    }
    return best
  }

  function showTip(event, point) {
    const stop = nearest(event, point)
    if (stop === hovered) return
    clearTip()
    if (!stop) return
    hovered = stop
    svg.classList.add('is-over')
    stop.dot.classList.add('is-hover')
    const names = stop.lines.map(lineName)
    tip.textContent = [stop.name, names.join(' / '), description(stop)]
      .filter(Boolean).join(' · ')
    tip.hidden = false
    tip.style.left = clamp(stop.px - tip.offsetWidth / 2, 4, width - tip.offsetWidth - 4) + 'px'
    tip.style.top = (stop.py > 53 ? stop.py - tip.offsetHeight - 12 : stop.py + 14) + 'px'
  }

  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0) return
    const point = locate(event)
    tap = pointers.size ? null : { point, stop: nearest(event, point) }
    pointers.set(event.pointerId, point)
    svg.setPointerCapture(event.pointerId)
    svg.classList.add('is-dragging')
    clearTip()
  })

  svg.addEventListener('pointermove', event => {
    const point = locate(event)
    const previous = pointers.get(event.pointerId)
    if (!previous) {
      if (!pointers.size && event.pointerType === 'mouse') showTip(event, point)
      return
    }
    if (tap && Math.hypot(point.x - tap.point.x, point.y - tap.point.y) < 5) return
    tap = null
    pointers.set(event.pointerId, point)
    const dx = point.x - previous.x
    const dy = point.y - previous.y
    if (pointers.size === 1) {
      zoom(1, point.x, point.y, dx, dy)
    } else if (pointers.size === 2) {
      const other = [...pointers.values()].find(item => item !== point)
      const distance = p => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y))
      zoom(distance(point) / distance(previous), (previous.x + other.x) / 2,
        (previous.y + other.y) / 2, dx / 2, dy / 2)
    }
  })

  function release(event) {
    pointers.delete(event.pointerId)
    if (!pointers.size) svg.classList.remove('is-dragging')
    if (tap?.stop && event.type === 'pointerup') onSelect(tap.stop.id)
    tap = null
  }
  svg.addEventListener('pointerup', release)
  svg.addEventListener('pointercancel', release)
  svg.addEventListener('pointerleave', clearTip)
  svg.addEventListener('wheel', event => {
    event.preventDefault()
    const point = locate(event)
    zoom(Math.exp(clamp(-event.deltaY * .0025, -.5, .5)), point.x, point.y)
  }, { passive: false })
  svg.addEventListener('keydown', event => {
    switch (event.key) {
      case '+': case '=': zoom(1.5); break
      case '-': zoom(1 / 1.5); break
      case 'Home': reset(); break
      case 'ArrowUp': cy -= 42 / scale; break
      case 'ArrowDown': cy += 42 / scale; break
      case 'ArrowLeft': cx -= 42 / scale / aspect; break
      case 'ArrowRight': cx += 42 / scale / aspect; break
      default: return
    }
    event.preventDefault()
    schedule()
  })

  return {
    update(state) {
      from = state.from
      to = state.to
      changes = state.changes
      estimated = state.estimated
      origins = state.origins?.map(id => byId.get(id))
      minutes = state.minutes
      sections = routeSections(lines, state.path ?? [])
      selected = new Set(state.path)
      svg.classList.toggle('is-fares', Boolean(changes))
      svg.classList.toggle('is-times', Boolean(minutes))
      svg.classList.toggle('has-path', Boolean(sections.length))
      radius = null
      schedule()
    },
    reset,
    zoomIn: () => zoom(1.6),
    zoomOut: () => zoom(1 / 1.6),
    focus(id) {
      const stop = byId.get(id)
      cx = stop.x
      cy = stop.y
      scale = Math.max(scale, 14)
      schedule()
    }
  }
}
