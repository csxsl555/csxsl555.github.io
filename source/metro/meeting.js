function stay(from) {
  return {
    from, to: from,
    route: {
      via: 'same', old: 0, current: 0, change: 0,
      oldEstimated: false, currentEstimated: false, estimated: false,
    },
    journey: { legs: [], ride: 0, wait: 0, walk: 0, total: 0 },
    transfers: 0, estimated: false, outside: false,
  }
}

function faster(a, b) {
  return a.journey.total - b.journey.total || a.route.current - b.route.current || a.transfers - b.transfers
}

// 根据各人抵达时的线路判断会合前是否需要另约站厅或出口。
function separateHalls(id, trips) {
  const arrival = trip => trip.journey.legs.at(-1)
  const different = group => new Set(trips.map(trip => group(arrival(trip)?.line))).size > 1
  switch (id) {
    case '032': // 虹桥 2 号航站楼
      if (different(line => line === '机场')) return true
      return different(line => line) &&
        trips.some(trip => !['059', '300'].includes(arrival(trip)?.towards))
    case '059': return different(line => line === '机场')
    case '016': return different(line => line === '1')
    case '069': return different(line => line === '14')
    case '040':
    case '193': return different(line => line)
    default: return false
  }
}

function candidate(station, trips, mode) {
  const times = trips.map(trip => trip.journey.total)
  const average = times.reduce((sum, time) => sum + time, 0) / times.length
  const max = Math.max(...times)
  const min = Math.min(...times)
  const spread = max - min
  const score = mode === 'balanced' ? average + spread : mode === 'average' ? average : max
  return {
    station, trips, average, min, max, spread, score,
    totalFare: trips.reduce((sum, trip) => sum + trip.route.current, 0),
    estimated: trips.some(trip => trip.estimated),
    transfers: trips.reduce((sum, trip) => sum + trip.transfers, 0),
    outside: trips.some(trip => trip.outside),
    separateExits: separateHalls(station.id, trips),
  }
}

function compare(a, b) {
  return a.score - b.score || a.max - b.max || a.average - b.average ||
    a.transfers - b.transfers || a.totalFare - b.totalFare || Number(a.station.id) - Number(b.station.id)
}

export function createMeetingFinder(stations, routes, plan) {
  const stationIds = new Set(stations.map(station => station.id))
  const metroIds = new Set(stations.filter(station => station.lines.some(line => line !== '机场')).map(s => s.id))
  const cache = new Map()

  // 同一个起点连续查询全网，复用行程规划器已计算的地铁路径。
  function journeys(from) {
    if (cache.has(from)) return cache.get(from)
    const metro = []
    const all = []
    for (const { id: to } of stations) {
      let ordinary
      let fastest
      if (from === to) {
        ordinary = fastest = stay(from)
      } else {
        for (const route of routes(from, to)) {
          const journey = plan(from, to, route)
          const trip = {
            from, to, route, journey, transfers: journey.legs.length - 1,
            outside: journey.legs.some(leg => leg.outside), estimated: route.currentEstimated,
          }
          if (route.via === 'metro') ordinary = trip
          if (!fastest || faster(trip, fastest) < 0) fastest = trip
        }
      }
      metro.push(ordinary)
      all.push(fastest)
    }
    if (cache.size === 8) cache.delete(cache.keys().next().value)
    const result = { metro, all }
    cache.set(from, result)
    return result
  }

  return function findMeetings(origins, { mode = 'balanced', allowAirport = false, limit = stations.length } = {}) {
    if (!Array.isArray(origins) || origins.length < 2 || origins.length > 8) {
      throw new RangeError('请填写 2 至 8 位参与者的出发站')
    }
    if (!origins.every(id => stationIds.has(id))) throw new RangeError('出发站编号无效')
    if (!['balanced', 'average', 'max'].includes(mode)) throw new RangeError('排序方式无效')
    if (!Number.isInteger(limit) || limit < 1) throw new RangeError('推荐数量应为正整数')
    if (!allowAirport && origins.some(id => !metroIds.has(id))) return []

    const rows = origins.map(id => journeys(id)[allowAirport ? 'all' : 'metro'])
    const results = []
    for (const [i, station] of stations.entries()) {
      if (!allowAirport && !metroIds.has(station.id)) continue
      const trips = rows.map(row => row[i])
      results.push(candidate(station, trips, mode))
    }
    return results.sort(compare).slice(0, limit)
  }
}
