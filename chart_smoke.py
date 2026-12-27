"""Public chart schema check. Only metadata and counts, never audio or note data."""
import requests, json, importlib.metadata
from collections import Counter
from rg_converters.format import sus
from rg_converters.format.sonolus_leveldata import next_sekai

print(importlib.metadata.version('rg-converters'))
data=requests.get('https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/data/music_meta/music_metas.json',timeout=30).json()
for song in (520,2,1):
    meta=next((x for x in data if x['music_id']==song and x['difficulty']=='master'),{})
    print(song,meta.get('music_time'),meta.get('fever_end_time'))
    r=requests.get(f'https://storage.pjsk.moe/storage/jp/music/music_score/{song:04d}_01/master.txt',timeout=20)
    if not r.ok: print(r.status_code);continue
    score=sus.load(r.content)
    print([x for x in dir(score) if not x.startswith('_')])
    output,_=next_sekai.dumps(score,next_sekai.ExportOptions(compressed=False))
    level=json.loads(output)
    print(level.get('bgmOffset'),Counter(x['archetype'] for x in level['entities']))
    print([(x['archetype'],{d['name']:d.get('value') for d in x['data']}) for x in level['entities'] if x['archetype'] in ('Skill','FeverChance','FeverStart','#BPM_CHANGE')][:12])
