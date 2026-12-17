# 羽迹

羽迹是一个基于 ShuttleSet22 击球级数据的羽毛球比赛分析网站，包含回合、击球、相邻击球、落点、球员和术语等页面。

在线访问：<https://eason611527.github.io/badminton-atlas/>

## 样本范围

当前数据处理覆盖 58 场比赛、140 个局文件、4,944 个回合分组和 52,356 条击球记录。比赛以 2021 至 2022 年高水平单打为主。

## 本地打开

解压网站文件后，直接用浏览器打开 `index.html` 即可。网站使用静态 HTML、CSS、原生 JavaScript 和 SVG，不需要安装后端服务。

## 目录说明

- `index.html`：网站首页
- `rallies.html`：回合长度和比分推进
- `shots.html`：球种结构和得分回合结尾标签
- `tactics.html`：相邻击球回应矩阵
- `court.html`：落点坐标变换和场地网格
- `players.html`：球员样本汇总
- `terms.html`：中、日、英术语对照
- `data.html`：数据口径、清洗说明和下载入口
- `assets/`：样式、交互脚本和页面数据
- `data/`：CSV、JSON、Excel 和数据说明
- `scripts/yj_pipeline.py`：从原始 ShuttleSet22 目录生成汇总数据的脚本

## 数据口径

原始数据中的 A/B 表示当场比赛的胜者和负者，不表示固定球员。球种统计将原始类别合并为 7 个展示类别，无法识别的球种单独保留。缺少落点坐标的记录不进入落点网格，其他统计仍保留。

详细字段和异常记录处理方式见 `data/README.md`。

## 数据来源

- ShuttleSet22：<https://github.com/wywyWang/CoachAI-Projects/tree/main/CoachAI-Challenge-IJCAI2023/ShuttleSet22>
- 数据集论文：<https://arxiv.org/abs/2306.15664>

## 复现方式

```bash
python scripts/yj_pipeline.py --src ShuttleSet22/set --site . --deliver data
```

脚本会重新生成网站使用的 JSON、CSV、Excel 和数据说明。原始比赛数据不包含在本仓库中，需要从数据来源处单独下载。
