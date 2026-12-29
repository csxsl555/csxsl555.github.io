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
    TARGET.mkdir(parents=True, exist_ok=True)
    save(TARGET / "stations.json", stations)
    save(TARGET / "lines.json", lines)
    save(TARGET / "fares.json", fares)


if __name__ == "__main__":
    main()
