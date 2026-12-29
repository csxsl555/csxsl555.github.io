import { calculateCommute } from './commute.js?v=4'
import { createMap } from './map.js?v=2'
import { createRoutes, selectRoute, tripLink } from './routes.js?v=4'
import { createPlanner } from './journey.js'

const byId = id => document.getElementById(id)
const query = byId('query')
const picker = byId('picker')
const days = byId('days')
const rules = byId('rules')
const itinerary = byId('itinerary')
const mapPanel = byId('map-panel')
const params = new URLSearchParams(location.search)

async function readData(name) {
  const response = await fetch('./' + name + '.json' + new URL(import.meta.url).search)
  if (!response.ok) throw new Error(name + ' 请求失败，HTTP ' + response.status)
  return response.json()
}

function node(tag, text, className) {
  const element = document.createElement(tag)
  if (text !== undefined) element.textContent = text
  if (className) element.className = className
  return element
}

let noticeTimeout
function notify(text) {
  const notice = byId('notice')
  clearTimeout(noticeTimeout)
  notice.textContent = text
  notice.hidden = false
  noticeTimeout = setTimeout(() => { notice.hidden = true }, 2800)
}

const [stations, lines, fares, times] = await Promise.all(['stations', 'lines', 'fares', 'times'].map(readData))
const stationIndex = new Map(stations.map(stop => [stop.id, stop]))
const lineColors = new Map(lines.map(line => [line.id, line.color]))
const station = id => stationIndex.get(id)
const routes = createRoutes(stations, fares)
const plan = createPlanner(lines, times)
const airportStops = lines.find(line => line.id === '机场').paths[0]
const airports = new Map([[airportStops[0], '虹桥机场'], [airportStops.at(-1), '浦东机场']])
const defaultFrom = stations.find(s => s.name === '紫竹高新区').id
const defaultTo = stations.find(s => s.name === '虹桥2号航站楼').id
const trip = { from: defaultFrom, to: defaultTo }
let via = stations.find(s => s.name === '景洪路').id
if (stationIndex.has(params.get('from')) && stationIndex.has(params.get('to')) && params.get('from') !== params.get('to')) {
  trip.from = params.get('from')
  trip.to = params.get('to')
  via = params.get('via') ?? 'metro'
}
const count = Number(params.get('days'))
if (Number.isInteger(count) && count >= 1 && count <= 31) days.value = count
let selected

function lineName(id) {
  if (id === '机场') return '市域机场线'
  if (id === '浦江') return '浦江线'
  return id ? id + ' 号线' : '全部线路'
}

function badges(ids) {
  return ids.map(id => {
    const label = node('span', id, 'badge')
    label.style.backgroundColor = lineColors.get(id)
    if (['2', '3', '7', '8', '9', '10', '13', '15', '16', '17', '18'].includes(id)) label.style.color = '#142343'
    label.title = lineName(id)
    label.setAttribute('aria-label', label.title)
    return label
  })
}

function renderStop(key) {
  const button = byId(key)
  const stop = station(trip[key])
  const label = button.querySelector('.stop-name')
  label.textContent = stop.name
  label.classList.toggle('long', stop.name.length > 7 || (stop.name.length > 5 && stop.lines.length >= 3))
  button.querySelector('.badges').replaceChildren(...badges(stop.lines))
}

const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
const amount = value => '¥' + format.format(value)
const signed = value => (value > 0 ? '+' : '') + format.format(value)

function routeLabel(route) {
  if (route.via === 'metro') return '普通地铁'
  if (route.via === 'airport') return '机场线直达'
  return '经' + station(route.via).name
}

const minutes = value => value + ' 分钟'

function renderDuration({ legs, total, ride, wait, walk }) {
  byId('total-time').textContent = '预计 ' + minutes(Math.round(total))
  byId('ride-time').textContent = minutes(ride)
  byId('walk-time').textContent = minutes(walk)
  byId('wait-time').textContent = minutes(wait)
  byId('itinerary-total').textContent = '预计 ' + minutes(Math.round(total)) + ' · ' +
    (legs.length > 1 ? '换乘 ' + (legs.length - 1) + ' 次' : '直达')
  byId('legs').replaceChildren(...legs.map(leg => {
    const row = node('li')
    row.style.setProperty('--line-color', lineColors.get(leg.line))
    if (leg.walk) {
      const transfer = leg.outside ? '出站换乘' : '换乘'
      row.append(node('div', station(leg.from).name + transfer + ' · 步行约 ' + minutes(leg.walk), 'transfer-walk'))
    }
    const title = node('div', undefined, 'leg-title')
    title.append(...badges([leg.line]), node('strong', lineName(leg.line)),
      node('span', leg.loop ? '下一站 ' + station(leg.towards).name : '往' + station(leg.towards).name))
    row.append(title,
      node('div', station(leg.from).name + ' → ' + station(leg.to).name, 'leg-stops'),
      node('div', '候车约 ' + minutes(leg.wait) + ' · 乘车 ' + leg.count + ' 站，约 ' + minutes(leg.ride), 'leg-time'))
    return row
  }))
  const reference = byId('reference-time')
  reference.hidden = !selected.minutes
  reference.textContent = selected.minutes ? '上海地铁查询记录的参考用时为 ' + minutes(selected.minutes) + '。' : ''
  byId('timing-note').textContent = '本站按列车时刻、换乘步行和每次上车前的平均候车时间估算。候车按平峰发车间隔的一半计算，未计入安检和进出站时间。'
}

function renderRoutes() {
  const choices = routes(trip.from, trip.to).map(route => ({
    ...route, journey: plan(trip.from, trip.to, route),
  }))
  selected = selectRoute(choices, via)
  via = selected.via
  const group = byId('routes')
  group.hidden = choices.length < 2
  group.replaceChildren(...choices.map(route => {
    const button = node('button', routeLabel(route))
    button.type = 'button'
    button.dataset.via = route.via
    button.setAttribute('aria-pressed', route === selected)
    button.append(node('b', (route.currentEstimated ? '约 ' : '') + amount(route.current)))
    button.append(node('small', '约 ' + minutes(Math.round(route.journey.total))))
    button.onclick = () => {
      via = route.via
      renderTrip()
      group.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
    }
    return button
  }))
  const journey = selected.journey
  renderDuration(journey)
  const breakdown = byId('breakdown')
  breakdown.hidden = journey.legs.length < 2
  if (selected.amount && via !== 'airport') {
    const airport = '市域机场线 ' + amount(selected.amount)
    const metro = '普通地铁 ' + amount(selected.current - selected.amount)
    const airportFirst = selected.from === trip.from || selected.to === trip.from
    breakdown.textContent = (airportFirst ? airport + ' ＋ ' + metro : metro + ' ＋ ' + airport) +
      ' · ' + station(via).name + '换乘'
  } else {
    breakdown.textContent = journey.legs.map((leg, i) =>
      (i ? station(leg.from).name + '换乘' : '') + lineName(leg.line)).join(' → ')
  }
}

function renderTicket(fare) {
  byId('ticket-title').textContent = fare.via === 'airport' ? '市域机场线 · 单程票价'
    : fare.via !== 'metro' ? '地铁与市域机场线 · 单程新票价' : '单程新票价'
  byId('current').textContent = fare.current
  byId('old').replaceChildren(String(fare.old), node('small', '元'))
  byId('change-label').textContent = fare.change < 0 ? '降价金额' : '涨价金额'
  byId('percent-label').textContent = fare.change < 0 ? '降幅' : '涨幅'
  byId('change').replaceChildren(signed(fare.change), node('small', '元'))
  byId('percent').textContent = format.format(Math.abs(fare.change) * 100 / fare.old) + '%'
  const status = byId('ticket-status')
  status.hidden = !fare.estimated
  status.textContent = (fare.oldEstimated && fare.currentEstimated ? '新旧票价' : fare.oldEstimated ? '原票价' : '新票价') + '为估算值'
}

function monthDifference(value) {
  if (value === 0) return '与调价前相同'
  return '比调价前' + (value > 0 ? '多付 ' : '少付 ') + format.format(Math.abs(value)) + ' 元'
}

function renderMonth() {
  const fare = selected
  const reverse = selectRoute(routes(trip.to, trip.from), fare.via)
  const airportFare = fare.amount === reverse.amount ? fare.amount : null
  const result = calculateCommute(fare.old, fare.current, days.valueAsNumber, airportFare)
  const { trips, options, best, currentCost, oldCost, savings, change, bestChange } = result
  byId('day-count').value = days.value
  days.style.setProperty('--progress', ((days.valueAsNumber - 1) / 30) * 100 + '%')
  byId('rides').textContent = trips
  byId('monthly-old').textContent = amount(oldCost)
  byId('monthly-new').textContent = amount(currentCost)
  byId('monthly-change').replaceChildren('计入满额优惠后，', node('b', monthDifference(change)))
  byId('before-discounts').textContent = '不计优惠，' + monthDifference(fare.change * trips)
  byId('before-discounts').hidden = change === fare.change * trips
  const hasSplit = airportFare !== null
  byId('recommend').hidden = !hasSplit
  byId('payment-options').hidden = !hasSplit
  byId('payment-options').parentElement.classList.toggle('card-only', !hasSplit)
  const estimate = fare.estimated ? '本行程含估算票价。' : ''
  if (!hasSplit) {
    byId('monthly-note').textContent = estimate + '往返行程缺少完整的分段收费记录，暂无法计算计次票抵扣金额。月费按同一张交通卡在一个自然月内往返估算，包含满额优惠。'
    return
  }
  const maxCost = Math.max(...options.map(option => option.total))
  byId('options').classList.toggle('includes-airport', Boolean(fare.amount))
  byId('options').replaceChildren(...options.map(option => {
    const row = node('div', undefined, 'option' + (option === best ? ' best' : ''))
    const label = node('span', option.label)
    const details = []
    if (option.detail) details.push(option.detail)
    if (option.rides && option.extraTrips) details.push('+ ' + option.extraTrips + ' 次单程')
    if (!details.length && option === best) details.push('最省钱')
    if (details.length) label.append(node('small', details.join(' ')))
    const track = node('div', undefined, 'track')
    const bar = node('i')
    bar.style.width = 100 * option.total / maxCost + '%'
    track.append(bar)
    row.append(label, track, node('b', amount(option.total)))
    return row
  }))
  const choice = best.label + (best.rides && best.extraTrips ? ' 加 ' + best.extraTrips + ' 次单程' : '') +
    (best.detail ? '（' + best.detail + '）' : '')
  const saved = savings ? '，比按次付费节省 ' + format.format(savings) + ' 元' : ''
  byId('recommend').replaceChildren(node('strong', choice + '最省钱'), '，每月 ' + format.format(best.total) + ' 元' + saved + '，' + monthDifference(bestChange) + '。')
  byId('monthly-note').textContent = estimate +
    '按同一张上海公共交通卡在一个自然月内乘车估算，包含满额优惠。' +
    (fare.amount ? '市域计次票每张 20 次，可续购。计次票未覆盖的区段按原价补付。' : '计次票用完后按次付费。') +
    '不计公交换乘、其他行程和跨月余票。'
}

let mapTarget = 'to'
let showChanges = true
const map = createMap(byId('map'), stations, id => {
  if (choose(mapTarget, id)) {
    const fare = selected
    if (mapPanel.classList.contains('expanded') || matchMedia('(max-width: 730px)').matches) {
      notify(station(trip.from).name + ' → ' + station(trip.to).name + '　' +
        (fare.currentEstimated ? '估算 ' : '') + amount(fare.current) + ' · ' + byId('total-time').textContent)
    }
  }
}, lines)

function renderMap() {
  const changes = {}
  const estimated = {}
  for (const stop of stations) {
    if (stop.id === trip.from) {
      changes[stop.id] = 0
      estimated[stop.id] = false
      continue
    }
    const fare = stop.id === trip.to ? selected : routes(trip.from, stop.id)[0]
    changes[stop.id] = fare.change
    estimated[stop.id] = fare.estimated
  }
  map.update({ ...trip, changes: showChanges ? changes : null, estimated })
  byId('show-change').setAttribute('aria-pressed', showChanges)
  byId('show-lines').setAttribute('aria-pressed', !showChanges)
  byId('legend').hidden = !showChanges
  byId('legend-other').hidden = !Object.values(changes).includes(null)
  byId('line-hint').hidden = showChanges
}

function renderTrip() {
  renderStop('from')
  renderStop('to')
  renderRoutes()
  renderTicket(selected)
  renderMap()
  renderMonth()
}

function setMapTarget(key) {
  mapTarget = key
  byId('map-target').querySelector('span').textContent = key === 'from' ? '起点' : '终点'
}

function choose(key, id, preference = 'metro') {
  if (trip[key === 'from' ? 'to' : 'from'] === id) {
    notify('起点站和终点站需要选择不同的车站')
    return false
  }
  trip[key] = id
  via = preference
  if (key === 'from') setMapTarget('to')
  renderTrip()
  return true
}

let editing
let lineFilter
const filters = byId('filters')
const results = byId('results')
const normalize = text => text.toLowerCase().replace(/[\s·]/g, '')
function pickerPreference(id) {
  if (lineFilter) return lineFilter === '机场' ? 'airport' : 'metro'
  const other = trip[editing === 'from' ? 'to' : 'from']
  if (via === 'airport' && airportStops.includes(id) && airportStops.includes(other)) return 'airport'
  return normalize(query.value).includes('机场线') ? 'airport' : 'metro'
}

function renderResults() {
  const other = trip[editing === 'from' ? 'to' : 'from']
  const text = normalize(query.value)
  const candidates = lineFilter
    ? Array.from(new Set(lines.find(line => line.id === lineFilter).paths.flat()), station)
    : stations
  const matches = candidates.filter(stop =>
    (normalize(stop.name) + '站').includes(text) || stop.pinyin.includes(text) || stop.initials.includes(text) ||
    airports.get(stop.id)?.includes(text) || (stop.lines.includes('机场') && '市域机场线'.includes(text)))
  if (text) {
    const score = stop => {
      const keys = [normalize(stop.name), stop.pinyin, stop.initials]
      if (keys.includes(text)) return 0
      return keys.some(key => key.startsWith(text)) ? 1 : 2
    }
    matches.sort((a, b) => score(a) - score(b))
  }
  byId('matches').textContent = matches.length
    ? matches.length + ' 座车站 · ' + (editing === 'from' ? '前往' + station(other).name : '从' + station(other).name + '出发')
    : '没有匹配的车站，请更换站名或线路'
  results.replaceChildren(...matches.map(stop => {
    const result = node('button', undefined, 'result')
    result.type = 'button'
    result.dataset.id = stop.id
    result.disabled = stop.id === other
    result.setAttribute('aria-current', trip[editing] === stop.id)
    const lineBadges = node('span', undefined, 'badges')
    lineBadges.append(...badges(stop.lines))
    const preview = node('span', undefined, 'fare')
    if (result.disabled) {
      preview.textContent = editing === 'from' ? '已选终点' : '已选起点'
    } else {
      const choices = editing === 'from' ? routes(stop.id, other) : routes(other, stop.id)
      const fare = selectRoute(choices, pickerPreference(stop.id))
      preview.append(node('b', (fare.currentEstimated ? '约 ' : '') + amount(fare.current)),
        fare.estimated ? '估算 ' : '', fare.change === 0 ? '不变' : signed(fare.change) + ' 元')
    }
    result.append(node('span', stop.name), lineBadges, preview)
    return result
  }))
  results.scrollTop = 0
}

function filterLine(id) {
  lineFilter = id
  for (const button of filters.children) button.setAttribute('aria-pressed', button.dataset.id === id)
  renderResults()
}

function openPicker(key) {
  editing = key
  query.value = ''
  byId('picker-title').textContent = key === 'from' ? '选择起点站' : '选择终点站'
  filterLine('')
  picker.showModal()
  query.focus()
}

for (const line of [{ id: '', color: 'transparent' }, ...lines]) {
  const button = node('button', line.id === '机场' ? lineName(line.id) : line.id || '全部')
  button.type = 'button'
  button.dataset.id = line.id
  button.setAttribute('aria-label', lineName(line.id))
  button.style.setProperty('--color', line.color)
  button.addEventListener('click', () => filterLine(line.id))
  filters.append(button)
}
query.addEventListener('input', renderResults)
query.addEventListener('keydown', event => {
  if (event.isComposing) return
  if (event.key === 'Escape') {
    event.preventDefault()
    picker.close()
    return
  }
  const first = results.querySelector('button:enabled')
  if (event.key === 'Enter' && query.value.trim()) {
    event.preventDefault()
    first?.click()
  }
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    first?.focus()
  }
})
results.addEventListener('keydown', event => {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
  event.preventDefault()
  const items = [...results.querySelectorAll('button:enabled')]
  const index = items.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)
  if (index < 0) query.focus()
  else items[index]?.focus()
})
results.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (button && choose(editing, button.dataset.id, pickerPreference(button.dataset.id))) {
    picker.close()
    map.reset()
  }
})
byId('from').onclick = () => openPicker('from')
byId('to').onclick = () => openPicker('to')
byId('airport').onclick = () => {
  trip.from = airportStops[0]
  trip.to = airportStops.at(-1)
  via = 'airport'
  setMapTarget('to')
  renderTrip()
  map.reset()
}
byId('swap-button').onclick = () => {
  const from = trip.from
  trip.from = trip.to
  trip.to = from
  renderTrip()
}
days.oninput = renderMonth
byId('share').onclick = async () => {
  await navigator.clipboard.writeText(tripLink(location.href, trip, days.value, via))
  notify('已复制行程链接，包含通勤天数')
}
byId('zoom-in').onclick = map.zoomIn
byId('zoom-out').onclick = map.zoomOut
byId('reset-view').onclick = () => map.reset()
byId('map-target').onclick = () => setMapTarget(mapTarget === 'from' ? 'to' : 'from')
byId('show-change').onclick = () => { showChanges = true; renderMap() }
byId('show-lines').onclick = () => { showChanges = false; renderMap() }
const expand = byId('expand-map')
expand.onclick = () => {
  const expanded = mapPanel.classList.toggle('expanded')
  expand.title = expanded ? '收起地图' : '展开地图'
  expand.setAttribute('aria-label', expand.title)
  expand.querySelector('use').setAttribute('href', expanded ? '#reduce' : '#expand')
  for (const el of document.querySelectorAll('.masthead, .journey, .ticket, .commute, footer')) el.inert = expanded
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && mapPanel.classList.contains('expanded')) expand.click()
})

for (const dialog of [picker, rules, itinerary]) {
  dialog.querySelector('.dismiss').onclick = () => dialog.close()
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
}
byId('duration').onclick = () => {
  itinerary.showModal()
  itinerary.querySelector('article').scrollTop = 0
}
byId('rules-button').onclick = () => {
  rules.showModal()
  rules.querySelector('article').scrollTop = 0
}
byId('sources-button').onclick = () => {
  rules.showModal()
  byId('sources').scrollIntoView({ block: 'start' })
}
for (const [index, km] of [4, 8, 12, 16, 23, 30, 40, 50, 65, 80, 95, 110, 125].entries()) {
  const row = byId('limits').insertRow()
  row.insertCell().textContent = index + 3 + ' 元'
  row.insertCell().textContent = 6 + 10 * index + ' 公里'
  row.insertCell().textContent = km + ' 公里'
}
byId('discount-info').textContent = '调价前后的月费按同一张上海公共交通卡估算。地铁和市域机场线合并累计，调价前从满 70 元的当次开始打九折，调价后按满 90 元的下一次开始打九折估算。即使单程价格不变，每月费用也可能变化。'
byId('pass-info').textContent = '普通地铁计次票有四种，35 次 190 元、45 次 210 元、60 次 270 元、90 次 390 元。市域计次票每张 20 次，按区间票价的七折计算，每次至少 3 元，用完可续购。站内换乘时两种计次票可以组合使用，各抵扣对应区段，购票金额和补扣费用不计入满额优惠。'
byId('source-info').textContent = '共收录 ' + stations.length + ' 座车站，其中市域机场线 ' + airportStops.length + ' 站。浦东南路和国家会展中心各有两座同名车站，请按线路选择。票价采用第三方整理的站间查询记录，机场线换乘按方向查询。缺少记录时，普通地铁按里程估算，合乘按计价区段估算。页面会标明估算项。地图按普通地铁优先显示各站涨价金额，已选择的终点按所选路线显示。示意图不按地理比例绘制。'
for (const [title, href] of [
  ['机场线换乘与站间票价', 'https://github.com/icewithcola/shmetro/blob/9142d10c1652b9068ac46ce15c38a98431abed98/fare/README.md'],
  ['列车时刻', 'https://github.com/icewithcola/shmetro/blob/9142d10c1652b9068ac46ce15c38a98431abed98/time/README.md'],
  ['调价前票价', 'https://github.com/Naptie/openmetro/blob/a25b71f8a1e815b3c37aaed82e5ad561a6544006/data/cn-shanghai/fares.json'],
  ['调价后票价', 'https://github.com/SteveTDX/shanghai-metro-fare-map/blob/d10baa2db78c72a61df8edb6b7c401b4dfa1a7d0/work/map_data.json'],
  ['车站和里程', 'https://github.com/cshiaa/shanghai-metro-commute-calculator/blob/88a69e72f8e5201b27ccdf14b6a1d5cf6e07442c/research/station-data-notes.md'],
]) {
  const link = node('a', title)
  link.href = href
  link.target = '_blank'
  link.rel = 'noopener'
  const sources = byId('source-links')
  if (sources.children.length) sources.append(' · ')
  sources.append(link)
}

renderTrip()
byId('loading').hidden = true
byId('workspace').hidden = false
