"""生成《羽迹》案例库数据。

历史比赛只输出人工核验的档案信息；ShuttleSet22 内比赛输出回合统计、
比分序列、关键长回合和一条代表性回合的逐拍序列。
"""
from __future__ import annotations

import ast
import json
import math
from pathlib import Path

import numpy as np
import pandas as pd

def _default_root() -> Path:
    local = Path('/home/user/Doubao/chats/38460916754873346')
    return local if local.exists() else Path.cwd()


ROOT = _default_root()
SRC = ROOT / 'work/data/CoachAI-Projects/CoachAI-Challenge-IJCAI2023/ShuttleSet22/set'
if not SRC.exists():
    SRC = ROOT / 'ShuttleSet22' / 'set'
SITE = ROOT / 'site-yvji' if (ROOT / 'site-yvji').exists() else ROOT
MANIFEST = ROOT / 'work/yj_case_manifest.json'
if not MANIFEST.exists():
    MANIFEST = SITE / 'data' / 'case-manifest.json'

CATEGORY_MAP = {
    '發長球': '发球', '發短球': '发球',
    '長球': '高远球', '切球': '吊球', '過度切球': '吊球', '過渡切球': '吊球',
    '殺球': '杀球', '點扣': '杀球',
    '放小球': '网前球', '擋小球': '网前球', '勾球': '网前球',
    '挑球': '挑球', '防守回挑': '挑球',
    '推球': '平抽快推', '撲球': '平抽快推', '平球': '平抽快推',
    '小平球': '平抽快推', '後場抽平球': '平抽快推', '防守回抽': '平抽快推',
    '未知球種': '未知球种',
}
CATEGORIES = ['发球', '高远球', '吊球', '杀球', '网前球', '挑球', '平抽快推']
CN_NAMES = {
    'Viktor AXELSEN': '安赛龙',
    'Kunlavut VITIDSARN': '昆拉武特',
    'LEE Zii Jia': '李梓嘉',
    'Kento MOMOTA': '桃田贤斗',
    'SHI Yuqi': '石宇奇',
    'SHI_Yu Qi': '石宇奇',
    'HE Bingjiao': '何冰娇',
    'CHEN Yufei': '陈雨菲',
}


def cn_name(name: str) -> str:
    return CN_NAMES.get(name, str(name).replace('_', ' '))


def safe_int(v, default=0):
    try:
        if pd.isna(v):
            return default
        return int(v)
    except Exception:
        return default


def first_valid(s):
    v = s.dropna()
    return v.iloc[0] if len(v) else None


def homography_matrix(row):
    h = np.array(ast.literal_eval(row.homography_matrix), dtype=float)
    return h / h[2, 2]


def warp(h, x, y):
    p = h @ np.array([x, y, 1.0])
    mx, my = p[0] / p[2], p[1] / p[2]
    return round((mx - 27.4) / 300.2, 4), round((my - 150.0) / 660.0, 4)


def shot_dict(row, h):
    landing = None
    lx, ly = row.get('landing_x'), row.get('landing_y')
    if pd.notna(lx) and pd.notna(ly) and h is not None:
        try:
            x, y = warp(h, float(lx), float(ly))
            if -0.25 <= x <= 1.25 and -0.25 <= y <= 1.25:
                landing = [x, y]
        except Exception:
            landing = None
    return {
        'round': safe_int(row.get('ball_round')),
        'player': cn_name(str(row.get('player_name', row.get('player', '')))),
        'role': str(row.get('player', '')),
        'type': str(row.get('type', '')),
        'category': CATEGORY_MAP.get(str(row.get('type', '')), '未知球种'),
        'landing': landing,
    }


def build_data_case(case, matches, homography):
    video = case['video']
    mrow = matches[matches.video == video]
    if mrow.empty:
        raise FileNotFoundError(video)
    meta = mrow.iloc[0]
    hrow = homography[homography.video == video]
    h = homography_matrix(hrow.iloc[0]) if not hrow.empty else None
    name_map = {'A': meta.winner, 'B': meta.loser}

    frames = []
    match_dir = SRC / video
    for path in sorted(match_dir.glob('set*.csv')):
        d = pd.read_csv(path)
        d['set_no'] = int(path.stem.replace('set', ''))
        frames.append(d)
    shots = pd.concat(frames, ignore_index=True)
    shots['category'] = shots['type'].map(CATEGORY_MAP).fillna('未知球种')
    shots['player_name'] = shots['player'].map(name_map).fillna(shots['player'])

    rallies = []
    grouped = shots.groupby(['set_no', 'rally'], sort=True)
    for (set_no, rally), g in grouped:
        g = g.sort_values('ball_round')
        last = g.iloc[-1]
        rallies.append({
            'set': int(set_no),
            'rally': int(rally),
            'length': int(g.ball_round.max()),
            'score_a': safe_int(last.roundscore_A),
            'score_b': safe_int(last.roundscore_B),
            'winner': str(first_valid(g.getpoint_player) or ''),
            'last_category': str(last.category),
            'last_type': str(last.type),
            'lose_reason': None if pd.isna(last.get('lose_reason')) else str(last.get('lose_reason')),
        })
    rdf = pd.DataFrame(rallies)

    sets = []
    for set_no, g in rdf.groupby('set'):
        last = g.sort_values('rally').iloc[-1]
        seq = [{'a': 0, 'b': 0, 'rally': 0, 'length': 0, 'winner': ''}]
        for _, x in g.sort_values('rally').iterrows():
            seq.append({
                'a': int(x.score_a), 'b': int(x.score_b),
                'rally': int(x.rally), 'length': int(x.length),
                'winner': x.winner,
            })
        sets.append({
            'set': int(set_no),
            'final': [int(last.score_a), int(last.score_b)],
            'rallies': int(len(g)),
            'mean_length': round(float(g.length.mean()), 1),
            'max_length': int(g.length.max()),
            'sequence': seq,
        })

    top = rdf.sort_values(['length', 'set', 'rally'], ascending=[False, True, True]).head(6)
    key_rallies = []
    for _, x in top.iterrows():
        key_rallies.append({
            'set': int(x.set), 'rally': int(x.rally), 'length': int(x.length),
            'score': [int(x.score_a), int(x.score_b)],
            'winner': x.winner, 'last_category': x.last_category,
            'last_type': x.last_type, 'lose_reason': x.lose_reason,
        })

    featured_ref = key_rallies[0]
    fg = shots[(shots.set_no == featured_ref['set']) & (shots.rally == featured_ref['rally'])].sort_values('ball_round')
    featured = {
        **featured_ref,
        'shots': [shot_dict(row, h) for _, row in fg.iterrows()],
    }

    cat_counts = shots.category.value_counts().to_dict()
    categories = [{'key': c, 'n': int(cat_counts.get(c, 0)),
                   'pct': round(100 * cat_counts.get(c, 0) / len(shots), 1)}
                  for c in CATEGORIES + ['未知球种']]
    role_categories = {}
    for role in ['A', 'B']:
        rg = shots[shots.player == role]
        vc = rg.category.value_counts()
        role_categories[role] = {
            'name': cn_name(name_map[role]),
            'total': int(len(rg)),
            'items': [{'key': c, 'n': int(vc.get(c, 0)),
                       'pct': round(100 * vc.get(c, 0) / max(1, len(rg)), 1)}
                      for c in CATEGORIES + ['未知球种']],
        }

    return {
        **case,
        'data_depth': 'shot_level',
        'tournament': str(meta.tournament),
        'round': str(meta['round']),
        'duration_minutes': safe_int(meta.duration),
        'winner': cn_name(str(meta.winner)),
        'loser': cn_name(str(meta.loser)),
        'players_cn': [cn_name(x) for x in case['players']],
        'totals': {
            'shots': int(len(shots)),
            'rallies': int(len(rdf)),
            'sets': int(len(sets)),
            'mean_length': round(float(rdf.length.mean()), 1),
            'median_length': float(rdf.length.median()),
            'max_length': int(rdf.length.max()),
        },
        'sets': sets,
        'categories': categories,
        'role_categories': role_categories,
        'key_rallies': key_rallies,
        'featured_rally': featured,
    }


def main():
    global SRC, SITE, MANIFEST
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--src', type=Path, default=SRC)
    parser.add_argument('--site', type=Path, default=SITE)
    parser.add_argument('--manifest', type=Path, default=MANIFEST)
    args = parser.parse_args()

    SRC, SITE, MANIFEST = args.src, args.site, args.manifest
    manifest = json.loads(MANIFEST.read_text(encoding='utf-8'))
    matches = pd.read_csv(SRC / 'match.csv')
    homography = pd.read_csv(SRC / 'homography.csv')
    data_cases = []
    for case in manifest['data_cases']:
        print('build', case['id'])
        data_cases.append(build_data_case(case, matches, homography))

    archive_cases = []
    for c in manifest['archive_cases']:
        archive_cases.append({
            **c,
            'players_cn': c['players'],
            'data_depth': 'archive',
            'score_text': ' / '.join(f'{a}-{b}' for a, b in c['score']),
        })

    payload = {
        'meta': {
            'title': '羽迹案例库',
            'archive_note': '2008、2011、2012 年林李比赛没有逐拍坐标数据，只呈现官方报道可核验的比分和关键节点。',
            'data_note': '2021 至 2022 年比赛来自 ShuttleSet22，A/B 为当场胜方和负方角色。',
        },
        'archive_cases': archive_cases,
        'data_cases': data_cases,
        'context_modules': manifest.get('context_modules', []),
    }
    out_json = SITE / 'data/cases.json'
    out_js = SITE / 'assets/cases-data.js'
    out_json.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding='utf-8')
    out_js.write_text('window.YJ_CASES = ' + json.dumps(payload, ensure_ascii=False) + ';\n', encoding='utf-8')
    script_copy = SITE / 'scripts/yj_case_pipeline.py'
    script_copy.parent.mkdir(parents=True, exist_ok=True)
    script_copy.write_text(Path(__file__).read_text(encoding='utf-8'), encoding='utf-8')
    print(out_json, out_json.stat().st_size)
    print(out_js, out_js.stat().st_size)


if __name__ == '__main__':
    main()
