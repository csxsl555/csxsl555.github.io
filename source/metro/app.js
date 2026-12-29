import { calculateCommute } from './commute.js'
import { createMap } from './map.js'

const byId = id => document.getElementById(id)
const query = byId('query')
const picker = byId('picker')
const days = byId('days')
const rules = byId('rules')
const mapPanel = byId('map-panel')
const params = new URLSearchParams(location.search)

async function readData(name) {
  const response = await fetch('./' + name + '.json')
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

const [stations, lines, fares] = await Promise.all(['stations', 'lines', 'fares'].map(readData))
const stationIndex = new Map(stations.map((station, i) => [station.id, i]))
const lineColors = new Map(lines.map(line => [line.id, line.color]))
const station = id => stations[stationIndex.get(id)]
const defaultFrom = stations.find(s => s.name === '虹桥火车站').id
const defaultTo = stations.find(s => s.name === '南京东路').id
const trip = { from: defaultFrom, to: defaultTo }
if (stationIndex.has(params.get('from')) && stationIndex.has(params.get('to')) && params.get('from') !== params.get('to')) {
  trip.from = params.get('from')
  trip.to = params.get('to')
}
const count = Number(params.get('days'))
if (Number.isInteger(count) && count >= 1 && count <= 31) days.value = count

function price(from, to) {
  const i = stationIndex.get(from)
  const j = stationIndex.get(to)
  const old = fares.old[i][j]
  const current = fares.current[i][j]
  const oldEstimated = fares.oldEstimated[i][j]
  const currentEstimated = fares.currentEstimated[i][j]
  return { old, current, oldEstimated, currentEstimated, estimated: oldEstimated || currentEstimated, change: current - old }
}

function badges(ids) {
  return ids.map(id => {
    const label = node('span', id, 'badge')
    label.style.backgroundColor = lineColors.get(id)
    if (['2', '3', '7', '8', '9', '10', '13', '15', '16', '17', '18'].includes(id)) label.style.color = '#142343'
    label.title = id === '浦江' ? '浦江线' : id + ' 号线'
    label.setAttribute('aria-label', label.title)
    return label
  })
}

function renderStop(key) {
  const button = byId(key)
  const stop = station(trip[key])
  const label = button.querySelector('.stop-name')
  label.textContent = stop.name
  label.classList.toggle('long', stop.name.length > 7)
  button.querySelector('.badges').replaceChildren(...badges(stop.lines))
}

const format = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 })
const amount = value => '¥' + format.format(value)
const signed = value => (value > 0 ? '+' : '') + format.format(value)

function renderTicket(fare) {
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
  const fare = price(trip.from, trip.to)
  const result = calculateCommute(fare.old, fare.current, days.valueAsNumber)
  const { trips, options, best, currentCost, oldCost, savings, change, bestChange } = result
  byId('day-count').value = days.value
  days.style.setProperty('--progress', ((days.valueAsNumber - 1) / 30) * 100 + '%')
  byId('rides').textContent = trips
  byId('monthly-old').textContent = amount(oldCost)
  byId('monthly-new').textContent = amount(currentCost)
  byId('monthly-change').replaceChildren('计入满额优惠后，', node('b', monthDifference(change)))
  byId('before-discounts').textContent = '不计优惠，' + monthDifference(fare.change * trips)
  byId('before-discounts').hidden = change === fare.change * trips
  const maxCost = Math.max(...options.map(option => option.total))
  byId('options').replaceChildren(...options.map(option => {
    const row = node('div', undefined, 'option' + (option === best ? ' best' : ''))
    const label = node('span', option.label)
    if (option.rides && option.extraTrips) {
      label.append(node('small', '+ ' + option.extraTrips + ' 次单程'))
    } else if (option === best) {
      label.append(node('small', '最省钱'))
    }
    const track = node('div', undefined, 'track')
    const bar = node('i')
    bar.style.width = 100 * option.total / maxCost + '%'
    track.append(bar)
    row.append(label, track, node('b', amount(option.total)))
    return row
  }))
  const choice = best.label + (best.rides && best.extraTrips ? '加 ' + best.extraTrips + ' 次单程' : '')
  const saved = savings ? '，比按次付费节省 ' + format.format(savings) + ' 元' : ''
  byId('recommend').replaceChildren(node('strong', choice + '最省钱'), '，每月 ' + format.format(best.total) + ' 元' + saved + '，' + monthDifference(bestChange) + '。')
  byId('monthly-note').textContent = (fare.estimated ? '本行程含估算票价。' : '') +
    '按同一张上海公共交通卡在一个自然月内乘车估算，包含满额优惠。计次票用完后按次付费，不计公交换乘、其他行程和跨月余票。'
}

let mapTarget = 'to'
let showChanges = true
const map = createMap(byId('map'), stations, id => {
  if (choose(mapTarget, id)) {
    const fare = price(trip.from, trip.to)
    if (mapPanel.classList.contains('expanded') || matchMedia('(max-width: 730px)').matches) {
      notify(station(trip.from).name + ' → ' + station(trip.to).name + '　' +
        (fare.estimated ? '估算 ' : '') + amount(fare.current) + '（' + (fare.change ? signed(fare.change) + ' 元' : '不变') + '）')
    }
  }
}, lines)

function renderMap() {
  const changes = {}
  const estimated = {}
  for (const stop of stations) {
    const fare = price(trip.from, stop.id)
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
  renderTicket(price(trip.from, trip.to))
  renderMap()
  renderMonth()
}

function setMapTarget(key) {
  mapTarget = key
  byId('map-target').querySelector('span').textContent = key === 'from' ? '起点' : '终点'
}

function choose(key, id) {
  if (trip[key === 'from' ? 'to' : 'from'] === id) {
    notify('起点站和终点站需要选择不同的车站')
    return false
  }
  trip[key] = id
  if (key === 'from') setMapTarget('to')
  renderTrip()
  return true
}

let editing
let lineFilter
const filters = byId('filters')
const results = byId('results')
const normalize = text => text.toLowerCase().replace(/[\s·]/g, '')

function renderResults() {
  const other = trip[editing === 'from' ? 'to' : 'from']
  const text = normalize(query.value)
  const candidates = lineFilter
    ? Array.from(new Set(lines.find(line => line.id === lineFilter).paths.flat()), station)
    : stations
  const matches = candidates.filter(stop =>
    (normalize(stop.name) + '站').includes(text) || stop.pinyin.includes(text) || stop.initials.includes(text))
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
    const routes = node('span', undefined, 'badges')
    routes.append(...badges(stop.lines))
    const preview = node('span', undefined, 'fare')
    if (result.disabled) {
      preview.textContent = editing === 'from' ? '已选终点' : '已选起点'
    } else {
      const fare = price(stop.id, other)
      preview.append(node('b', amount(fare.current)), fare.estimated ? '估算 ' : '',
        fare.change === 0 ? '不变' : signed(fare.change) + ' 元')
    }
    result.append(node('span', stop.name), routes, preview)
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
  const button = node('button', line.id || '全部')
  button.type = 'button'
  button.dataset.id = line.id
  button.setAttribute('aria-label', line.id === '浦江' ? '浦江线' : line.id ? line.id + ' 号线' : '全部线路')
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
  if (button && choose(editing, button.dataset.id)) {
    picker.close()
    map.reset()
  }
})
byId('from').onclick = () => openPicker('from')
byId('to').onclick = () => openPicker('to')
byId('swap-button').onclick = () => {
  const from = trip.from
  trip.from = trip.to
  trip.to = from
  renderTrip()
}
days.oninput = renderMonth
byId('share').onclick = async () => {
  const url = new URL(location.href)
  url.search = new URLSearchParams({ ...trip, days: days.value })
  await navigator.clipboard.writeText(url.href)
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

for (const dialog of [picker, rules]) {
  dialog.querySelector('.dismiss').onclick = () => dialog.close()
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return
    const box = dialog.getBoundingClientRect()
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close()
  })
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
byId('discount-info').textContent = '每月从零开始累计交通卡消费。调价前从满 70 元的当次开始打九折，调价后按满 90 元的下一次开始打九折估算。'
byId('pass-info').textContent = '计次票有四种，35 次 190 元、45 次 210 元、60 次 270 元、90 次 390 元。有效期为激活当天及之后 30 个自然日。每种方案按购买一张票、用完后使用交通卡计算，购票金额不计入满额优惠。'
byId('source-info').textContent = '调价时的 1 至 18 号线和浦江线共 415 座车站。浦东南路和国家会展中心各有两座同名车站，请按线路选择。85,905 组行程中，84,366 组有第三方整理的上海地铁新旧票价记录。其余 1,539 组按最短行程的里程估算缺少的票价，页面会标明估算项。地图颜色包含估算数据，示意图不按地理比例绘制。'
for (const [title, href] of [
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
