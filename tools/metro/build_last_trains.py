import json
from datetime import datetime
from itertools import pairwise
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
TARGET = ROOT / "source" / "metro"
CACHE = ROOT / "node_modules" / ".cache" / "metro-prices"
LINE_NAMES = {"41": "浦江", "51": "机场"}


def minutes(value):
    t = datetime.strptime(value, "%H:%M")
    return t.hour * 60 + t.minute + (1440 if t.hour < 6 else 0)


def read(directory, name):
    return json.loads((directory / f"{name}.json").read_text(encoding="utf-8"))


def services_for_line(line, schedules, names, travel):
    ids = {name: key for key, name in names.items()}
    services = []
    regular = {}

    def add(rows, day="weekday", **details):
        stops = [key for key, _ in rows]
        times = [time for _, time in rows]
        for (a, b), (start, end) in zip(pairwise(stops), pairwise(times), strict=True):
            assert a + "-" + b in travel, (line, a, b)
            assert 0 < end - start <= 12, (line, a, b, start, end)
        services.append({
            "line": line, "day": day, "direction": "往" + names[stops[-1]],
            "stops": stops, "times": times, **details,
        })

    for service in schedules:
        label = service["direction_desc"]
        rows = [item for item in service["stations"] if item["last_time"]]
        rows.sort(key=lambda item: minutes(item["last_time"]))
        assert all(not item["last_is_arrival"] for item in rows[:-1])
        regular[label] = [(ids[item["station"]], minutes(item["last_time"])) for item in rows]
        if line == "4":
            continue
        for day, key in [("friday", "fri_extra_min"), ("saturday", "sat_extra_min")]:
            extra = [item for item in rows if item[key]]
            if not extra:
                continue
            # 延时列车只运行在公布了延时时刻的区段。
            extended = [(ids[item["station"]], minutes(item["last_time"]) + item[key]) for item in extra]
            add(extended, day, extension=min(item[key] for item in extra))

    if line == "4":
        for side in ["内", "外"]:
            full = regular[f"全程（{side}）"]
            final = regular[f"终点：宜山路（{side}）"]
            assert full[-1][0] == final[0][0]
            # 全程车可以继续越过宜山路，终到宜山路的班次在那里结束。
            add(full[:-1] + final, direction=side + "圈", loop=len(full) - 1, loopArrival=full[-1][1])
        return services

    def join(branch, trunk):
        # 支线进入主线后，利用区间运行时间和主线站间时差估算后续各站时刻。
        hub, first = trunk[0]
        previous, last = branch[-1]
        offset = last + round(travel[previous + "-" + hub]) - first
        assert -20 <= offset <= 0
        add(branch + [(s, t + offset) for s, t in trunk], join=len(branch))

    if line == "5":
        inbound = dict(regular.pop("往莘庄"))
        trunk = [ids[s] for s in ["东川路", "剑川路", "北桥", "颛桥", "银都路", "春申路", "莘庄"]]
        branch = [ids[s] for s in ["闵行开发区", "文井路", "华宁路", "金平路"]]
        join([(s, inbound[s]) for s in branch], [(s, inbound[s]) for s in trunk])
        add([(s, t) for s, t in inbound.items() if s not in branch])
    elif line == "10":
        route = regular.pop("航中路始发 往基隆路")
        index = next(i for i, (key, _) in enumerate(route) if key == ids["龙溪路"])
        join(route[:index], route[index:])
        regular.pop("航中路始发 往新江湾城")
    elif line == "11":
        trunk = regular.pop("往迪士尼")
        for origin in ["花桥", "嘉定北"]:
            join(regular.pop(origin + "往迪士尼"), trunk)
        add(trunk)
    elif line == "18":
        join(regular.pop("往航头"), regular["往航头方向"])

    for rows in regular.values():
        # 短交路与长交路末班记录完全相同的区段使用长交路。
        if not any(len(other) > len(rows) and set(rows) <= set(other) for other in regular.values()):
            add(rows)
    return services


def main():
    timetable = read(CACHE, "timetable")
    stations = read(TARGET, "stations")
    travel = read(TARGET, "times")["directionalMinutes"]
    services = []
    for key, entry in timetable["lines"].items():
        line = LINE_NAMES.get(key, key)
        names = {s["id"]: s["name"] for s in stations if line in s["lines"]}
        services.extend(services_for_line(line, entry["services"], names, travel[line]))
    for line, durations in travel.items():
        edges = {
            a + "-" + b for item in services if item["line"] == line and item["day"] == "weekday"
            for a, b in pairwise(item["stops"])
        }
        assert edges == durations.keys(), (line, durations.keys() - edges)
    data = {"date": datetime.fromisoformat(timetable["fetched_at"]).date().isoformat(), "services": services}
    content = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    (TARGET / "last-trains.json").write_text(content + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
