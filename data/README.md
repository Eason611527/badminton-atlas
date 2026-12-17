# 羽迹数据口径

## 样本范围
当前数据来自 ShuttleSet22 目录中的 58 场比赛、140 个局文件，共 52356 条击球记录、4944 个回合分组。

## 主键
- 比赛：`video` 或 `match_id`。
- 局：`set_no`。
- 回合：`rally`。
- 回合内击球顺序：`ball_round`。
- 一条击球记录由 `video + set_no + rally + ball_round` 定位；原始数据中有 1 个重复顺序键，分析时保留原始行并在网站中说明。

## A/B 与球员姓名
数据集说明中，A 为该场比赛获胜球员，B 为负方球员。脚本通过 `match.csv` 的 `winner`、`loser` 字段生成 `player_name`。因此 A/B 比较的是“本场胜方记录”和“本场负方记录”，不是固定球员的长期水平。

## 回合指标
- 拍数：默认使用该回合最大的 `ball_round`。
- 有得分标签的回合：`getpoint_player` 为 A 或 B，共 4840 个。
- 回合时长：同一回合第一拍到最后一拍的时间差，不包含发球前停顿和死球时间。
- 比分：原始比分为该回合结束后的比分，因此每个回合取组内最大值。

## 球种合并
原始 18 类标签合并为 7 个展示类：发球、高远球、吊球、杀球、网前球、挑球、平抽快推。`未知球种` 单独计数，不强行归入某一类。完整映射见 `shot-category-summary.csv` 和网站数据说明页。

## 战术相邻拍
战术矩阵统计同一回合内相邻两拍。由于羽毛球击球方交替，上一拍通常是对方来球，下一拍是当前球员的回应。矩阵不统计同一球员连续击球。

## 落点坐标
脚本读取 `homography.csv` 中数据集提供的单应矩阵，把图像坐标变换到场地模型坐标，再按场地矩形 x=27.4 至 327.6、y=150 至 810 归一化。网格为 34 × 68。50668 个落点落在标准场地范围内，806 个在范围外，另有 882 条缺少落点坐标。原始数据中带 `flaw` 标记的回合有 885 个，当前描述统计保留这些回合，并在此说明，未按机器学习任务的清洗规则整段删除。

## 文件
- `matches.csv`：原始比赛元数据。
- `match-list-clean.csv`：整理后的比赛清单。
- `rallies.csv`：回合级汇总。
- `shots.csv`：选取后的击球级字段。
- `shot-category-summary.csv`：球种统计。
- `transition-pairs.csv`：相邻击球类别对。
- `landing-bins.csv`：落点网格计数。
- `player-summary.csv`：球员在样本中的击球汇总。
- `yj-data.json`：网站使用的聚合结果。

## 引用
Wang, W.-Y., Du, W.-W., & Peng, W.-C. (2023). ShuttleSet22: Benchmarking Stroke Forecasting with Stroke-Level Badminton Dataset.
