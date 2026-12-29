import { createRoutes } from '../routes.js?v=4'
import { createPlanner } from '../journey.js'
import { createMeetingFinder } from '../meeting.js'
import {
  el, node, params, icon, iconButton, lineName, readData, notify, selectGroup, setupMap,
  setupShare, setupStations, showPage,
} from '../planner-ui.js'

const [stations, lines, fares, times] = await Promise.all(['stations', 'lines', 'fares', 'times'].map(readData))
const { station, pick, badges } = setupStations(stations, lines)
const findMeetings = createMeetingFinder(stations, createRoutes(stations, fares), createPlanner(lines, times))
const requested = params.get('from')?.split(',')
const origins = requested && requested.length >= 2 && requested.length <= 8 && requested.every(station)
  ? requested : ['520', '290', '049']
const descriptions = {
  balanced: '兼顾平均用时和大家抵达时间的差距。',
  average: '让所有人的合计用时尽量短。',
  max: '让用时最长的人也能尽早到达。',
}
let mode = Object.hasOwn(descriptions, params.get('sort')) ? params.get('sort') : 'balanced'
let mapMode = 'time'
let candidates, selected, travelTimes
const airport = el('allow-airport')
airport.checked = params.get('airport') === '1'
const airportOnly = id => station(id).lines.every(line => line === '机场')
const map = setupMap(stations, lines, id => {
  const needsAirport = airportOnly(id) && !airport.checked
  selectStation(id)
  notify((needsAirport ? '已加入机场线 · ' : '') + selected.station.name +
    ' · 平均 ' + duration(formatted(selected.average)) + ' · 最长 ' + duration(formatted(selected.max)))
})
const duration = value => value + ' 分钟'
const price = (value, estimated) => (estimated ? '约 ' : '') + '¥' + value
const formatted = value => Math.round(value * 10) / 10
setupShare(() => ({
  from: origins.join(','), to: selected.station.id, sort: mode, airport: Number(airport.checked),
}))

function chooseOrigin(i) {
  pick({
    title: '选择第 ' + (i + 1) + ' 人的出发站',
    current: origins[i],
    choose(id) {
      origins[i] = id
      refreshOrigins()
    },
  })
}

function refreshOrigins(destination) {
  const required = origins.some(airportOnly)
  airport.disabled = required
  if (required) {
    if (!airport.checked) notify('出发站仅有市域机场线，已加入机场线')
    airport.checked = true
  }
  el('origins').replaceChildren(...origins.map((id, i) => {
    const row = node('div', undefined, 'origin')
    const stop = node('button', undefined, 'stop')
    stop.setAttribute('aria-haspopup', 'dialog')
    stop.setAttribute('aria-label', '第 ' + (i + 1) + ' 人出发站，' + station(id).name)
    stop.append(node('span', i + 1, 'number'), node('span', station(id).name, 'origin-name'),
      badges(station(id).lines), icon('down'))
    stop.onclick = () => chooseOrigin(i)
    row.append(stop)
    if (origins.length > 2) {
      row.append(iconButton('close', '移除第 ' + (i + 1) + ' 人', () => {
        origins.splice(i, 1)
        refreshOrigins()
      }))
    }
    return row
  }))
  el('count').textContent = origins.length + ' / 8'
  el('add').hidden = origins.length >= 8
  rank(destination)
}

el('add').onclick = () => chooseOrigin(origins.length)
el('custom').onclick = () => pick({
  title: '选择会面站',
  current: selected.station.id,
  choose: selectStation,
})
airport.onchange = () => rank()
for (const button of el('sort').children) {
  button.onclick = () => {
    mode = button.dataset.value
    rank()
  }
}
for (const button of el('map-mode').children) {
  button.onclick = () => {
    mapMode = button.dataset.value
    updateMap()
  }
}

function updateMap() {
  selectGroup('map-mode', mapMode)
  el('legend').hidden = mapMode !== 'time'
  el('excluded').hidden = airport.checked
  el('line-hint').hidden = mapMode === 'time'
  map.update({ origins, to: selected.station.id, minutes: mapMode === 'time' ? travelTimes : null })
}

function rank(destination) {
  selectGroup('sort', mode)
  el('sort-description').textContent = descriptions[mode]
  candidates = findMeetings(origins, { mode, allowAirport: airport.checked })
  travelTimes = Object.fromEntries(candidates.map(row => [row.station.id, Math.round(row.max)]))
  selectStation(Object.hasOwn(travelTimes, destination) ? destination : candidates[0].station.id)
}

function rankRow(row, index) {
  const button = node('button', undefined, 'rank-row')
  button.setAttribute('aria-pressed', row === selected)
  button.dataset.id = row.station.id
  const label = node('span')
  const stop = row.station
  const name = ['国家会展中心', '浦东南路'].includes(stop.name) ? stop.name + '（' + lineName(stop.lines[0]) + '）' : stop.name
  label.append(node('span', index + 1, 'number'), node('b', name))
  button.append(label, node('span', formatted(row.average)), node('span', formatted(row.max)),
    node('span', price(row.totalFare, row.estimated)))
  button.onclick = () => selectStation(row.station.id)
  return button
}

function selectStation(id) {
  if (airportOnly(id) && !airport.checked) {
    airport.checked = true
    notify('会面站仅有市域机场线，已加入机场线')
    rank(id)
    return
  }
  const index = candidates.findIndex(row => row.station.id === id)
  selected = candidates[index]
  const { station: stop, average, max, spread, totalFare, estimated, trips, separateExits } = selected
  const rows = candidates.slice(0, 5).map(rankRow)
  if (index >= 5) rows.push(rankRow(selected, index))
  el('ranking').replaceChildren(...rows)
  el('station-label').textContent = index === 0 ? '推荐会面站' : '所选会面站 · 排名第 ' + (index + 1)
  el('choice').textContent = stop.name
  el('choice').classList.toggle('long', stop.name.length > 6)
  el('choice-lines').replaceChildren(badges(stop.lines))
  el('average').replaceChildren(String(formatted(average)), node('small', '分钟'))
  el('longest').replaceChildren(String(formatted(max)), node('small', '分钟'))
  el('total-fare').textContent = price(totalFare, estimated)
  el('destination').textContent = '前往' + stop.name
  el('spread').textContent = spread ? '用时相差 ' + duration(formatted(spread)) : '大家用时相同'
  el('trips').replaceChildren(...trips.map(renderTrip))
  el('exit-note').hidden = !separateExits
  el('exit-note').textContent = separateExits ? '大家可能抵达不同站厅，建议提前约定同一个出口。' : ''
  updateMap()
}

function renderTrip(trip, index) {
  const { from, to, journey, route, transfers, estimated } = trip
  const travelling = journey.legs.length > 0
  const item = node(travelling ? 'details' : 'div', undefined, 'person')
  const title = node(travelling ? 'summary' : 'div', undefined, 'person-title')
  const description = node('span')
  const label = !travelling ? '已在会面站' : transfers ? '换乘 ' + transfers + ' 次' : '直达'
  description.append(node('b', station(from).name), node('small', label))
  const bar = node('span', undefined, 'track')
  const part = node('i')
  part.style.width = (travelling ? journey.total / selected.max * 100 : 0) + '%'
  bar.append(part)
  title.append(node('span', index + 1, 'number'), description, bar,
    node('b', duration(formatted(journey.total))), node('span', price(route.current, estimated)))
  item.append(title)
  if (!travelling) return item
  title.append(icon('down'))
  const body = node('div', undefined, 'person-body')
  for (const leg of journey.legs) {
    const direction = (leg.loop ? '下一站 ' : '往') + station(leg.towards).name
    const wait = '候车约 ' + duration(leg.wait)
    body.append(node('p', leg.walk ? (leg.outside ? '出站换乘，' : '') + '步行约 ' + duration(leg.walk) + ' · ' + wait : wait))
    const heading = node('div', undefined, 'leg-title')
    heading.append(badges([leg.line]), node('b', lineName(leg.line)), node('span', direction))
    body.append(heading, node('div', station(leg.from).name + ' → ' + station(leg.to).name +
      ' · ' + leg.count + ' 站 · ' + duration(leg.ride)))
  }
  const fare = node('a', '查询票价')
  fare.href = '../?' + new URLSearchParams({ from, to, via: route.via })
  const last = node('a', '返程末班车')
  last.href = '../last-train/?' + new URLSearchParams({ from: to, to: from, mode: airport.checked ? 'all' : 'metro' })
  const links = node('div', undefined, 'links')
  links.append(fare, last)
  body.append(links)
  item.append(body)
  return item
}

showPage()
refreshOrigins(params.get('to'))
