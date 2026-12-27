"""Validate released chart metadata only. No audio or user content is read."""
import requests, json, gzip
from chart_metadata import measure,official_chart
from rg_converters.format.sonolus_leveldata import next_sekai
data=requests.get('https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/data/music_meta/music_metas.json',timeout=30).json()
for song in (520,2):
    meta=next(x for x in data if x['music_id']==song and x['difficulty']=='master')
    r=requests.get(f'https://storage.pjsk.moe/storage/jp/music/music_score/{song:04d}_01/master.txt',timeout=20)
    r.raise_for_status()
    level=official_chart(r.content)
    print(song,measure(level,meta))
    if song==520:
        from collections import Counter
        events=[(next(d['value'] for d in x['data'] if d['name']=='#BEAT')*60/220,x['archetype']) for x in level['entities'] if x['archetype'].endswith('Note') and x['archetype']!='AnchorNote']
        for start,end in [(0,200)]+[(beat*60/220,beat*60/220+5) for beat in [36,84,132,180,228,332]]+[(325*60/220,meta['fever_end_time'])]:
            print('counts',dict(Counter(n for t,n in events if start<=t<end)))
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
    level=json.loads(gzip.decompress(raw) if raw.startswith(bytes([31,139])) else raw)
    print('measured',measure(level)['totalNoteCount'])
    score=next_sekai.load(raw,next_sekai.ImportOptions(error_on_unsupported_feature=False))
    print('reference combo',score.combo_count() if callable(score.combo_count) else score.combo_count)
