"""Publish chart measurements separately from formula-driven source tabs."""
import bisect
import gzip
import io
import json
import math
import os
import re
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import urlsplit

MODES = dict(zip(('ez','nm','hr','ex','ms','ap'), ('easy','normal','hard','expert','master','append')))
SEGMENTS = [f'skill{i}' for i in range(1,7)] + ['feverChance','fever']
FIELDS = ["source","songId","difficulty","chartKey","songSeconds","lastNoteSeconds","totalNoteCount","tap","flick","trace","holdStart","holdEnd","holdTick","hiddenTick","bpmMin","bpmMax","skill1Start","skill1End","skill1Seconds","skill1Notes","skill1Weight","skill2Start","skill2End","skill2Seconds","skill2Notes","skill2Weight","skill3Start","skill3End","skill3Seconds","skill3Notes","skill3Weight","skill4Start","skill4End","skill4Seconds","skill4Notes","skill4Weight","skill5Start","skill5End","skill5Seconds","skill5Notes","skill5Weight","skill6Start","skill6End","skill6Seconds","skill6Notes","skill6Weight","feverChanceStart","feverChanceEnd","feverChanceSeconds","feverChanceNotes","feverChanceWeight","feverStart","feverEnd","feverSeconds","feverNotes","feverWeight","version"]
VERSION = 'v1'
TAB = 'CHART_METADATA'
BOOK = '1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak'
CATEGORIES = FIELDS[7:14]

def classify(name):
    if name == 'TransientHiddenTickNote': return 'hiddenTick', .1
    if not name.startswith(('Normal','Critical')) or not name.endswith('Note'): return None
    critical = name.startswith('Critical')
    if 'Tick' in name: return 'holdTick', .1
    if 'Head' in name: kind = 'holdStart'
    elif 'Flick' in name: kind = 'flick'
    elif 'Trace' in name: kind = 'trace'
    elif 'Tail' in name: kind = 'holdEnd'
    elif 'Tap' in name: kind = 'tap'
    else: raise ValueError('Unsupported note type')
    return kind, (3 if 'Flick' in name else 2) if critical else 1

def measure(level,meta=None,expected=None):
    meta=meta or {}
    events=[]; tempos={}
    for entity in level['entities']:
        typ=entity['archetype']
        if typ not in ('#BPM_CHANGE','Skill','FeverChance','FeverStart','FeverEnd') and not classify(typ): continue
        data={x['name']:x.get('value') for x in entity['data']}
        if data.get('isFake'): continue
        beat=float(data['#BEAT'])
        if not math.isfinite(beat): raise ValueError('Invalid beat')
        if typ=='#BPM_CHANGE':
            bpm=float(data['#BPM'])
            if not 0<bpm<100000: raise ValueError('Invalid tempo')
            tempos[beat]=bpm
        else: events.append((beat,typ,data.get('duration')))
    beats=sorted(tempos)
    if not beats or beats[0]!=0: raise ValueError('No initial tempo')
    times=[0.]
    for a,b in zip(beats,beats[1:]): times.append(times[-1]+(b-a)*60/tempos[a])
    notes=[]; marks={}
    for beat,typ,duration in sorted(events,key=lambda e:e[0]):
        i=max(0,bisect.bisect_right(beats,beat)-1)
        t=times[i]+(beat-beats[i])*60/tempos[beats[i]]
        note=classify(typ)
        if note: notes.append((t,*note))
        else: marks.setdefault(typ,[]).append((t,duration))
    if not notes or (expected and len(notes)!=expected): raise ValueError('Combo mismatch')
    counts=Counter(x[1] for x in notes)
    result={k:counts[k] for k in CATEGORIES}
    result.update(totalNoteCount=len(notes),lastNoteSeconds=round(notes[-1][0],4),
                  bpmMin=min(tempos.values()),bpmMax=max(tempos.values()))
    if meta.get('music_time',0)>0: result['songSeconds']=meta['music_time']
    total=sum(x[2] for x in notes)
    def segment(key,start,end):
        result[key+'Start']=round(start,4)
        if not end or end<=start: return
        selected=[w for t,_,w in notes if start-1e-7<=t<end-1e-7]
        result[key+'End']=round(end,4)
        result[key+'Seconds']=round(end-start,4)
        result[key+'Notes']=len(selected)
        if key!='feverChance': result[key+'Weight']=round(100*sum(selected)/total,5)
    for i,(start,duration) in enumerate(marks.get('Skill',[])[:6]):
        segment(SEGMENTS[i],start,start+(duration or 5))
    chance=marks.get('FeverChance',[])
    active=marks.get('FeverStart',[])
    if len(chance)==len(active)==1 and chance[0][0]<active[0][0]:
        start,duration=active[0]
        segment('feverChance',chance[0][0],start)
        end=meta.get('fever_end_time') or (start+duration if duration else None)
        if marks.get('FeverEnd'): end=marks['FeverEnd'][0][0]
        segment('fever',start,end)
    return result

def official_chart(raw):
    from rg_converters.format import sus
    from rg_converters.format.sonolus_leveldata import next_sekai
    score=sus.load(raw)
    output,_=next_sekai.dumps(score,next_sekai.ExportOptions(compressed=False))
    return json.loads(output)
