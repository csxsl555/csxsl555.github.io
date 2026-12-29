const serviceDays = new Set(['weekday', 'friday', 'saturday'])
const airportTransfers = new Set(['241', '513'])
const branchJunctions = new Map([['5', '121'], ['10', '271'], ['11', '331']])

export function formatTrainTime(minutes) {
  const hours = Math.floor(minutes / 60) % 24
  const pad = n => String(n).padStart(2, '0')
  return (minutes >= 1440 ? '次日 ' : '') + pad(hours) + ':' + pad(minutes % 60)
}

function directionAt(service, index) {
  if (!service.loop) return service.direction
  return service.direction + (index >= service.loop ? ' · 终到宜山路' : ' · 全程')
}

// 仅列本站可上车的班次，同一列车在多张方向表中出现时保留完整的运行区段。
export function stationDepartures(timetable, station, day) {
  if (!serviceDays.has(day)) throw new RangeError('请指定运营日')
  const board = new Map()
  for (const service of timetable.services) {
    if (service.day !== 'weekday' && service.day !== day) continue
    const { line, stops, times, join } = service
    for (let i = 0; i < stops.length - 1; i++) {
      if (stops[i] !== station || (join && i >= join)) continue
      const key = [line, stops[i + 1], times[i]].join('/')
      const count = stops.length - 1 - i
      if (board.get(key)?.count >= count) continue
      board.set(key, {
        line, direction: directionAt(service, i), count, depart: times[i], extended: Boolean(service.extension),
      })
    }
  }
  return [...board.values()].sort((a, b) => a.depart - b.depart)
}

function arrivalsByStation(services) {
  const arrivals = new Map()
  for (const service of services) {
    for (let j = 1; j < service.stops.length; j++) {
      const stop = service.stops[j]
      if (!arrivals.has(stop)) arrivals.set(stop, [])
      arrivals.get(stop).push({ service, j })
    }
  }
  return arrivals
}

function transfer(times, stop, service, next) {
  if (!next) return { walk: 0, outside: false }
  const a = service.line
  const b = next.line
  if (a === b) {
    if (branchJunctions.get(a) !== stop) return null
    return { walk: 1, outside: false }
  }
  const pair = [a, b]
  if (pair.includes('机场') && !airportTransfers.has(stop)) return null
  let outside = stop === '040' || stop === '193' ||
    (stop === '016' && pair.includes('1')) || (stop === '069' && pair.includes('14'))
  if (stop === '032') {
    const inbound = id => id === '059' || id === '051' || id === '300' || id === '294'
    if (inbound(service.stops.at(-1)) && inbound(next.towards)) return { walk: 1, outside: false }
    outside = true
  }
  const walk = times.transfers[stop][a + '-' + b]
  if (!Number.isFinite(walk)) throw new Error('缺少换乘时间 ' + [stop, a, b].join(' / '))
  return { walk, outside }
}

// 先核对公布的末班车。若无法衔接，则按夜间参考间隔倒推较早的班次。
function earlierTrain(service, arrival, latest) {
  if (arrival <= latest) return 0
  const interval = service.extension || service.line === '机场' ? 15
    : branchJunctions.has(service.line) ? 12 : 10
  return Math.ceil((arrival - latest) / interval) * interval
}

function compare(a, b) {
  return b.depart - a.depart || a.estimatedCount - b.estimatedCount ||
    a.legs.length - b.legs.length || a.arrive - b.arrive
}

function journey(legs) {
  const depart = legs[0].depart
  const arrive = legs.at(-1).arrive
  const sum = key => legs.reduce((total, leg) => total + leg[key], 0)
  return {
    depart, arrive, total: arrive - depart, legs,
    ride: sum('ride'), walk: sum('walk'), wait: sum('wait'),
    estimated: legs.some(leg => leg.estimated),
  }
}

export function createLastTrainPlanner(lastTrains, times) {
  const arrivals = arrivalsByStation(lastTrains.services)
  return function plan(from, to, { day = 'weekday', buffer = 3, mode = 'all' } = {}) {
    if (!serviceDays.has(day)) throw new RangeError('请指定运营日')
    if (!['all', 'metro', 'airport'].includes(mode)) throw new RangeError('请指定乘车方式')
    if (!Number.isInteger(buffer) || buffer < 0) throw new RangeError('换乘预留时间须为非负整数')
    if (from === to || !arrivals.has(from) || !arrivals.has(to)) return null

    // 从终点逆向搜索。不同线路、方向和机场线使用情况会影响上游的换乘条件。
    const best = new Map()
    const queue = [{
      at: to, depart: Infinity, estimatedCount: 0, airport: false,
      legs: [], visited: new Set([to]),
    }]
    while (queue.length) {
      const current = queue.pop()
      if (current.key && best.get(current.key) !== current) continue
      if (current.at === from) {
        if (mode !== 'airport' || current.airport) return journey(current.legs)
        continue
      }
      const next = current.legs[0]
      for (const { service, j } of arrivals.get(current.at)) {
        const { line, stops, times: clock, loop, extension } = service
        if (service.day !== 'weekday' && service.day !== day) continue
        if (line === '机场' && (mode === 'metro' || current.airport)) continue
        const change = transfer(times, current.at, service, next)
        if (!change) continue
        const latest = current.depart - change.walk - buffer
        // 4 号线全程车到达宜山路和再次发车使用各自的时刻。
        const arrival = j === loop ? service.loopArrival : clock[j]
        const shift = earlierTrain(service, arrival, latest)
        if (extension && shift >= extension) continue
        const arrive = arrival - shift
        const onward = next ? [{
          ...next, ...change, wait: current.depart - arrive - change.walk,
        }, ...current.legs.slice(1)] : []
        const airport = current.airport || line === '机场'
        for (let i = j - 1; i >= 0; i--) {
          if (current.visited.has(stops[i]) || (loop && j - i >= loop)) break
          if (service.join && i >= service.join) continue
          const depart = clock[i] - shift
          const key = [stops[i], line, stops[i + 1], airport].join('/')
          const known = best.get(key)
          if (known && known.depart > depart) continue
          const estimated = shift > 0 || Boolean(service.join && j >= service.join)
          const leg = {
            line, from: stops[i], to: stops[j], towards: stops.at(-1),
            direction: directionAt(service, i),
            count: j - i, stops: stops.slice(i, j + 1),
            depart, arrive, ride: arrive - depart, walk: 0, wait: 0, outside: false,
            estimated, estimatedDeparture: shift > 0, extended: Boolean(extension),
          }
          const candidate = {
            at: stops[i], depart, arrive: current.arrive ?? arrive, key, airport,
            legs: [leg, ...onward], estimatedCount: current.estimatedCount + Number(estimated),
          }
          if (known && compare(known, candidate) <= 0) continue
          candidate.visited = new Set([...current.visited, ...leg.stops])
          best.set(key, candidate)
          queue.push(candidate)
        }
      }
      queue.sort((a, b) => compare(b, a))
    }
    return null
  }
}
