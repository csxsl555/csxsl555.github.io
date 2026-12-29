# 上海地铁站间票价数据

查询页比较 2026 年 12 月 1 日调价前后的单程基准票价，覆盖 1 至 18 号线、浦江线及市域机场线，共 418 座车站。[上海市交通委的调价批复](https://jtw.sh.gov.cn/zxzfxx/20261120/cf0d77dcb4414d5dbdc13b0edb455bba.html)适用于普通地铁，市域机场线按独立票价计算。[每月通勤费用](metro-commute.md)另行计算优惠。

## 数据来源

- 旧票价来自 [OpenMetro 的上海票价记录](https://github.com/Naptie/openmetro/blob/a25b71f8a1e815b3c37aaed82e5ad561a6544006/data/cn-shanghai/fares.json)和[对应的车站清单](https://github.com/Naptie/openmetro/blob/a25b71f8a1e815b3c37aaed82e5ad561a6544006/data/cn-shanghai/stations.json)。原始记录注明于 2026 年 9 月 9 日从上海地铁路径及票价查询系统获取。
- 普通地铁新票价和市域机场线换乘路径、站间总价及预计用时来自 [icewithcola 整理的查询记录](https://github.com/icewithcola/shmetro/blob/9142d10c1652b9068ac46ce15c38a98431abed98/fare/fares.json)。[数据说明](https://github.com/icewithcola/shmetro/blob/9142d10c1652b9068ac46ce15c38a98431abed98/fare/README.md)注明采集自上海地铁查询网页，适用 2026 年 12 月 1 日起的新票价，采集日期未注明。原始文件含 175,980 条有方向的记录，采用 [CC0 1.0](https://github.com/icewithcola/shmetro/blob/9142d10c1652b9068ac46ce15c38a98431abed98/LICENSE)。
- 普通路径票价、线路顺序及颜色来自 [SteveTDX 整理的上海地铁票价数据](https://github.com/SteveTDX/shanghai-metro-fare-map/blob/d10baa2db78c72a61df8edb6b7c401b4dfa1a7d0/work/map_data.json)，采用 2026 年 12 月 11 日发布的版本。[数据说明](https://github.com/SteveTDX/shanghai-metro-fare-map/blob/main/README.md)注明使用普通出行票价，并列出了查询未成功的情况。生成脚本核对两份新票价中都有记录的普通地铁行程，另外 31 组普通地铁行程采用 icewithcola 的查询记录。
- 站名、坐标和相邻车站里程使用 [cshiaa 保存的线路数据](https://github.com/cshiaa/shanghai-metro-commute-calculator/blob/88a69e72f8e5201b27ccdf14b6a1d5cf6e07442c/data/shanghai-metro.json)。线路资料截至 2026 年 10 月 23 日。车站清单来自 [Shanghai Metro stations · Shanghai Story Map](https://shanghaistorymap.com/data/)，源自 Wikidata，许可为 CC0 1.0。

两期票价均由第三方整理。OpenMetro 将上海票价数据的许可标为未知，SteveTDX 的数据说明也未列出再发布许可。查询页按车站编号整理票价、线路及估算标记，原始文件保存在本地缓存中。

## 普通地铁估算范围

按起点和终点互换后计作同一组的方式统计，415 座车站共有 85,905 组行程。其中 84,367 组同时具有新旧票价记录。其余 1,538 组中，711 组仅需估算旧价，827 组需要同时估算两项。

2 号线与 14 号线的浦东南路、2 号线与 17 号线的国家会展中心分别按[两座同名独立车站](https://www.shhk.gov.cn/xwzx/002008/002008040/20240922/5bca6d54-4f4d-4a6f-b307-e93a5f31bd6f.html)处理。票价表中按站名查询的记录归入 2 号线。涉及 14 号线浦东南路或 17 号线国家会展中心的行程按里程估算，两组车站各自保留独立编号。

生成脚本使用 NetworkX 的 Dijkstra 算法，按相邻站间里程计算最短距离。换乘站的站内步行距离不计入里程，3、4 号线共用区间取较短里程。缺少原始票价记录时才使用相应时段的计价规则估算。公开里程与运营方计费里程可能有差异，尤其是接近票价分界的行程。乘车前可使用[上海地铁公告中的官方查询入口](https://cmp.whlyj.sh.gov.cn/CMP/news_view.ac?id=cfc0e0dc94c54753b93fccb733bccc5a)核验。

## 市域机场线

[上海市发展改革委的市域线票价通知](https://fgw.sh.gov.cn/fgw_jjjctk/20241115/54a1241ac96941f78f38a2609579d6b3.html)和[市域机场线票务问答](https://sghexport.shobserver.com/html/baijiahao/2024/12/25/1485231.html)规定，单独乘坐市域机场线时起乘价为 4 元，费率为每公里 0.45 元，按元计价，尾数不超过 0.5 元时舍弃。7 座车站间的 21 组直达票价列在 `AIRPORT_FARES` 中，已与[市域线独立车站的票价记录](https://github.com/CeliaMeow2333/shanghai-metro-calculator/blob/main/data/fares-matrix.bin)及[车站顺序](https://github.com/CeliaMeow2333/shanghai-metro-calculator/blob/main/data/fares-meta.json)交叉核对。两期票价均为全程 26 元。

机场线有三座独有车站，分别是三林南、康桥东、上海国际旅游度假区。另外四座车站同时提供普通地铁服务。[中春路、景洪路支持站内换乘](https://m.thepaper.cn/newsDetail_forward_31106277)，地铁部分和市域部分分别计价后相加，市域部分免计起乘价。例如徐家汇经中春路前往虹桥 2 号航站楼，市域段计 2 元，地铁段从 4 元调整到 5 元，合计从 6 元调整到 7 元。两座机场航站楼在普通地铁与市域机场线之间换乘时需出站另行购票。

### 乘车路径和计价

[景洪路站换乘公告](https://www.thepaper.cn/newsDetail_forward_31106277)说明，部分站间行程可选择普通路径和快速路径。使用交通卡、乘车码或银行卡时，票务系统会根据进出站时间判定路径并扣费。售票机提供的参考时间不含候车时间。查询页展示基准票价，实际扣费由运营方确定。

机场线方案至少有一端为机场线车站。两端都在机场线时提供直达方案。换乘方案按出发和到达方向分别读取对应市域车站的查询记录。普通地铁记录中也有 38 条推荐路径经过机场线，均已与对应市域车站的票价、时间和路线逐项核对。

前往虹桥 2 号航站楼的 409 座普通地铁车站中，查询系统推荐 61 座经景洪路、348 座经中春路换乘。全网有 128 组行程的往返换乘站不同。例如延安西路到三林南为 8 元，经中春路，预计 60 分钟。反向同为 8 元，经景洪路，预计 61 分钟。

换乘站取自查询记录中的乘车路径，现价使用同一条记录中的总价。生成脚本将总价与地铁和市域两段费用核对。以紫竹高新区至虹桥 2 号航站楼为例，系统推荐经景洪路换乘，站间总价为 10 元。这个金额与地铁至中春路的 8 元加上市域段 2 元吻合。实际乘坐的市域区间无法从总价中确认分段费用，页面仅提供总价。缺少同一档次的旧价记录时，脚本按与新票价吻合的计价区间估算旧价。这一行程按旧地铁价 6 元加 2 元估算为 8 元。

9 号线上海松江站至九亭的各站、七宝和星中路往返三林南、康桥东、上海国际旅游度假区时，两期普通路径记录都支持经景洪路的另一档票价。以七宝至三林南为例，经中春路的记录为 12 元，旧价估算为 12 元。普通路径记录与经景洪路的区间计价吻合，现价 8 元、旧价 6 元。后者的换乘站由区间费用推断，用时按[乘车时间说明](metro-times.md)估算。

市域机场线共有 4,188 组有方向的起终点、4,254 个方案。其中 4,168 个方案附有查询系统的预计时间，66 个方案有另一档总价记录。14 号线浦东南路和 17 号线国家会展中心缺少独立记录，涉及这两座车站的 20 个方案按区间费用估算新旧票价。全部方案中，1,726 个方案需要估算旧价。按方向计算，有 2,054 个方案只能确认总价，无法确认市域段收费。

## 重新生成数据

博客平时直接读取 `source/metro/` 目录中的 JSON 文件。只有更新或核查数据时才需要运行以下命令。在博客根目录使用 PowerShell、curl、uv 和 Python 3.12 执行。

```powershell
.\tools\metro\download.ps1
uv run --no-project --python 3.12 --with networkx==3.5 --with pypinyin==0.55.0 python -B tools/metro/build_data.py
uv run --no-project --python 3.12 python -B tools/metro/build_times.py
node --test tests/metro/data.test.mjs
```

`download.ps1` 使用 GitHub 上指定的提交版本，将七份原始资料保存到 Git 已忽略的 `node_modules/.cache/metro-prices/`。其中 `trips.json` 保存有方向的站间票价与乘车路径，`timetable.json` 及 `transfers.json` 用于生成 `times.json`。已经下载时可直接运行生成和测试命令。执行 `npm ci` 会清除该目录。

`build_data.py` 校验线路连通性、相邻车站、票价分界、正反向票价及[报刊列出的两组实际票价](https://yptimes.shyp.gov.cn/resfile/2026-12-01/06/ypsb-20261201-006.pdf#page=1)，通过后生成以下三个文件。

- `stations.json` 保存车站编号、站名、线路、经纬度、拼音和拼音首字母。机场线独有站点使用 OpenMetro 记录的 GCJ-02 坐标，其余使用 WGS-84 坐标。示意图独立布局，坐标不参与计费。
- `lines.json` 保存线路编号、颜色与各支线经过的车站编号。4 号线末尾重复首站以闭合环线。
- `fares.json` 按车站数组的顺序保存 `old`、`current` 票价及 `oldEstimated`、`currentEstimated` 估算标记。数组下标与车站编号分别使用。对角线的 0 仅供程序识别同站选择。按出发站、到达站的顺序用连字符连接车站编号，可从 `airport` 读取该方向的市域方案。每个方案的 `from`、`to` 对应实际乘坐的市域段起终点，`minutes` 为该方向的归档用时。没有用时记录时省略该字段。`amount` 表示市域段收费金额，分段费用无法确认时为 `null`。
