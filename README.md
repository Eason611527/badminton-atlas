# 羽迹 YUJI

《数字人文导论》期末项目。网站使用 ShuttleSet22 公开数据整理职业羽毛球单打比赛的回合、击球、战术、落点和球员信息，并把缺少逐拍数据的历史比赛单独作为档案案例呈现。

## 页面结构

- `index.html`：首页、样本规模、制作流程和案例入口。
- `cases.html`：案例库，支持按林李经典、国羽、男单和女单筛选，卡片配比赛照片。
- `case.html`：单场案例页，包含历史档案或逐拍数据图表、影像入口和可跳转的逐拍序列。
- `gallery.html`：比赛照片、官方报道、录像和集锦外部入口，图片保留来源链接。
- `china.html`：中国羽毛球队成绩时间线和双打数据边界说明。
- `data.html`：课程方法对应关系、清洗口径、字段说明、数据下载和复现命令。
- `rallies.html`：回合长度、分局统计和比分推进。
- `shots.html`：球种结构、最后一拍和丢分原因。
- `tactics.html`：相邻击球类别转换矩阵。
- `court.html`：标准化场地上的落点网格。
- `players.html`：焦点球员档案、样本汇总和搜索。
- `compare.html`：两名球员在同一口径下的击球量、胜率、回合负荷和球种结构对比。
- `explore.html`：贴近真实打球场景的情境选择题。
- `game.html`：使用标准场地尺寸和真实案例落点的 60 秒反应小游戏。
- `terms.html`：中文、日文和英文术语对照。

## 本地打开

网站是静态页面，直接双击 `index.html` 即可。案例数据通过 `assets/cases-data.js` 注入，不需要启动后端服务。

## 数据复现

全量统计脚本：

```bash
python scripts/yj_pipeline.py \
  --src ./ShuttleSet22/set \
  --site . \
  --deliver ./data-export
```

案例库脚本：

```bash
python scripts/yj_case_pipeline.py \
  --src ./ShuttleSet22/set \
  --site . \
  --manifest ./data/case-manifest.json
```

原始 ShuttleSet22 数据不包含在本网站目录中，需要从数据集仓库单独下载。

## 数据口径

- 全量样本为 58 场比赛、140 个局文件、4,944 个回合分组和 52,356 条击球记录。
- `A/B` 是当场胜方和负方角色，不是固定球员 ID。
- 原始球种合并为发球、高远球、吊球、杀球、网前球、挑球和平抽快推，未知球种单独保留。
- 落点使用数据集提供的单应矩阵转换到标准场地坐标。
- 2008、2011、2012 年林李比赛没有逐拍数据，只呈现公开报道可核对的比分和过程，不生成虚构落点或球种统计。
- ShuttleSet22 以单打为主，双打和团体成绩只做历史资料整理。
- 比赛照片和外部视频链接仅用于课程学习与来源标注，图片版权归原作者或来源平台所有；仓库不托管完整比赛视频。

## 主要来源

- ShuttleSet22：<https://github.com/wywyWang/CoachAI-Projects/tree/main/CoachAI-Challenge-IJCAI2023/ShuttleSet22>
- ShuttleSet22 论文：<https://arxiv.org/abs/2306.15664>
- 2008 年奥运决赛报道：<https://www.sport.gov.cn/n20001280/n20767351/n20767722/c20836622/content.html>
- 2011 年世锦赛决赛报道：<http://news.cntv.cn/sport/20110815/100254.shtml>
- 2012 年奥运决赛报道：<http://www.sport.gov.cn/n4/n166/n169/c327332/content.html>
- 2012 年国羽包揽五金：<https://www.chinanews.com.cn/ty/2012/08-05/4084269.shtml>
- 陈雨菲东京奥运夺金：<https://www.olympic.cn/zt/Tokyo2020/china/2021/0801/387815.html>
- 2025 年世锦赛成绩：<http://ent.people.com.cn/n1/2025/0901/c1012-40554339.html>
