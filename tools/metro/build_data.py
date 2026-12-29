import json
from bisect import bisect_left
from itertools import combinations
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
# 这些 9 号线车站还可经中春路前往三林南及以东各站。
VIA_ZHONGCHUN = {
    "上海松江站", "醉白池", "松江体育中心", "松江新城", "松江大学城", "洞泾",
    "佘山", "泗泾", "九亭", "七宝", "星中路",
}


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


def build_fares(stations, graph, current):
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
    matrix = {
        key: [[value] * len(stations) for _ in stations]
        for key, value in (("old", 0), ("current", 0), ("oldEstimated", False), ("currentEstimated", False))
    }
    distances = dict(nx.all_pairs_dijkstra_path_length(graph, weight="meters"))
    for i, j in combinations(range(len(stations)), 2):
        origin, destination = stations[i], stations[j]
        meters = distances[origin["id"]][destination["id"]]
        before, after = None, None
        if not distinct.intersection((origin["id"], destination["id"])):
            a, b = old_index[origin["name"]], old_index[destination["name"]]
            before = old["fares"][a][b]
            assert before == old["fares"][b][a]
            a, b = new_index[origin["name"]], new_index[destination["name"]]
            if frozenset((a, b)) not in estimates:
                after = int(current["fare"][a][b], 36)
                assert after == int(current["fare"][b][a], 36)
        for key, value, estimate in (("old", before, old_price), ("current", after, new_price)):
            price = estimate(meters) if value is None else value
            assert 3 <= price <= 15
            matrix[key][i][j] = matrix[key][j][i] = price
            flagged = matrix[f"{key}Estimated"]
            flagged[i][j] = flagged[j][i] = value is None
    return matrix


def add_airport(stations, lines, fares, current):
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
    hongqiao, zhongchun, jinghong, sanlin, kangqiao, resort, pudong = stops
    station_index = {s["n"]: i for i, s in enumerate(current["stations"])}
    missing = {frozenset(row) for row in current["estimated"]}
    ids = [s["id"] for s in stations]
    lines.append({"id": "机场", "color": line["color"], "paths": [[ids[i] for i in stops]]})
    for key, table in fares.items():
        empty = False if key.endswith("Estimated") else 0
        for row in table:
            row.extend([empty] * 3)
        table.extend([[empty] * len(stations) for _ in range(3)])

    suburban = {}
    for i, j in combinations(range(7), 2):
        a, b = sorted((stops[i], stops[j]), key=ids.__getitem__)
        amount = AIRPORT_FARES[i][j - i - 1]
        suburban[ids[a] + "-" + ids[b]] = [{
            "from": ids[a], "to": ids[b], "amount": amount,
            "old": amount, "current": amount, "oldEstimated": False, "currentEstimated": False,
        }]

    # 与地铁连续计费时，市域段按里程计价，短途区间不收取 4 元起乘价。
    def add_transfer(origin, destination, via, amount):
        a, b = sorted((origin, destination), key=ids.__getitem__)
        entry, exit_stop = (via, destination) if a == origin else (destination, via)
        option = {"from": ids[entry], "to": ids[exit_stop], "amount": amount}
        for period in ("old", "current"):
            option[period] = fares[period][origin][via] + amount
            flag = period + "Estimated"
            option[flag] = fares[flag][origin][via]
        # 经景洪路前往机场线独有车站时，可与普通路径的总票价交叉核验。
        if via == jinghong and destination in (sanlin, kangqiao, resort):
            x = station_index[stations[origin]["name"]]
            y = station_index[stations[destination]["name"]]
            if frozenset((x, y)) not in missing and int(current["fare"][x][y], 36) != option["current"]:
                option["currentEstimated"] = True
        suburban.setdefault(ids[a] + "-" + ids[b], []).append(option)

    for origin in range(original_count):
        if origin in (zhongchun, jinghong):
            continue
        if origin not in (hongqiao, pudong):
            add_transfer(origin, hongqiao, zhongchun, 2)
            add_transfer(origin, pudong, jinghong, 17)
        for destination, amount in ((sanlin, 2), (kangqiao, 8), (resort, 11)):
            add_transfer(origin, destination, jinghong, amount)
        if stations[origin]["name"] in VIA_ZHONGCHUN:
            for destination, amount in ((sanlin, 9), (kangqiao, 14), (resort, 17), (pudong, 24)):
                add_transfer(origin, destination, zhongchun, amount)

    # 仅机场线经过的三座车站，默认价格使用直达或经景洪路的行程。
    for j in range(original_count, len(stations)):
        for i in range(j):
            option = suburban[ids[i] + "-" + ids[j]][0]
            for key, table in fares.items():
                table[i][j] = table[j][i] = option[key]
    fares["airport"] = suburban
    assert len(suburban) == 2076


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
    assert pairs == 84366
    print(f"两项票价均有原始记录的组合数为 {pairs}")


def main():
    current = read("current")
    stations, lines, graph = build_network(read("network"), current)
    fares = build_fares(stations, graph, current)
    verify(stations, fares)
    add_airport(stations, lines, fares, current)
    TARGET.mkdir(parents=True, exist_ok=True)
    save(TARGET / "stations.json", stations)
    save(TARGET / "lines.json", lines)
    save(TARGET / "fares.json", fares)


if __name__ == "__main__":
    main()
