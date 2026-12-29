# 上海地铁站间票价数据

查询页比较 2026 年 12 月 1 日调价前后的普通地铁单程基准票价，覆盖 1 至 18 号线及浦江线，共 415 座车站。范围依据[上海市交通委批复](https://jtw.sh.gov.cn/zxzfxx/20261120/cf0d77dcb4414d5dbdc13b0edb455bba.html)，不包含磁浮线、金山铁路、市域机场线及其他市域线。[每月通勤费用](metro-commute.md)另行计算优惠。

## 数据来源

- 旧票价来自 [OpenMetro 的上海票价记录](https://github.com/Naptie/openmetro/blob/a25b71f8a1e815b3c37aaed82e5ad561a6544006/data/cn-shanghai/fares.json)和[对应的车站清单](https://github.com/Naptie/openmetro/blob/a25b71f8a1e815b3c37aaed82e5ad561a6544006/data/cn-shanghai/stations.json)。原始记录注明于 2026 年 9 月 9 日从上海地铁路径及票价查询系统获取。
- 新票价、线路顺序及颜色来自 [SteveTDX 整理的上海地铁票价数据](https://github.com/SteveTDX/shanghai-metro-fare-map/blob/d10baa2db78c72a61df8edb6b7c401b4dfa1a7d0/work/map_data.json)，采用 2026 年 12 月 11 日发布的版本。[数据说明](https://github.com/SteveTDX/shanghai-metro-fare-map/blob/main/README.md)注明使用普通出行票价，并列出了查询未成功的情况。
- 站名、坐标和相邻车站里程使用 [cshiaa 保存的线路数据](https://github.com/cshiaa/shanghai-metro-commute-calculator/blob/88a69e72f8e5201b27ccdf14b6a1d5cf6e07442c/data/shanghai-metro.json)。线路资料截至 2026 年 10 月 23 日。车站清单来自 [Shanghai Metro stations · Shanghai Story Map](https://shanghaistorymap.com/data/)，源自 Wikidata，许可为 CC0 1.0。

两期票价均由第三方整理。OpenMetro 将上海票价数据的许可标为未知，SteveTDX 的数据说明也未列出再发布许可。查询页按车站编号整理票价、线路及估算标记，原始文件保存在本地缓存中。

## 估算范围

按起点和终点互换后计作同一组的方式统计，415 座车站共有 85,905 组行程。其中 84,366 组同时具有新旧票价记录。其余 1,539 组中，681 组需要估算旧价，1 组需要估算新价，857 组需要同时估算两项。

2 号线与 14 号线的浦东南路、2 号线与 17 号线的国家会展中心分别按[两座同名独立车站](https://www.shhk.gov.cn/xwzx/002008/002008040/20240922/5bca6d54-4f4d-4a6f-b307-e93a5f31bd6f.html)处理。票价表中按站名查询的记录归入 2 号线。涉及 14 号线浦东南路或 17 号线国家会展中心的行程按里程估算，两组车站各自保留独立编号。

生成脚本使用 NetworkX 的 Dijkstra 算法，按相邻站间里程计算最短距离。换乘站的站内步行距离不计入里程，3、4 号线共用区间取较短里程。缺少原始票价记录时才使用相应时段的计价规则估算。公开里程与运营方计费里程可能有差异，尤其是接近票价分界的行程。乘车前可使用[上海地铁公告中的官方查询入口](https://cmp.whlyj.sh.gov.cn/CMP/news_view.ac?id=cfc0e0dc94c54753b93fccb733bccc5a)核验。

## 重新生成数据

博客平时直接读取 `source/metro/` 目录中的三个 JSON 文件。只有更新或核查数据时才需要运行以下命令。在博客根目录使用 PowerShell、curl、uv 和 Python 3.12 执行。

```powershell
.\tools\metro\download.ps1
uv run --no-project --python 3.12 --with networkx==3.5 --with pypinyin==0.55.0 python -B tools/metro/build_data.py
```

`download.ps1` 使用 GitHub 上指定的提交版本，将四份原始资料保存到 Git 已忽略的 `node_modules/.cache/metro-prices/`。已下载时可单独运行第二条命令。执行 `npm ci` 会清除该目录。

`build_data.py` 校验线路连通性、相邻车站、票价分界、正反向票价及[报刊列出的两组实际票价](https://yptimes.shyp.gov.cn/resfile/2026-12-01/06/ypsb-20261201-006.pdf#page=1)，通过后生成以下三个文件。

- `stations.json` 保存车站编号、站名、线路、经纬度、拼音和拼音首字母。
- `lines.json` 保存线路编号、颜色与各支线经过的车站编号。4 号线末尾重复首站以闭合环线。
- `fares.json` 按车站数组的顺序保存 `old`、`current` 票价及 `oldEstimated`、`currentEstimated` 估算标记。数组下标与车站编号分别使用。对角线的 0 仅供程序识别同站选择。
