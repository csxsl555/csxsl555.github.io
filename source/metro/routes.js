function compare(fare) {
  return {
    ...fare,
    change: fare.current - fare.old,
    estimated: fare.oldEstimated || fare.currentEstimated,
  }
}

export function createRoutes(stations, fares) {
  const index = new Map(stations.map((stop, i) => [stop.id, i]))
  const hasMetro = stations.map(stop => stop.lines.some(line => line !== '机场'))

  return function routes(from, to) {
    const i = index.get(from)
    const j = index.get(to)
    const options = []
    if (hasMetro[i] && hasMetro[j]) {
      options.push(compare({
        via: 'metro',
        old: fares.old[i][j],
        current: fares.current[i][j],
        oldEstimated: fares.oldEstimated[i][j],
        currentEstimated: fares.currentEstimated[i][j],
      }))
    }

    // 票价表按车站编号从小到大保存一份，换乘站在往返两个方向保持一致。
    const airport = fares.airport[[from, to].sort().join('-')] ?? []
    for (const fare of airport) {
      const transfer = [fare.from, fare.to].find(id => id !== from && id !== to)
      options.push(compare({ ...fare, via: transfer ?? 'airport' }))
    }
    return options
  }
}

export function selectRoute(options, via) {
  if (via === 'airport') return options.find(route => route.amount) ?? options[0]
  return options.find(route => route.via === via) ?? options[0]
}

export function tripLink(page, trip, days, via) {
  const url = new URL(page)
  url.search = new URLSearchParams({ ...trip, days })
  if (via !== 'metro') url.searchParams.set('via', via)
  return url.href
}
