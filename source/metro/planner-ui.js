import { createMap } from './map.js?v=5'

export const el = id => document.getElementById(id)
export const params = new URLSearchParams(location.search)
export const lineName = id => id === '机场' ? '市域机场线' : id === '浦江' ? '浦江线' : id + ' 号线'
export const minutes = value => Math.round(value) + ' 分钟'

export function node(tag, text, className) {
  const element = document.createElement(tag)
  if (text !== undefined) element.textContent = text
  if (className) element.className = className
  return element
}

export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.classList.add('icon')
  svg.setAttribute('aria-hidden', true)
  const use = document.createElementNS(svg.namespaceURI, 'use')
  use.setAttribute('href', '../planner-icons.svg#' + name)
  svg.append(use)
  return svg
}

export function iconButton(name, label, click) {
  const button = node('button', undefined, 'icon-button')
  button.type = 'button'
  button.title = label
  button.setAttribute('aria-label', label)
  button.append(icon(name))
  button.onclick = click
  return button
}

export async function readData(name) {
  const response = await fetch(new URL('./' + name + '.json?v=5', import.meta.url))
  if (!response.ok) throw new Error('读取 ' + name + ' 失败，HTTP ' + response.status)
  return response.json()
}

let noticeTimer
export function notify(message) {
  clearTimeout(noticeTimer)
  el('notice').textContent = message
  el('notice').hidden = false
  noticeTimer = setTimeout(() => { el('notice').hidden = true }, 3200)
}

export function selectGroup(id, value) {
  for (const button of el(id).querySelectorAll('button')) {
    button.setAttribute('aria-pressed', button.dataset.value === value)
  }
}

export function setupShare(getParams) {
  function currentLink() {
    const link = new URL(location.href)
    link.search = new URLSearchParams(getParams())
    link.hash = ''
    return link.href
  }
  el('share').onclick = async () => {
    await navigator.clipboard.writeText(currentLink())
    notify('已复制行程链接')
  }
  // 从票价或返程页面返回时保留当前选择。
  el('workspace').addEventListener('click', event => {
    if (event.target.closest('a[href]')) history.replaceState(null, '', currentLink())
  })
}

export function setupStations(stations, lines) {
  const byId = new Map(stations.map(stop => [stop.id, stop]))
  const station = id => byId.get(id)
  const colors = new Map(lines.map(line => [line.id, line.color]))
  function badges(ids) {
    const badges = node('span', undefined, 'badges')
    for (const id of ids) {
      const tag = node('span', id, 'badge')
      tag.style.background = colors.get(id)
      if (['2', '3', '7', '8', '9', '10', '13', '15', '16', '17', '18'].includes(id)) tag.style.color = '#142343'
      tag.title = lineName(id)
      tag.setAttribute('aria-label', tag.title)
      badges.append(tag)
    }
    return badges
  }

  const dialog = node('dialog')
  dialog.id = 'picker'
  dialog.setAttribute('aria-labelledby', 'picker-title')
  dialog.innerHTML = `
    <div class="dialog-head"><h2 id="picker-title"></h2></div>
    <div class="picker-body">
      <label class="search"><input id="query" type="search" placeholder="输入站名、拼音或首字母" autocomplete="off" aria-label="搜索车站" autofocus></label>
      <div id="filters" role="group" aria-label="按线路选站"></div>
      <div id="matches" role="status"></div>
    </div>
    <div id="results"></div>`
  document.body.append(dialog)
  dialog.querySelector('.search').prepend(icon('search'))
  for (const item of document.querySelectorAll('dialog')) {
    item.querySelector('.dialog-head').append(iconButton('close', '关闭', () => item.close()))
    item.addEventListener('click', event => {
      if (event.target !== item) return
      const box = item.getBoundingClientRect()
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) item.close()
    })
  }
  el('rules-button').onclick = () => {
    el('rules').showModal()
    el('rules').querySelector('article').scrollTop = 0
  }
  const normalize = text => text.toLowerCase().replace(/[\s·]/g, '')
  const query = el('query')
  const results = el('results')
  const filters = el('filters')
  const searchKeys = new Map(stations.map(stop => {
    const keys = [normalize(stop.name), stop.name + '站', stop.pinyin, stop.initials]
    if (stop.lines.includes('机场')) keys.push('市域机场线')
    if (stop.name === '虹桥2号航站楼') keys.push('虹桥机场')
    if (stop.name === '浦东1号2号航站楼') keys.push('浦东机场')
    return [stop.id, keys]
  }))
  let selection, filter
  function render() {
    const text = normalize(query.value)
    const candidates = filter ? [...new Set(filter.paths.flat())].map(station) : stations
    const matches = candidates.filter(stop => searchKeys.get(stop.id).some(key => key.includes(text)))
    if (text) {
      const score = stop => {
        const keys = searchKeys.get(stop.id)
        if (keys.includes(text)) return 0
        return keys.some(key => key.startsWith(text)) ? 1 : 2
      }
      matches.sort((a, b) => score(a) - score(b))
    }
    el('matches').textContent = matches.length ? matches.length + ' 座车站' : '没有匹配的车站，请更换站名或线路'
    results.replaceChildren(...matches.map(stop => {
      const row = node('button', undefined, 'result')
      row.type = 'button'
      row.dataset.id = stop.id
      row.disabled = selection.disabled?.(stop) ?? false
      row.setAttribute('aria-current', stop.id === selection.current)
      row.append(node('span', stop.name), badges(stop.lines))
      if (stop.id === selection.current) row.append(node('small', '已选', 'fare'))
      return row
    }))
    results.scrollTop = 0
  }
  function setFilter(line) {
    filter = line
    for (const button of filters.children) button.setAttribute('aria-pressed', button.dataset.id === (line?.id ?? ''))
    render()
  }
  for (const line of [null, ...lines]) {
    const button = node('button', !line ? '全部' : line.id === '机场' ? lineName(line.id) : line.id)
    button.type = 'button'
    button.dataset.id = line?.id ?? ''
    button.setAttribute('aria-label', line ? lineName(line.id) : '全部线路')
    button.style.setProperty('--color', line?.color ?? 'transparent')
    button.onclick = () => setFilter(line)
    filters.append(button)
  }
  results.onclick = event => {
    const button = event.target.closest('button:enabled')
    if (!button) return
    dialog.close()
    selection.choose(button.dataset.id)
  }
  query.oninput = render
  query.onkeydown = event => {
    if (event.isComposing) return
    if (event.key === 'Enter' && query.value.trim()) {
      event.preventDefault()
      results.querySelector('button:enabled')?.click()
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      results.querySelector('button:enabled')?.focus()
    }
  }
  results.onkeydown = event => {
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    const rows = [...results.querySelectorAll('button:enabled')]
    const next = rows.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)
    if (next < 0) query.focus()
    else rows[next]?.focus()
  }
  function pick(options) {
    selection = options
    el('picker-title').textContent = options.title
    query.value = ''
    setFilter(null)
    dialog.showModal()
    query.focus()
  }
  return { station, badges, pick }
}

export function setupMap(stations, lines, choose) {
  const panel = el('map-panel')
  const map = createMap(el('map'), stations, choose, lines)
  const zoom = node('div', undefined, 'zoom')
  zoom.append(iconButton('plus', '放大', map.zoomIn), iconButton('minus', '缩小', map.zoomOut),
    iconButton('locate', '复位地图', () => map.reset()))
  panel.querySelector('.map-area').append(zoom)
  const expand = iconButton('expand', '展开地图', () => {
    const full = panel.classList.toggle('expanded')
    expand.title = full ? '收起地图' : '展开地图'
    expand.setAttribute('aria-label', expand.title)
    expand.replaceChildren(icon(full ? 'reduce' : 'expand'))
    for (const sibling of document.querySelectorAll('.masthead, .planner-grid > :not(.map-panel), footer')) sibling.inert = full
  })
  panel.querySelector('.map-head').append(expand)
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && panel.classList.contains('expanded')) expand.click()
  })
  return map
}

export function showPage() {
  el('loading').hidden = true
  el('workspace').hidden = false
}
