import json
from bisect import bisect_left
from decimal import Decimal
from itertools import combinations, permutations
from pathlib import Path

import networkx as nx
from pypinyin import lazy_pinyin


ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "node_modules" / ".cache" / "metro-prices"
TARGET = ROOT / "source" / "metro"
PRONUNCIATIONS = {
    "银都路": ["yin", "du", "lu"],
    "闵行开发区": ["min", "hang", "kai", "fa", "qu"],
    "刘行": ["liu", "hang"],
    "长清路": ["chang", "qing", "lu"],
    "七莘路": ["qi", "xin", "lu"],
    "虹莘路": ["hong", "xin", "lu"],
    "长风公园": ["chang", "feng", "gong", "yuan"],
}
AIRPORT_STOPS = (
    "虹桥2号航站楼", "中春路", "景洪路", "三林南", "康桥东", "上海国际旅游度假区", "浦东1号2号航站楼",
)
# 机场线独立乘坐的站间票价，按上述车站顺序列出每站至后续各站的金额。
AIRPORT_FARES = (
    (4, 9, 11, 17, 20, 26),
    (7, 9, 14, 17, 24),
    (4, 8, 11, 17),
    (6, 9, 15),
    (4, 10),
    (7,),
)


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


def read(name):
    return json.loads((CACHE / f"{name}.json").read_text(encoding="utf-8"))


def station_record(station):
    name = station["name"]
    syllables = PRONUNCIATIONS[name] if name in PRONUNCIATIONS else lazy_pinyin(name.replace("·", ""))
    return {
        "id": station["id"].removeprefix("S"),
        "name": name,
        "lines": ["浦江" if line == "PJ" else line for line in station["lines"]],
        "lng": station["lng"],
        "lat": station["lat"],
        "pinyin": "".join(syllables),
        "initials": "".join(word[0] for word in syllables),
    }


def build_network(network, current):
    stations = [station_record(s) for s in network["stations"]]
    by_line = {(s["name"], line): s["id"] for s in stations for line in s["lines"]}
    assert len(stations) == len({s["id"] for s in stations}) == 415
    lengths = {
        ("浦江" if e["line"] == "PJ" else e["line"], frozenset((e["a"][1:], e["b"][1:]))): round(e["km"] * 1000)
        for e in network["edges"]
    }
    graph = nx.Graph()
    lines = []
    used = set()
    for line in current["lines"]:
        if line["id"] == "51":
            continue
        number = "浦江" if line["id"] == "41" else line["id"]
        paths = []
        for indices in line["paths"]:
            ids = [by_line[current["stations"][i]["n"], number] for i in indices]
            if line["loop"]:
                ids.append(ids[0])
            paths.append(ids)
            for a, b in zip(ids, ids[1:]):
                edge = number, frozenset((a, b))
                meters = lengths[edge]
                used.add(edge)
                if not graph.has_edge(a, b) or meters < graph[a][b]["meters"]:
                    graph.add_edge(a, b, meters=meters)
        lines.append({"id": number, "color": line["color"], "paths": paths})
    assert used == set(lengths)
    assert len(lines) == 19 and len(graph) == len(stations) and nx.is_connected(graph)
    return stations, lines, graph


def old_price(meters):
    return 3 + (max(0, meters - 6000) + 9999) // 10000


def new_price(meters):
    if meters > 50000:
        return 10 + (meters - 50000 + 14999) // 15000
    return 3 + bisect_left((4000, 8000, 12000, 16000, 23000, 30000, 40000, 50000), meters)


def fare_sources(stations, current, urban):
    old = read("old")
    names = {s["id"]: s["name"] for s in read("names")["records"]}
    old_index = {
        names[key]: i for i, key in enumerate(old["station_ids"])
        if key != "cn-shanghai-south-pudong-road-14"
    }
    new_index = {s["n"]: i for i, s in enumerate(current["stations"])}
    estimates = {frozenset(pair) for pair in current["estimated"]}
    # 两组同名站在票价表中都只提供了 2 号线的有效记录。
    distinct = {s["id"] for s in stations if s["name"] in ("国家会展中心", "浦东南路") and "2" not in s["lines"]}
    assert len(distinct) == 2

    def lookup(origin, destination):
        if distinct.intersection((origin["id"], destination["id"])):
            return None, None
        a, b = old_index[origin["name"]], old_index[destination["name"]]
        before = old["fares"][a][b]
        assert before == old["fares"][b][a]
        a, b = new_index[origin["name"]], new_index[destination["name"]]
        after = None
        if frozenset((a, b)) not in estimates:
            after = int(current["fare"][a][b], 36)
            assert after == int(current["fare"][b][a], 36)
        if destination["lines"] != ["机场"]:
            recorded = urban[origin["name"], destination["name"]]
            assert recorded == urban[destination["name"], origin["name"]]
            assert after is None or after == recorded
            after = recorded
        return before, after

    return lookup, distinct


def build_fares(stations, graph, lookup):
    matrix = {
        key: [[value] * len(stations) for _ in stations]
        for key, value in (("old", 0), ("current", 0), ("oldEstimated", False), ("currentEstimated", False))
    }
    distances = dict(nx.all_pairs_dijkstra_path_length(graph, weight="meters"))
    for i, j in combinations(range(len(stations)), 2):
        origin, destination = stations[i], stations[j]
        meters = distances[origin["id"]][destination["id"]]
        before, after = lookup(origin, destination)
        for key, value, estimate in (("old", before, old_price), ("current", after, new_price)):
            price = estimate(meters) if value is None else value
            assert 3 <= price <= 15
            matrix[key][i][j] = matrix[key][j][i] = price
            flagged = matrix[f"{key}Estimated"]
            flagged[i][j] = flagged[j][i] = value is None
    return matrix


def archive_amount(trip):
    amount = Decimal(trip["fare"])
    assert amount == int(amount) and amount > 0 and trip["minutes"] > 0
    return int(amount)


def archive_trips():
    trips = read("trips")
    assert len(trips) == 175980
    for name in ("国家会展中心", "浦东南路"):
        departures = [r for r in trips if r["from"] == name]
        assert len(departures) == 419 and all(r["path"].startswith("2号线" + name) for r in departures)
    urban = {(r["from"], r["to"]): archive_amount(r) for r in trips if r["lineType"] == "URBAN"}
    assert len(urban) == 413 * 412
    airport = {
        (r["from"], r["to"]): r for r in trips
        if r["lineType"] in ("MIXED", "SUBURBAN") and "市域机场线" in r["path"]
    }
    # 普通地铁同名站的部分推荐路线也经过机场线，核对相同方向的市域站记录。
    through = [r for r in trips if r["lineType"] == "URBAN" and "市域机场线" in r["path"]]
    assert len(through) == 38
    for trip in through:
        pair = tuple(name + "(市域)" if name in AIRPORT_STOPS else name for name in (trip["from"], trip["to"]))
        assert all(trip[key] == airport[pair][key] for key in ("fare", "minutes", "path"))
    return urban, airport


def transfer_stop(trip, stations, interchanges, endpoint, outbound):
    assert trip["lineType"] == "MIXED"
    matches = []
    for stop in interchanges:
        name = stations[stop]["name"]
        if outbound:
            marker = f"至{name}， 换乘市域机场线"
        else:
            marker = f"市域机场线{stations[endpoint]['name']}至{name}，"
        if marker in trip["path"]:
            matches.append(stop)
    via, = matches
    return via


def matching_fare(total, metro_prices, segment, interchanges, endpoint):
    # 查询系统按站间总价收费，推荐的乘车路线与总价对应的区间可以不同。
    if endpoint in interchanges:
        assert total == metro_prices[endpoint]
        return endpoint
    charge, = (
        stop for stop in interchanges
        if total == metro_prices[stop] + segment[stop, endpoint]
    )
    return charge


def add_airport(stations, lines, fares, current, lookup, distinct, trips):
    line = next(line for line in current["lines"] if line["id"] == "51")
    assert tuple(current["stations"][i]["n"] for i in line["paths"][0]) == AIRPORT_STOPS
    original_count = len(stations)
    locations = {s["name"]: s["location"] for s in read("names")["records"] if s["name"] in AIRPORT_STOPS}
    for s in stations:
        if s["name"] in AIRPORT_STOPS:
            s["lines"].append("机场")
    for i, name in enumerate(AIRPORT_STOPS[3:6], 601):
        location = locations[name]
        station = station_record({
            "name": name, "id": str(i), "lines": ["机场"], "lat": location["lat"], "lng": location["lon"],
        })
        station["crs"] = location["crs"]
        stations.append(station)

    by_name = {s["name"]: i for i, s in enumerate(stations)}
    stops = [by_name[name] for name in AIRPORT_STOPS]
    hongqiao, zhongchun, jinghong, sanlin, kangqiao, resort, _ = stops
    airport_names = {i: stations[i]["name"] + ("(市域)" if i < original_count else "") for i in stops}
    ids = [s["id"] for s in stations]
    lines.append({"id": "机场", "color": line["color"], "paths": [[ids[i] for i in stops]]})
    for key, table in fares.items():
        empty = False if key.endswith("Estimated") else 0
        for row in table:
            row.extend([empty] * 3)
        table.extend([[empty] * len(stations) for _ in range(3)])

    suburban = {}
    direct = {}
    for i, j in permutations(range(7), 2):
        a, b = stops[i], stops[j]
        trip = trips[airport_names[a], airport_names[b]]
        amount = archive_amount(trip)
        assert trip["lineType"] == "SUBURBAN"
        assert amount == AIRPORT_FARES[min(i, j)][abs(j - i) - 1]
        direct[a, b] = amount
        suburban[ids[a] + "-" + ids[b]] = [{
            "from": ids[a], "to": ids[b], "amount": amount, "minutes": trip["minutes"],
            "old": amount, "current": amount, "oldEstimated": False, "currentEstimated": False,
        }]

    # 站内换乘免收市域起乘价。这两段单独乘坐收 4 元，换乘计 2 元。
    segment = {**direct, (zhongchun, hongqiao): 2, (jinghong, sanlin): 2}
    interchanges = (zhongchun, jinghong)
    for metro in range(original_count):
        if metro in stops:
            continue
        station = stations[metro]
        for endpoint in stops:
            before, after = None, None
            if endpoint in (sanlin, kangqiao, resort):
                before, after = lookup(station, stations[endpoint])
            elif endpoint in interchanges and not fares["oldEstimated"][metro][endpoint]:
                before = fares["old"][metro][endpoint]
            elif endpoint == hongqiao and station["name"] == "徐家汇":
                # 市域机场线票务问答第 8 题公布了这组换乘旧价。
                before = 6
            for outbound in (True, False):
                a, b = (metro, endpoint) if outbound else (endpoint, metro)
                key = ids[a] + "-" + ids[b]
                names = (station["name"], airport_names[endpoint])
                trip = None if station["id"] in distinct else trips.get(names if outbound else names[::-1])
                if trip is None:
                    if endpoint in interchanges:
                        continue
                    assert station["id"] in distinct
                    via = zhongchun if endpoint == hongqiao else jinghong
                    charge = via
                    total = fares["current"][metro][charge] + segment[charge, endpoint]
                else:
                    via = transfer_stop(trip, stations, interchanges, endpoint, outbound)
                    total = archive_amount(trip)
                    charge = matching_fare(total, fares["current"][metro], segment, interchanges, endpoint)
                amount = segment[via, endpoint] if via == charge else None
                old_total = fares["old"][metro][charge]
                if charge != endpoint:
                    old_total += segment[charge, endpoint]
                entry, exit_stop = (via, endpoint) if outbound else (endpoint, via)
                option = {
                    "from": ids[entry], "to": ids[exit_stop], "amount": amount,
                    "current": total, "currentEstimated": trip is None,
                    "old": old_total, "oldEstimated": before != old_total,
                }
                if trip:
                    option["minutes"] = trip["minutes"]
                suburban[key] = [option]
                # 两期普通路径记录都支持经景洪路的另一档费用时，另列该选项。
                if after is not None and after != total:
                    assert via == charge == zhongchun
                    amount = segment[jinghong, endpoint]
                    assert after == fares["current"][metro][jinghong] + amount
                    assert before == fares["old"][metro][jinghong] + amount
                    entry, exit_stop = (jinghong, endpoint) if outbound else (endpoint, jinghong)
                    suburban[key].append({
                        "from": ids[entry], "to": ids[exit_stop], "amount": amount,
                        "current": after, "currentEstimated": False, "old": before, "oldEstimated": False,
                    })

    # 机场线独有的三座车站优先取各方向归档的推荐方案。
    for j in range(original_count, len(stations)):
        for i in range(j):
            for a, b in ((i, j), (j, i)):
                option = suburban[ids[a] + "-" + ids[b]][0]
                for key, table in fares.items():
                    table[a][b] = option[key]
    fares["airport"] = suburban
    assert len(suburban) == 4188


def verify(stations, fares):
    assert [old_price(m) for m in (6000, 6001, 16000, 16001)] == [3, 4, 4, 5]
    for price, km in enumerate((4, 8, 12, 16, 23, 30, 40, 50, 65, 80), 3):
        assert new_price(km * 1000) == price
        assert new_price(km * 1000 + 1) == price + 1
    by_name = {s["name"]: i for i, s in enumerate(stations)}
    for name, initials in (("莘庄", "xz"), ("徐家汇", "xjh"), ("闵行开发区", "mhkfq"), ("刘行", "lh")):
        assert stations[by_name[name]]["initials"] == initials
    for a, b, old, current in (("虹桥火车站", "南京东路", 5, 7), ("人民广场", "陆家嘴", 3, 3)):
        i, j = by_name[a], by_name[b]
        assert fares["old"][i][j] == old and fares["current"][i][j] == current
        assert not fares["oldEstimated"][i][j] and not fares["currentEstimated"][i][j]
    for key in ("oldEstimated", "currentEstimated"):
        print(key, sum(map(sum, fares[key])) // 2)
    pairs = sum(
        not fares["oldEstimated"][i][j] and not fares["currentEstimated"][i][j]
        for i, j in combinations(range(len(stations)), 2)
    )
    assert pairs == 84367
    print(f"两项票价均有原始记录的组合数为 {pairs}")


def main():
    current = read("current")
    stations, lines, graph = build_network(read("network"), current)
    urban, airport = archive_trips()
    lookup, distinct = fare_sources(stations, current, urban)
    fares = build_fares(stations, graph, lookup)
    verify(stations, fares)
    add_airport(stations, lines, fares, current, lookup, distinct, airport)
    TARGET.mkdir(parents=True, exist_ok=True)
    save(TARGET / "stations.json", stations)
    save(TARGET / "lines.json", lines)
    save(TARGET / "fares.json", fares)


if __name__ == "__main__":
    main()
