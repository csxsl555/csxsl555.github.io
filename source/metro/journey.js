// 同一班列车可以直达的各段分别计时，支线间需要重新候车。
function trainRides(lines, times) {
  const rides = new Map()
  for (const { id: line, paths } of lines) {
    for (const path of paths) {
      const loop = path[0] === path.at(-1)
      for (const direction of [path, path.slice().reverse()]) {
        const stops = loop ? direction.slice(1) : direction
        for (const [i, from] of stops.entries()) {
          if (!rides.has(from)) rides.set(from, [])
          const destinations = stops.slice(i + 1)
          if (loop) destinations.push(...stops.slice(0, i))
          const towards = loop ? destinations[0] : stops.at(-1)
          let previous = from
          let ride = 0
          for (const [j, to] of destinations.entries()) {
            const minutes = times.directionalMinutes[line][previous + '-' + to]
            if (!(minutes > 0)) throw new Error('缺少区间运行时间 ' + [line, previous, to].join(' / '))
            ride += minutes
            rides.get(from).push({ line, from, to, ride, count: j + 1, towards, loop })
            previous = to
          }
        }
      }
    }
  }
  return rides
}

export function createPlanner(lines, times) {
  const rides = trainRides(lines, times)
  const airportRides = new Map()
  const metroRides = new Map()
  for (const [from, choices] of rides) {
    metroRides.set(from, choices.filter(leg => leg.line !== '机场'))
    for (const leg of choices) {
      if (leg.line === '机场') airportRides.set(from + '-' + leg.to, leg)
    }
  }

  function board(ride, previous) {
    const { line, from } = ride
    const wait = times.headways[line] / 2
    let walk = 0
    let outside = false
    if (previous) {
      const pair = previous.line + '-' + line
      walk = previous.line === line ? 1 :
        times.transfers[from][pair]
      const lines = [previous.line, line]
      // 南京西路、长清路及部分跨线换乘要经过站外通道。
      outside = from === '040' || from === '193' ||
        (from === '016' && lines.includes('1')) || (from === '069' && lines.includes('14'))
      if (from === '032' && previous.line !== line) {
        // 虹桥 2 号航站楼仅两列车均往市区方向时同台换乘。
        const samePlatform = [previous, ride].every(leg => leg.towards === '059' || leg.towards === '300')
        if (samePlatform) walk = 1
        else outside = true
      }
    }
    if (!Number.isFinite(walk) || !Number.isFinite(wait)) throw new Error('缺少换乘或候车时间 ' + from)
    return { ...ride, wait, walk, outside }
  }

  // 按到达车站和线路保留最短时间，换乘耗时取决于上一条线路。
  function metroPaths(start) {
    const best = new Map()
    const reached = new Map()
    const queue = [{ at: start, elapsed: 0, legs: [] }]
    while (queue.length) {
      const current = queue.pop()
      const { at, elapsed, legs } = current
      if (current.key && current !== reached.get(current.key)) continue
      if (!best.has(at)) best.set(at, legs)
      const previous = legs.at(-1)
      for (const ride of metroRides.get(at)) {
        if (ride.to === start || ride.to === previous?.from) continue
        const key = ride.to + '/' + ride.line
        const known = reached.get(key)
        if (known && elapsed + ride.ride >= known.elapsed) continue
        const leg = board(ride, previous)
        const total = elapsed + leg.walk + leg.wait + leg.ride
        if (known && (known.elapsed < total || (known.elapsed === total && known.legs.length <= legs.length + 1))) continue
        const next = { key, at: ride.to, elapsed: total, legs: [...legs, leg] }
        reached.set(key, next)
        queue.push(next)
      }
      queue.sort((a, b) => b.elapsed - a.elapsed || b.legs.length - a.legs.length)
    }
    return best
  }

  const cache = new Map()
  function metro(from, to) {
    if (!cache.has(from)) {
      if (cache.size === 4) cache.delete(cache.keys().next().value)
      cache.set(from, metroPaths(from))
    }
    return cache.get(from).get(to)
  }

  return function plan(from, to, route) {
    let legs
    if (route.via === 'metro') {
      legs = metro(from, to)
    } else {
      const train = airportRides.get(route.from + '-' + route.to)
      if (route.via === 'airport') {
        legs = [board(train)]
      } else if (route.from === from) {
        const rest = metro(route.to, to)
        legs = [board(train), board(rest[0], train), ...rest.slice(1)]
      } else {
        const first = metro(from, route.from)
        legs = [...first, board(train, first.at(-1))]
      }
    }
    const sum = key => legs.reduce((total, leg) => total + leg[key], 0)
    const ride = sum('ride')
    const walk = sum('walk')
    const wait = sum('wait')
    return { legs, ride, wait, walk, total: ride + walk + wait }
  }
}
