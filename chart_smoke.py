"""Public chart reference before publishing. No music or player data."""
from chart_metadata import measure,official_chart,fetch
level=official_chart(fetch('https://storage.pjsk.moe/storage/jp/music/music_score/0520_01/master.txt',5000000))
row=measure(level,{'fever_end_time':99.54545454545455},1058)
assert [row[k] for k in ('tap','flick','trace','holdStart','holdEnd','holdTick','hiddenTick')]==[557,127,36,104,46,12,176]
assert [row[f'skill{i}Notes'] for i in range(1,7)]==[56,31,41,48,46,48]
assert [round(row[f'skill{i}Weight'],1) for i in range(1,7)]==[5.9,2.4,3.5,5.2,4.8,6.1]
print('Reference validated',row)

# Compare segment edges across independent reference songs.
from collections import Counter
import json
metas=json.loads(fetch('https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/data/music_meta/music_metas.json',24000000))
for num,target in [(696,115),(520,136),(375,108),(45,130),(552,151),(459,126),(417,92)]:
    try:
        lvl=official_chart(fetch(f'https://storage.pjsk.moe/storage/jp/music/music_score/{num:04d}_01/master.txt',5000000))
        meta=next(m for m in metas if m['music_id']==num and m['difficulty']=='master')
        from chart_metadata import timeline,SEGMENTS
        notes,marks,_=timeline(lvl)
        start=marks['FeverChance'][0][0]
        end=marks['FeverStart'][0][0]
        print('chance',num,target,[(x,y) for x in [0,.001,.1,.25,.5,.75,1,1.25,1.5,2] for y in [0,.001,.1,.25,.5,.75,1,1.25,1.5,2] if sum(start+x-1e-7<=t<=end-y+1e-7 for t,_,_ in notes)==target])
        out=measure(lvl,meta)
        if num in [520,696]:
            for i,(a,_) in enumerate(marks['Skill']):
                print('edges',num,i,[(x,y,sum(a+x-1e-7<=t<=a+5-y+1e-7 for t,_,_ in notes)) for x,y in [(0,0),(.001,0),(0,.001),(0,.05),(.05,0),(.1,0),(0,.1)]])
        print(num,[(out[k+'Notes'],round(out[k+'Weight'],1)) for k in SEGMENTS if k!='feverChance'])
    except Exception as e: print(num,type(e).__name__,str(e)[:80])
