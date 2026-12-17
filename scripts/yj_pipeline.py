"""羽迹网站数据处理脚本。

输入：ShuttleSet22 本地目录中的 match.csv、homography.csv 和各局 CSV。
输出：网站可直接读取的 data.js、CSV 数据案例和 Excel 汇总。
所有口径都写在 README 与网站“数据说明”页中。
"""
from __future__ import annotations

import argparse
import ast
import json
import math
import shutil
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path('/home/user/Doubao/chats/38460916754873346')
DEFAULT_SRC = ROOT / 'work/data/CoachAI-Projects/CoachAI-Challenge-IJCAI2023/ShuttleSet22/set'
DEFAULT_SITE = ROOT / 'site-yvji'
DEFAULT_DELIVER = ROOT / '交付/羽迹数据案例'

CATEGORY_MAP = {
    '發長球': '发球',
    '發短球': '发球',
    '長球': '高远球',
    '切球': '吊球',
    '過度切球': '吊球',
    '過渡切球': '吊球',
    '殺球': '杀球',
    '點扣': '杀球',
    '放小球': '网前球',
    '擋小球': '网前球',
    '勾球': '网前球',
    '挑球': '挑球',
    '防守回挑': '挑球',
    '推球': '平抽快推',
    '撲球': '平抽快推',
    '平球': '平抽快推',
    '小平球': '平抽快推',
    '後場抽平球': '平抽快推',
    '防守回抽': '平抽快推',
    '未知球種': '未知球种',
}
CATEGORIES = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推']
ROLE_NAMES = {'A': '胜方球员', 'B': '负方球员'}

TERMS = [
    {'zh': '高远球', 'ja': 'クリア', 'en': 'Clear', 'note': '从后场把球击向对方后场，重点是高度和落点。'},
    {'zh': '杀球', 'ja': 'スマッシュ', 'en': 'Smash', 'note': '在较高击球点向下加压，球速快，给对方反应时间短。'},
    {'zh': '吊球', 'ja': 'ドロップ／カット', 'en': 'Drop shot', 'note': '把球轻落到对方前场，常与高远球、杀球配合改变节奏。'},
    {'zh': '网前搓放', 'ja': 'ヘアピン', 'en': 'Hairpin net shot', 'note': '在网前把球向上轻搓，使球翻过网后近网下落。'},
    {'zh': '挑球', 'ja': 'ロブ', 'en': 'Lob', 'note': '从后场或网前把球挑高到对方后场，用于过渡和防守。'},
    {'zh': '平抽球', 'ja': 'ドライブ', 'en': 'Drive', 'note': '球路较平、速度较快，多用于中场对峙和攻防转换。'},
    {'zh': '推球', 'ja': 'プッシュ', 'en': 'Push', 'note': '在网前较高位置快速推向对方后场或空档。'},
    {'zh': '发球', 'ja': 'サーブ', 'en': 'Serve', 'note': '每一分的第一拍，分为短发球和长发球。'},
]

SOURCES = [
    {'name': 'ShuttleSet22 数据集与说明', 'url': 'https://github.com/wywyWang/CoachAI-Projects/tree/main/CoachAI-Challenge-IJCAI2023/ShuttleSet22', 'use': '比赛、局、回合、击球、落点和得分字段'},
    {'name': 'ShuttleSet22 论文', 'url': 'https://arxiv.org/abs/2306.15664', 'use': '数据集结构、采集背景和引用信息'},
    {'name': 'ShuttleSet 前序论文', 'url': 'https://arxiv.org/abs/2306.04948', 'use': '数据标注方法与前序版本说明'},
    {'name': 'BWF Laws of Badminton', 'url': 'https://worldbadminton.com/laws/rules_2025.htm', 'use': '场地、球和计分规则'},
    {'name': 'BWF History', 'url': 'https://www.worldbadminton.net/history-of-badminton/', 'use': '羽毛球组织和赛事历史'},
    {'name': 'Olympics Badminton', 'url': 'https://www.olympics.com/en/sports/badminton/', 'use': '羽毛球进入奥运会的公开资料'},
    {'name': '日本羽毛球术语资料', 'url': 'https://www.badspi.jp/knowledge/kiso05/', 'use': '日文球种名称核对'},
    {'name': 'Smart Score 羽毛球术语', 'url': 'https://smartscore.jp/articles/badminton-glossary', 'use': '日文术语与场上表达核对'},
]


def first_valid(series):
    values = series.dropna()
    return values.iloc[0] if len(values) else None


def safe_int(value, default=0):
    if pd.isna(value):
        return default
    return int(value)


def build_homography(row):
    """读取数据集提供的图像坐标到场地模型坐标矩阵。"""
    matrix = np.array(ast.literal_eval(row.homography_matrix), dtype=float)
    return matrix / matrix[2, 2]


def warp_point(h, x, y):
    """转换到场地模型坐标，再按官方场地模型矩形归一化。

    数据集四角经 H 变换后约为 x=27.4 至 327.6、y=150 至 810，
    宽高比与 6.10m × 13.40m 的单打场地一致。
    """
    p = h @ np.array([x, y, 1.0])
    model_x = float(p[0] / p[2])
    model_y = float(p[1] / p[2])
    return (model_x - 27.4) / 300.2, (model_y - 150.0) / 660.0


def pct_table(counts: pd.Series, total: int, categories: list[str]) -> list[dict]:
    return [
        {'key': c, 'n': int(counts.get(c, 0)), 'pct': round(float(counts.get(c, 0) / total * 100), 1) if total else 0.0}
        for c in categories
    ]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--src', type=Path, default=DEFAULT_SRC)
    parser.add_argument('--site', type=Path, default=DEFAULT_SITE)
    parser.add_argument('--deliver', type=Path, default=DEFAULT_DELIVER)
    args = parser.parse_args()

    src = args.src
    data_dir = args.site / 'data'
    asset_dir = args.site / 'assets'
    data_dir.mkdir(parents=True, exist_ok=True)
    asset_dir.mkdir(parents=True, exist_ok=True)
    args.deliver.mkdir(parents=True, exist_ok=True)

    matches_meta = pd.read_csv(src / 'match.csv')
    homography = pd.read_csv(src / 'homography.csv')

    frames = []
    for csv_path in sorted(src.glob('*/set*.csv')):
        d = pd.read_csv(csv_path)
        d['video'] = csv_path.parent.name
        d['set_no'] = int(csv_path.stem.replace('set', ''))
        d['source_file'] = str(csv_path.relative_to(src))
        frames.append(d)
    shots = pd.concat(frames, ignore_index=True)
    shots['category'] = shots['type'].map(CATEGORY_MAP).fillna('未映射')
    shots['time_seconds'] = pd.to_timedelta(shots['time'].astype(str).str.strip(), errors='coerce').dt.total_seconds()

    # 每场比赛的 A/B 分别对应元数据中的 winner/loser。
    name_by_video = matches_meta.set_index('video')[['winner', 'loser']].to_dict('index')
    shots['player_name'] = shots.apply(
        lambda r: name_by_video.get(r['video'], {}).get('winner' if r['player'] == 'A' else 'loser', r['player']),
        axis=1,
    )

    # 回合表。比分字段是该回合结束后的比分，因此取每组最大值。
    rally_rows = []
    for (video, set_no, rally), g in shots.groupby(['video', 'set_no', 'rally'], sort=True):
        g = g.sort_values('ball_round')
        duration = None
        if g['time_seconds'].notna().any():
            duration = float(g['time_seconds'].max() - g['time_seconds'].min())
        last = g.iloc[-1]
        rally_rows.append({
            'match_id': int(matches_meta.loc[matches_meta.video == video, 'id'].iloc[0]) if (matches_meta.video == video).any() else None,
            'video': video,
            'set': int(set_no),
            'rally': int(rally),
            'shot_rows': int(len(g)),
            'ball_round_max': int(g['ball_round'].max()),
            'duration_seconds': round(duration, 1) if duration is not None and not math.isnan(duration) else None,
            'score_a': safe_int(g['roundscore_A'].max()),
            'score_b': safe_int(g['roundscore_B'].max()),
            'point_winner': first_valid(g['getpoint_player']),
            'last_type': str(last['type']),
            'last_category': str(last['category']),
            'lose_reason': first_valid(g['lose_reason']),
            'win_reason': first_valid(g['win_reason']),
        })
    rallies = pd.DataFrame(rally_rows)

    valid_rallies = rallies[rallies['point_winner'].isin(['A', 'B'])].copy()
    rally_lengths = rallies['ball_round_max'].astype(int)
    bins = [0, 5, 10, 15, 20, 25, 30, 40, 100]
    labels = ['1–5', '6–10', '11–15', '16–20', '21–25', '26–30', '31–40', '41+']
    rally_hist = pd.cut(rally_lengths, bins=bins, labels=labels, include_lowest=True, right=True).value_counts().reindex(labels, fill_value=0)

    set_stats = []
    for set_no, g in rallies.groupby('set'):
        set_stats.append({
            'set': int(set_no),
            'rallies': int(len(g)),
            'mean': round(float(g.ball_round_max.mean()), 2),
            'median': float(g.ball_round_max.median()),
            'p90': round(float(g.ball_round_max.quantile(0.9)), 1),
            'max': int(g.ball_round_max.max()),
            'mean_duration': round(float(g.duration_seconds.dropna().mean()), 1) if g.duration_seconds.notna().any() else None,
        })

    # 击球类型。
    known_shots = shots[shots.category.isin(CATEGORIES)].copy()
    type_counts = shots.category.value_counts()
    shot_overall = pct_table(type_counts, len(shots), CATEGORIES + ['未知球种'])
    role_shot = {}
    for role in ['A', 'B']:
        role_df = shots[shots.player == role]
        role_shot[role] = pct_table(role_df.category.value_counts(), len(role_df), CATEGORIES + ['未知球种'])

    raw_type_counts = [
        {'raw_type': k, 'category': CATEGORY_MAP.get(k, '未映射'), 'n': int(v)}
        for k, v in shots['type'].value_counts().items()
    ]

    # 最后一拍和丢分原因。
    last_by_winner = {}
    reason_by_winner = {}
    for winner in ['A', 'B']:
        wg = valid_rallies[valid_rallies.point_winner == winner]
        last_by_winner[winner] = pct_table(wg.last_category.value_counts(), len(wg), CATEGORIES + ['未知球种'])
        reasons = wg.lose_reason.fillna('未记录').value_counts()
        reason_by_winner[winner] = [{'reason': k, 'n': int(v)} for k, v in reasons.head(8).items()]

    # 相邻两拍：上一拍是对方来球，下一拍是当前球员的回应。
    trans_frames = []
    alternating_skipped = 0
    for _, g in shots.groupby(['video', 'set_no', 'rally']):
        g = g.sort_values('ball_round')
        if len(g) < 2:
            continue
        prev_cats = g['category'].shift(1)
        prev_players = g['player'].shift(1)
        ok = (
            (g['category'].isin(CATEGORIES))
            & (prev_cats.isin(CATEGORIES))
            & (prev_players != g['player'])
        )
        alternating_skipped += int(((prev_players == g['player']) & g['player'].notna() & prev_players.notna()).sum())
        t = pd.DataFrame({
            'prev_category': prev_cats[ok],
            'next_category': g.loc[ok, 'category'],
            'responder': g.loc[ok, 'player'],
            'video': g.loc[ok, 'video'],
        })
        trans_frames.append(t)
    transitions = pd.concat(trans_frames, ignore_index=True) if trans_frames else pd.DataFrame(columns=['prev_category', 'next_category', 'responder', 'video'])

    def matrix_for(responder=None):
        t = transitions if responder is None else transitions[transitions.responder == responder]
        mat = pd.crosstab(t.prev_category, t.next_category).reindex(index=CATEGORIES, columns=CATEGORIES, fill_value=0)
        rows = []
        for prev in CATEGORIES:
            total = int(mat.loc[prev].sum())
            rows.append({
                'prev': prev,
                'total': total,
                'cells': [{'next': n, 'n': int(mat.loc[prev, n]), 'pct': round(float(mat.loc[prev, n] / total * 100), 1) if total else 0.0} for n in CATEGORIES],
            })
        edges = []
        for prev in CATEGORIES:
            for nxt in CATEGORIES:
                n = int(mat.loc[prev, nxt])
                if n >= 20:
                    edges.append({'source': prev, 'target': nxt, 'n': n})
        edges.sort(key=lambda x: -x['n'])
        return {'rows': rows, 'edges': edges[:42]}

    transition_data = {'all': matrix_for(), 'A': matrix_for('A'), 'B': matrix_for('B')}

    # 落点归一化和网格。
    x_bins, y_bins = 34, 68
    court_facets = {'all': {}, 'A': {}, 'B': {}}
    for c in CATEGORIES:
        court_facets[f'cat_{c}'] = {}
    landing_valid = shots.dropna(subset=['landing_x', 'landing_y']).copy()
    in_count = 0
    out_count = 0
    for video, g in landing_valid.groupby('video'):
        hrow = homography[homography.video == video]
        if hrow.empty:
            continue
        h = build_homography(hrow.iloc[0])
        us, vs = [], []
        for x, y in zip(g.landing_x, g.landing_y):
            u, v = warp_point(h, float(x), float(y))
            us.append(u)
            vs.append(v)
        g = g.assign(norm_x=us, norm_y=vs)
        inside = (g.norm_x >= 0) & (g.norm_x <= 1) & (g.norm_y >= 0) & (g.norm_y <= 1)
        in_count += int(inside.sum())
        out_count += int((~inside).sum())
        gi = g[inside]
        ix = np.minimum((gi.norm_x * x_bins).astype(int), x_bins - 1)
        iy = np.minimum((gi.norm_y * y_bins).astype(int), y_bins - 1)
        for facet_key, subset in [('all', gi), ('A', gi[gi.player == 'A']), ('B', gi[gi.player == 'B'])]:
            sx = np.minimum((subset.norm_x * x_bins).astype(int), x_bins - 1)
            sy = np.minimum((subset.norm_y * y_bins).astype(int), y_bins - 1)
            counts = pd.Series(list(zip(sx, sy))).value_counts()
            court_facets[facet_key].update({f'{int(x)},{int(y)}': int(n) for (x, y), n in counts.items()})
        for cat in CATEGORIES:
            cs = gi[gi.category == cat]
            cx = np.minimum((cs.norm_x * x_bins).astype(int), x_bins - 1)
            cy = np.minimum((cs.norm_y * y_bins).astype(int), y_bins - 1)
            counts = pd.Series(list(zip(cx, cy))).value_counts()
            court_facets[f'cat_{cat}'].update({f'{int(x)},{int(y)}': int(n) for (x, y), n in counts.items()})

    court_data = {
        'xBins': x_bins,
        'yBins': y_bins,
        'mapped': int(len(landing_valid)),
        'inside': in_count,
        'outside': out_count,
        'missing': int(shots[['landing_x', 'landing_y']].isna().any(axis=1).sum()),
        'facets': court_facets,
    }

    # 球员汇总。
    player_rows = []
    for name, g in shots.groupby('player_name'):
        wins = int(((matches_meta.winner == name)).sum())
        losses = int(((matches_meta.loser == name)).sum())
        counts = g.category.value_counts()
        row = {
            'name': str(name),
            'wins': wins,
            'losses': losses,
            'shots': int(len(g)),
            'rallies': int(g.groupby(['video', 'set_no', 'rally']).ngroups),
        }
        for c in CATEGORIES + ['未知球种']:
            row[c] = int(counts.get(c, 0))
        player_rows.append(row)
    players = sorted(player_rows, key=lambda x: -x['shots'])

    # 比赛清单。
    match_list = []
    for _, r in matches_meta.sort_values(['year', 'month', 'day', 'id']).iterrows():
        match_list.append({
            'id': int(r.id),
            'video': r.video,
            'tournament': str(r.tournament),
            'round': str(r['round']),
            'date': f"{int(r.year)}-{int(r.month):02d}-{int(r.day):02d}",
            'sets': int(r['set']),
            'duration': None if pd.isna(r.duration) else int(r.duration),
            'winner': str(r.winner),
            'loser': str(r.loser),
        })

    # 重点案例：2022 世锦赛女单决赛。
    focus_video = 'Akane_YAMAGUCHI_CHEN_Yu_Fei_BWF_World_Championships_2022_Finals'
    focus_rallies = rallies[rallies.video == focus_video].copy()
    focus_sets = []
    for set_no, g in focus_rallies.groupby('set'):
        score_seq = [{'a': 0, 'b': 0, 'n': 0, 'w': ''}]
        for _, r in g.sort_values('rally').iterrows():
            score_seq.append({'a': r.score_a, 'b': r.score_b, 'n': r.ball_round_max, 'w': r.point_winner or ''})
        focus_sets.append({
            'set': int(set_no),
            'final': [int(g.score_a.max()), int(g.score_b.max())],
            'rallies': int(len(g)),
            'mean': round(float(g.ball_round_max.mean()), 1),
            'max': int(g.ball_round_max.max()),
            'sequence': score_seq,
        })

    duplicate_keys = int(shots.duplicated(['video', 'set_no', 'rally', 'ball_round']).sum())
    flaw_rally_count = int(shots.loc[shots['flaw'].notna(), ['video', 'set_no', 'rally']].drop_duplicates().shape[0]) if 'flaw' in shots.columns else 0
    overview = {
        'matches': int(matches_meta.video.nunique()),
        'sets': int(len(list(src.glob('*/set*.csv')))),
        'rallies': int(len(rallies)),
        'labeled_rallies': int(len(valid_rallies)),
        'shots': int(len(shots)),
        'players': int(pd.concat([matches_meta.winner, matches_meta.loser]).nunique()),
        'tournaments': int(matches_meta.tournament.nunique()),
        'duration': int(matches_meta.duration.dropna().sum()),
        'missing_landing': court_data['missing'],
        'unknown_type': int((shots.category == '未知球种').sum()),
        'duplicate_order_keys': duplicate_keys,
        'flaw_rallies': flaw_rally_count,
        'alternating_skipped': alternating_skipped,
        'year_counts': {str(int(k)): int(v) for k, v in matches_meta.year.value_counts().sort_index().items()},
    }

    data = {
        'meta': {
            'title': '羽迹',
            'subtitle': 'ShuttleSet22 羽毛球比赛数据观察',
            'generated_note': '由本地脚本从公开数据集 CSV 聚合生成，统计范围为当前仓库内的 58 场比赛文件。',
        },
        'overview': overview,
        'rally': {
            'hist': [{'label': str(k), 'n': int(v)} for k, v in rally_hist.items()],
            'mean': round(float(rally_lengths.mean()), 2),
            'median': float(rally_lengths.median()),
            'p90': round(float(rally_lengths.quantile(0.9)), 1),
            'max': int(rally_lengths.max()),
            'mean_duration': round(float(rallies.duration_seconds.dropna().mean()), 1),
            'set_stats': set_stats,
        },
        'shot': {
            'overall': shot_overall,
            'A': role_shot['A'],
            'B': role_shot['B'],
            'raw_types': raw_type_counts,
        },
        'ending': {
            'last_A': last_by_winner['A'],
            'last_B': last_by_winner['B'],
            'reason_A': reason_by_winner['A'],
            'reason_B': reason_by_winner['B'],
        },
        'transition': transition_data,
        'court': court_data,
        'players': players,
        'matches': match_list,
        'focus': {
            'video': focus_video,
            'winner': 'Akane YAMAGUCHI',
            'loser': 'CHEN Yu Fei',
            'sets': focus_sets,
        },
        'terms': TERMS,
        'sources': SOURCES,
    }

    (data_dir / 'yj-data.json').write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (asset_dir / 'data.js').write_text('window.YJ_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';', encoding='utf-8')

    # CSV 数据案例。
    matches_meta.to_csv(data_dir / 'matches.csv', index=False, encoding='utf-8-sig')
    rallies.to_csv(data_dir / 'rallies.csv', index=False, encoding='utf-8-sig')
    shots_export_cols = [
        'video', 'set_no', 'rally', 'ball_round', 'time', 'player', 'player_name', 'server',
        'type', 'category', 'roundscore_A', 'roundscore_B', 'landing_x', 'landing_y',
        'landing_area', 'player_location_x', 'player_location_y', 'lose_reason', 'getpoint_player'
    ]
    shots[shots_export_cols].to_csv(data_dir / 'shots.csv', index=False, encoding='utf-8-sig')
    pd.DataFrame(shot_overall).to_csv(data_dir / 'shot-category-summary.csv', index=False, encoding='utf-8-sig')
    transitions.to_csv(data_dir / 'transition-pairs.csv', index=False, encoding='utf-8-sig')
    landing_bins = []
    for facet, bins_dict in court_data['facets'].items():
        for xy, n in bins_dict.items():
            x, y = xy.split(',')
            landing_bins.append({'facet': facet, 'x_bin': int(x), 'y_bin': int(y), 'count': n})
    pd.DataFrame(landing_bins).to_csv(data_dir / 'landing-bins.csv', index=False, encoding='utf-8-sig')
    pd.DataFrame(players).to_csv(data_dir / 'player-summary.csv', index=False, encoding='utf-8-sig')
    pd.DataFrame(match_list).to_csv(data_dir / 'match-list-clean.csv', index=False, encoding='utf-8-sig')

    readme = f'''# 羽迹数据口径

## 样本范围
当前数据来自 ShuttleSet22 目录中的 {overview['matches']} 场比赛、{overview['sets']} 个局文件，共 {overview['shots']} 条击球记录、{overview['rallies']} 个回合分组。

## 主键
- 比赛：`video` 或 `match_id`。
- 局：`set_no`。
- 回合：`rally`。
- 回合内击球顺序：`ball_round`。
- 一条击球记录由 `video + set_no + rally + ball_round` 定位；原始数据中有 {overview['duplicate_order_keys']} 个重复顺序键，分析时保留原始行并在网站中说明。

## A/B 与球员姓名
数据集说明中，A 为该场比赛获胜球员，B 为负方球员。脚本通过 `match.csv` 的 `winner`、`loser` 字段生成 `player_name`。因此 A/B 比较的是“本场胜方记录”和“本场负方记录”，不是固定球员的长期水平。

## 回合指标
- 拍数：默认使用该回合最大的 `ball_round`。
- 有得分标签的回合：`getpoint_player` 为 A 或 B，共 {overview['labeled_rallies']} 个。
- 回合时长：同一回合第一拍到最后一拍的时间差，不包含发球前停顿和死球时间。
- 比分：原始比分为该回合结束后的比分，因此每个回合取组内最大值。

## 球种合并
原始 18 类标签合并为 7 个展示类：发球、高远球、吊球、杀球、网前球、挑球、平抽快推。`未知球种` 单独计数，不强行归入某一类。完整映射见 `shot-category-summary.csv` 和网站数据说明页。

## 战术相邻拍
战术矩阵统计同一回合内相邻两拍。由于羽毛球击球方交替，上一拍通常是对方来球，下一拍是当前球员的回应。矩阵不统计同一球员连续击球。

## 落点坐标
脚本读取 `homography.csv` 中数据集提供的单应矩阵，把图像坐标变换到场地模型坐标，再按场地矩形 x=27.4 至 327.6、y=150 至 810 归一化。网格为 {x_bins} × {y_bins}。{court_data['inside']} 个落点落在标准场地范围内，{court_data['outside']} 个在范围外，另有 {court_data['missing']} 条缺少落点坐标。原始数据中带 `flaw` 标记的回合有 {flaw_rally_count} 个，当前描述统计保留这些回合，并在此说明，未按机器学习任务的清洗规则整段删除。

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
'''
    (data_dir / 'README.md').write_text(readme, encoding='utf-8')

    # Excel 数据案例。
    xlsx_path = args.deliver / '羽迹_数据案例.xlsx'
    with pd.ExcelWriter(xlsx_path, engine='openpyxl') as writer:
        pd.DataFrame([{'指标': k, '值': v} for k, v in overview.items() if not isinstance(v, dict)]).to_excel(writer, sheet_name='样本概览', index=False)
        matches_meta.to_excel(writer, sheet_name='比赛元数据', index=False)
        rallies.to_excel(writer, sheet_name='回合汇总', index=False)
        pd.DataFrame(shot_overall).to_excel(writer, sheet_name='球种分布', index=False)
        transitions.to_excel(writer, sheet_name='相邻击球对', index=False)
        pd.DataFrame(landing_bins).to_excel(writer, sheet_name='落点网格', index=False)
        pd.DataFrame(players).to_excel(writer, sheet_name='球员汇总', index=False)
        pd.DataFrame(raw_type_counts).to_excel(writer, sheet_name='原始球种', index=False)
        pd.DataFrame(TERMS).to_excel(writer, sheet_name='多语言术语', index=False)

    # 同时复制 CSV 和 README 到交付目录。
    for p in data_dir.iterdir():
        if p.is_file() and p.suffix in {'.csv', '.md', '.json'}:
            shutil.copy2(p, args.deliver / p.name)

    print(json.dumps({
        'overview': overview,
        'rally_mean': data['rally']['mean'],
        'transition_pairs': len(transitions),
        'players': len(players),
        'xlsx': str(xlsx_path),
        'data_js_kb': round((asset_dir / 'data.js').stat().st_size / 1024, 1),
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
