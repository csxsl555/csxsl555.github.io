import { createLastTrainPlanner, formatTrainTime, stationDepartures } from '../last-trains.js'
import {
  el, node, params, readData, setupMap, setupStations, setupShare, selectGroup, notify, lineName, minutes, showPage,
} from '../planner-ui.js'

const [stations, lines, times, timetable] = await Promise.all(['stations', 'lines', 'times', 'last-trains'].map(readData))
const { station, pick, badges } = setupStations(stations, lines)
const plan = createLastTrainPlanner(timetable, times)
const trip = { from: '520', to: '032' }
if (station(params.get('from')) && station(params.get('to')) && params.get('from') !== params.get('to')) {
  trip.from = params.get('from')
  trip.to = params.get('to')
}
// 上海时间凌晨三点前的查询仍属于前一个运营日。
const weekday = new Date(Date.now() + (8 - 3) * 3600000).getUTCDay()
let day = ['weekday', 'friday', 'saturday'].includes(params.get('day')) ? params.get('day')
  : weekday === 5 ? 'friday' : weekday === 6 ? 'saturday' : 'weekday'
let target = 'to'
el('data-date').textContent = timetable.date
el('mode').value = ['metro', 'airport'].includes(params.get('mode')) ? params.get('mode') : 'all'
el('buffer').value = ['0', '3', '5', '10'].includes(params.get('buffer')) ? params.get('buffer') : '3'
const options = () => ({ day, buffer: Number(el('buffer').value), mode: el('mode').value })
setupShare(() => ({ ...trip, ...options() }))

function setStop(key, id) {
  const other = key === 'from' ? 'to' : 'from'
  if (id === trip[other]) {
    notify('请选择不同的起点站和终点站')
    return
  }
  trip[key] = id
  if (key === 'from') setTarget('to')
  render()
}

function setTarget(key) {
  target = key
  el('map-target').querySelector('span').textContent = key === 'from' ? '起点' : '终点'
}

const map = setupMap(stations, lines, id => setStop(target, id))
el('map-target').onclick = () => setTarget(target === 'to' ? 'from' : 'to')
for (const key of ['from', 'to']) {
  el(key).onclick = () => pick({
    title: key === 'from' ? '选择起点站' : '选择终点站',
    current: trip[key],
    disabled: stop => stop.id === trip[key === 'from' ? 'to' : 'from'],
    choose: id => setStop(key, id),
  })
}
el('swap-button').onclick = () => {
  const { from, to } = trip
  trip.from = to
  trip.to = from
  render()
}
for (const button of el('day').children) {
  button.onclick = () => {
    day = button.dataset.value
    render()
  }
}
el('buffer').onchange = el('mode').onchange = render
el('timetable').onclick = () => {
  el('board-title').textContent = station(trip.from).name + ' · 末班车'
  el('board-day').textContent = el('day').querySelector('[aria-pressed=true]').textContent + ' · 全部线路'
  el('departures').replaceChildren(...stationDepartures(timetable, trip.from, day).map(train => {
    const row = node('div', undefined, 'train')
    row.append(badges([train.line]), node('b', train.direction))
    if (train.extended) row.append(node('small', '延时运营'))
    row.append(node('strong', formatTrainTime(train.depart)))
    return row
  }))
  el('board').showModal()
  el('board').querySelector('article').scrollTop = 0
}

function renderLeg(leg, index) {
  const row = node('li')
  if (index > 0) {
    const label = leg.outside ? '出站换乘' : '换乘'
    const transfer = node('div', undefined, 'transfer')
    transfer.append(node('b', station(leg.from).name + ' ' + label),
      node('span', '步行约 ' + minutes(leg.walk)), node('span', '剩余 ' + minutes(leg.wait) + ' 可候车'))
    row.append(transfer)
  }
  const ride = node('div', undefined, 'ride')
  const title = node('div', undefined, 'train')
  title.append(badges([leg.line]), node('b', lineName(leg.line)), node('span', leg.direction))
  if (leg.extended) title.append(node('small', '延时运营'))
  if (leg.estimatedDeparture) title.append(node('small', '推算班次', 'estimate'))
  else if (leg.estimated) title.append(node('small', '到达时间为估算', 'estimate'))
  else title.append(node('small', '末班车'))
  const interval = node('div', undefined, 'interval')
  for (const start of [true, false]) {
    const stop = node('div')
    const approximate = start ? leg.estimatedDeparture : leg.estimated
    const time = formatTrainTime(start ? leg.depart : leg.arrive)
    stop.append(node('strong', (approximate ? '约 ' : '') + time), node('span', station(start ? leg.from : leg.to).name))
    if (!start) {
      const track = node('span', leg.count + ' 站 · ' + minutes(leg.ride), 'travel')
      track.style.setProperty('--rail', lines.find(line => line.id === leg.line).color)
      interval.append(track)
    }
    interval.append(stop)
  }
  ride.append(title, interval)
  row.append(ride)
  return row
}

function render() {
  for (const key of ['from', 'to']) {
    const stop = station(trip[key])
    const name = el(key).querySelector('.stop-name')
    name.textContent = stop.name
    name.classList.toggle('long', stop.name.length > 7)
    el(key).querySelector('.badges').replaceWith(badges(stop.lines))
  }
  selectGroup('day', day)
  const journey = plan(trip.from, trip.to, options())
  const legs = journey?.legs ?? []
  const path = legs.flatMap((leg, i) => leg.stops.slice(i ? 1 : 0))
  map.update({ ...trip, path })
  el('map-caption').replaceChildren(...legs.map(leg => badges([leg.line])))
  el('statistics').hidden = !journey
  el('departure').classList.toggle('tomorrow', journey?.depart >= 1440)
  el('itinerary').hidden = !journey
  el('schedule').replaceChildren(...legs.map(renderLeg))
  if (!journey) {
    el('departure-label').textContent = '当前乘车方式'
    el('departure').textContent = '暂无可用路线'
    el('boarding').textContent = '请更换乘车方式或调整起终点。'
    el('path-caption').textContent = '请选择其他车站'
    return
  }
  const first = legs[0]
  el('departure-label').textContent = first.estimatedDeparture ? '最晚出发时间 · 估算' : '最晚出发时间 · 时刻表'
  el('departure').textContent = formatTrainTime(journey.depart)
  el('boarding').textContent = lineName(first.line) + ' · ' + first.direction
  el('arrival').textContent = formatTrainTime(journey.arrive)
  el('duration-value').replaceChildren(String(journey.total), node('small', '分钟'))
  el('transfers').replaceChildren(String(legs.length - 1), node('small', '次'))
  const via = legs.slice(1).map(leg => station(leg.from).name)
  el('path-caption').textContent = (first.estimatedDeparture ? '约 ' : '') + formatTrainTime(journey.depart) + ' 出发 · ' +
    legs.reduce((total, leg) => total + leg.count, 0) + ' 站 · ' +
    (via.length ? '在' + via.join('、') + '换乘' : '直达')
  el('advice').textContent = (journey.estimated ? '行程含推算时间，请提早出发并向车站确认。' : '请提前进站，预留安检及前往站台的时间。') +
    (via.length ? '换乘余量已扣除步行时间，包含每次额外预留的 ' + minutes(options().buffer) + '。若能提前换乘，可更早到达。' : '')
  const airport = legs.find(leg => leg.line === '机场')
  const transfer = airport && [airport.from, airport.to].find(id => id !== trip.from && id !== trip.to)
  el('fare-link').hidden = Boolean(airport && airport.from !== trip.from && airport.to !== trip.to)
  el('fare-link').href = '../?' + new URLSearchParams({ ...trip, via: airport ? transfer ?? 'airport' : 'metro' })
}

showPage()
render()
