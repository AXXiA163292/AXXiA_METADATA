"""Validate released chart metadata only. No audio or user content is read."""
import requests, json, gzip
from chart_metadata import measure,official_chart
from rg_converters.format.sonolus_leveldata import next_sekai
data=requests.get('https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/data/music_meta/music_metas.json',timeout=30).json()
for song in (520,2):
    meta=next(x for x in data if x['music_id']==song and x['difficulty']=='master')
    r=requests.get(f'https://storage.pjsk.moe/storage/jp/music/music_score/{song:04d}_01/master.txt',timeout=20)
    r.raise_for_status()
    print(song,measure(official_chart(r.content),meta))
items=requests.get('https://untitledcharts.com/sonolus/levels/list',timeout=15).json()['items']
for item in items[:3]:
    info=requests.get('https://api.untitledcharts.com/v1/charts/'+item['name'].removeprefix('UnCh-'),timeout=15)
    print('API',info.status_code)
    if info.ok:
        obj=info.json()
        print(sorted(obj),sorted(obj.get('files',{}).get('music',{})))
    url=item['data']['url']
    assert url.startswith('https://cdn.untitledcharts.com/')
    raw=requests.get(url,timeout=15).content
    level=json.loads(gzip.decompress(raw) if raw.startswith(b'\\x1f\\x8b') else raw)
    print('measured',measure(level)['totalNoteCount'])
    score=next_sekai.load(raw,next_sekai.ImportOptions(error_on_unsupported_feature=False))
    print('reference combo',score.combo_count() if callable(score.combo_count) else score.combo_count)
