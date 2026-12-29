import json
from collections import defaultdict
from datetime import datetime
from itertools import pairwise, permutations
from pathlib import Path
from statistics import median


ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "node_modules" / ".cache" / "metro-prices"
TARGET = ROOT / "source" / "metro"
LINE_CODES = {"浦江": "41", "机场": "51"}
DEFAULT_WALK = 4
# 以工作日平峰为参考，多种行车间隔并存时选用主线的代表值。
HEADWAYS = {
    "1": 4, "2": 5, "3": 8, "4": 8, "5": 5, "6": 5, "7": 7, "8": 4.5,
    "9": 6, "10": 5, "11": 6, "12": 7, "13": 7, "14": 8, "15": 8, "16": 7,
    "17": 10, "18": 7.5, "浦江": 10, "机场": 15,
}
WALK_MINUTES = {"景洪路": 14, "中春路": 5, "娄山关路": 9}
# 交路切换时，两个站的末班车来自不同的列车。
BRANCH_JOINS = {("5", "金平路", "东川路"), ("10", "龙柏新村", "龙溪路")}


def read(directory, name):
    return json.loads((directory / f"{name}.json").read_text(encoding="utf-8"))


def gap(start, end):
    a = datetime.strptime(start, "%H:%M")
    b = datetime.strptime(end, "%H:%M")
    return (b - a).seconds // 60


def observations(stations, line, services):
    ids = {s["name"]: s["id"] for s in stations if line["id"] in s["lines"]}
    pairs = {tuple(sorted(edge)) for path in line["paths"] for edge in pairwise(path)}
    samples = defaultdict(list)
    for service in services:
        for a, b in pairwise(service["stations"]):
            i, j = ids[a["station"]], ids[b["station"]]
            if tuple(sorted((i, j))) not in pairs:
                continue
            if not a["last_time"] or not b["last_time"]:
                continue
            if gap(a["last_time"], b["last_time"]) > 720:
                i, j, a, b = j, i, b, a
            if (line["id"], a["station"], b["station"]) in BRANCH_JOINS:
                continue
            duration = gap(a["last_time"], b["last_time"])
            assert 0 < duration <= 12, (a, b)
            samples[i, j].append(duration)
    return pairs, samples


def travel_times(stations, lines, timetable):
    minutes, directed, mirrored = {}, {}, {}
    for line in lines:
        key = line["id"]
        code = LINE_CODES.get(key, key)
        pairs, samples = observations(stations, line, timetable["lines"][code]["services"])
        directed[key] = {}
        minutes[key] = {}
        for a, b in sorted(pairs):
            for i, j in [(a, b), (b, a)]:
                values = samples[i, j]
                if not values:
                    mirrored.setdefault(key, []).append(i + "-" + j)
                    values = samples[j, i]
                directed[key][i + "-" + j] = median(values)
            minutes[key][a + "-" + b] = (directed[key][a + "-" + b] + directed[key][b + "-" + a]) / 2
    assert sum(map(len, minutes.values())) == 511
    assert sum(map(len, mirrored.values())) == 6
    return minutes, directed, mirrored


def walking_times(stations, transfers, source_names):
    names = {s["id"]: s["name"] for s in source_names}
    codes = {"cn-shanghai-line-" + LINE_CODES.get(key, key): key for key in HEADWAYS}
    index = {s["name"]: s for s in stations if len(s["lines"]) > 1}
    walks = {}
    by_pair = defaultdict(dict)
    for transfer in transfers:
        name = names[transfer["station_id"]]
        # 国家会展中心的两个站在本站分别列出。
        if name == "国家会展中心":
            continue
        station = index[name]
        a = codes[transfer["from_line_id"]]
        b = codes[transfer["to_line_id"]]
        assert a in station["lines"] and b in station["lines"]
        value = transfer["walk_time_seconds"] / 60
        if name in WALK_MINUTES:
            value = WALK_MINUTES[name]
        elif {a, b} == {"3", "4"} and name != "宜山路":
            # 3、4 号线共线区间和上海火车站可同台换乘。
            value = 1
        elif name == "曹杨路" and "14" in (a, b):
            value = 8
        by_pair[station["id"]][a + "-" + b] = value
    for station in index.values():
        pairs = by_pair[station["id"]]
        assert set(pairs) == {a + "-" + b for a, b in permutations(station["lines"], 2)}
        walks[station["id"]] = median(pairs.values())
    return walks, by_pair


def main():
    stations = read(TARGET, "stations")
    lines = read(TARGET, "lines")
    timetable = read(CACHE, "timetable")
    minutes, directed, mirrored = travel_times(stations, lines, timetable)
    walks, transfers = walking_times(stations, read(CACHE, "transfers")["records"], read(CACHE, "names")["records"])
    assert set(HEADWAYS) == set(minutes)
    data = {
        "scheduleDate": timetable["fetched_at"],
        "minutes": minutes, "directionalMinutes": directed, "mirrored": mirrored,
        "headways": HEADWAYS, "walks": walks, "transfers": transfers, "defaultWalk": DEFAULT_WALK,
    }
    content = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (TARGET / "times.json").write_text(content + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
