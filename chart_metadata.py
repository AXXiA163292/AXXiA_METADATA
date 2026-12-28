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


MODES = dict(zip(('ez','nm','hr','ex','ms','ap'), ('easy','normal','hard','expert','master','append')))
SEGMENTS = [f'skill{i}' for i in range(1,7)] + ['feverChance','fever']
FIELDS = ["source","songId","difficulty","chartKey","songSeconds","lastNoteSeconds","totalNoteCount","tap","flick","trace","holdStart","holdEnd","holdTick","hiddenTick","bpmMin","bpmMax","skill1Start","skill1End","skill1Seconds","skill1Notes","skill1Weight","skill2Start","skill2End","skill2Seconds","skill2Notes","skill2Weight","skill3Start","skill3End","skill3Seconds","skill3Notes","skill3Weight","skill4Start","skill4End","skill4Seconds","skill4Notes","skill4Weight","skill5Start","skill5End","skill5Seconds","skill5Notes","skill5Weight","skill6Start","skill6End","skill6Seconds","skill6Notes","skill6Weight","feverChanceStart","feverChanceEnd","feverChanceSeconds","feverChanceNotes","feverChanceWeight","feverStart","feverEnd","feverSeconds","feverNotes","feverWeight","version"]
VERSION = 'v3'
TAB = 'CHART_METADATA'
BOOK = '1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak'
CATEGORIES = FIELDS[7:14]

def classify(name):
    if name == 'TransientHiddenTickNote': return 'hiddenTick', .1
    if not name.startswith(('Normal','Critical')) or not name.endswith('Note'): return None
    critical = name.startswith('Critical')
    if 'Tick' in name: return 'holdTick', .2 if critical else .1
    if 'Head' in name: kind = 'holdStart'
    elif 'Flick' in name: kind = 'flick'
    elif 'Trace' in name: kind = 'trace'
    elif 'Tail' in name: kind = 'holdEnd'
    elif 'Tap' in name: kind = 'tap'
    else: raise ValueError('Unsupported note type')
    if 'Trace' in name and 'Flick' not in name: return kind, .2 if critical else .1
    return kind, (3 if 'Flick' in name else 2) if critical else 1

def timeline(level):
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
    return notes,marks,tempos

def measure(level,meta=None,expected=None):
    meta=meta or {}
    notes,marks,tempos=timeline(level)
    if not notes or (expected and len(notes)!=expected): raise ValueError('Combo mismatch')
    counts=Counter(x[1] for x in notes)
    result={k:counts[k] for k in CATEGORIES}
    result.update(totalNoteCount=len(notes),lastNoteSeconds=round(notes[-1][0],4),
                  bpmMin=min(tempos.values()),bpmMax=max(tempos.values()))
    if meta.get('music_time',0)>0: result['songSeconds']=meta['music_time']
    total=sum(x[2] for x in notes)
    def segment(key,start,end,weights=None):
        result[key+'Start']=round(start,4)
        if end is None or end<start: return
        selected=weights if weights is not None else [w for t,_,w in notes if start-1e-7<=t<end-1e-7]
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
        # MoeSekai chart stats display the whole charge interval but only
        # its first 90% counts. Fever ends on the last eligible note.
        begin=chance[0][0]
        cutoff=begin+.9*(start-begin)
        segment('feverChance',begin,start,[w for t,_,w in notes if begin-1e-7<=t<cutoff-1e-7])
        if meta.get('project_sekai'):
            active_notes=[(t,w) for t,_,w in notes if t>=start-1e-7][:len(notes)//10]
            if active_notes: segment('fever',start,active_notes[-1][0],[w for _,w in active_notes])
        else:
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

def fetch(url,limit):
    import requests
    import time
    for attempt in range(4):
        try:
            return fetch_once(url,limit)
        except (requests.RequestException,ValueError) as exc:
            if isinstance(exc,ValueError) and str(exc) not in ('Chart HTTP 429','Chart HTTP 500','Chart HTTP 502','Chart HTTP 503','Chart HTTP 504'): raise
            if attempt==3: raise
            time.sleep(2**attempt)

def fetch_once(url,limit):
    import requests
    with requests.get(url,timeout=(6,20),stream=True,allow_redirects=False) as response:
        if response.status_code!=200: raise ValueError('Chart HTTP '+str(response.status_code))
        buf=bytearray()
        for block in response.iter_content(65536):
            if len(buf)+len(block)>limit: raise ValueError('Large response')
            buf.extend(block)
        return bytes(buf)

def unpack(raw):
    if raw.startswith(bytes([31,139])):
        with gzip.GzipFile(fileobj=io.BytesIO(raw)) as stream: raw=stream.read(24*1024*1024+1)
    if len(raw)>24*1024*1024: raise ValueError('Large chart')
    return json.loads(raw)

def tasks(book,meta):
    for row in book.worksheet('jp_musicDifficulties').get('B2:F'):
        if len(row)<5 or not row[0].isdigit() or not row[4].isdigit(): continue
        sid,diff=row[:2]
        mode=next((k for k,v in MODES.items() if v==diff),None)
        if not mode: continue
        key=f'{sid}:{mode}:{row[4]}'
        yield ('official',sid,mode,key),f'https://storage.pjsk.moe/storage/jp/music/music_score/{int(sid):04d}_01/{diff}.txt',{**meta.get((sid,diff),{}),'project_sekai':True},int(row[4])
    aliases={v:k for k,v in MODES.items()} | {k:k for k in MODES} | {'mas':'ms','app':'ap','exp':'ex'}
    custom=book.worksheet('custom')
    columns=custom.batch_get(['A2:A','I2:J','M2:M','Q2:Q','AF2:AF'])
    for i,ident in enumerate(columns[0]):
        def field(j,k=0):
            return columns[j][i][k] if i<len(columns[j]) and k<len(columns[j][i]) else ''
        row=['']*32
        row[0],row[8],row[9],row[12],row[16],row[31]=field(0),field(1),field(1,1),field(2),field(3),field(4)
        sid,url=row[0],row[16]
        if not re.fullmatch(r'[A-Za-z0-9_-]{1,64}',sid) or row[12].lower()=='private': continue
        if not re.fullmatch(r'https://cdn\.untitledcharts\.com/[a-fA-F0-9/]+',url): continue
        override=row[31] if len(row)>31 else ''
        match=re.search(r'(?im)^\s*(?:Difficulty\s*[•:]|Custom Tags:)\s*(\w+)',row[9])
        mode=next((aliases[v.lower()] for v in (override,row[8],match[1] if match else '') if v.lower() in aliases),'')
        if not mode: continue
        yield ('custom',sid,mode,url.rsplit('/',1)[1]),url,{},None

def calculate(task):
    identity,url,meta,expected=task
    try:
        raw=fetch(url,5*1024*1024)
        if identity[0]=='official': level=official_chart(raw)
        else:
            from rg_converters.format.sonolus_leveldata import next_sekai
            level=unpack(raw)
            score=next_sekai.load(raw,next_sekai.ImportOptions(error_on_unsupported_feature=False))
            expected=score.combo_count() if callable(score.combo_count) else score.combo_count
            if not expected: raise ValueError('No verified combo')
        values=measure(level,meta,expected)
        return [*identity,*[values.get(k,'') for k in FIELDS[4:-1]],VERSION]
    except Exception as exc:
        return type(exc).__name__+(' '+str(exc) if type(exc)==ValueError and str(exc) in ('Combo mismatch','Chart HTTP 404','Chart HTTP 429','No initial tempo') else '')

def main():
    import gspread
    book=gspread.service_account_from_dict(json.loads(os.environ['GCP_SA_KEY'])).open_by_key(BOOK)
    dest=book.worksheet(TAB)
    rows=dest.get('A1:BE',value_render_option='UNFORMATTED_VALUE')
    if not rows or rows[0]!=FIELDS: raise RuntimeError('Unexpected metadata headers')
    meta={(str(x['music_id']),x['difficulty']):x for x in json.loads(fetch('https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/data/music_meta/music_metas.json',24000000))}
    todo={task[0]:task for task in tasks(book,meta)}
    if len(todo)<1000: raise RuntimeError('Incomplete master data')
    old={tuple(map(str,r[:4])):(i,r) for i,r in enumerate(rows[1:],2) if len(r)==len(FIELDS)}
    pending=[v for k,v in todo.items() if k not in old or old[k][1][-1]!=VERSION]
    pending.sort(key=lambda t:(t[0][1]!='696',t[0][0]!='custom',list(('ms','ex','ap','hr','nm','ez')).index(t[0][2])))
    print('Charts',len(todo),'pending',len(pending),flush=True)
    pos=len(rows)+1
    errors=Counter(); counts=Counter()
    for start in range(0,len(pending),150):
        batch=pending[start:start+150]
        with ThreadPoolExecutor(max_workers=5) as pool:
            result=list(pool.map(calculate,batch))
        changes=[]; fresh=[]
        for task,row in zip(batch,result):
            if isinstance(row,str): errors[row]+=1;continue
            key=task[0]
            counts[key[0]]+=1
            if key in old: changes.append({'range':f'A{old[key][0]}:BE{old[key][0]}','values':[row]})
            else: fresh.append(row)
        if fresh:
            if pos+len(fresh)-1>dest.row_count: dest.add_rows(1000)
            changes.append({'range':f'A{pos}:BE{pos+len(fresh)-1}','values':fresh})
            pos+=len(fresh)
        if changes: dest.batch_update(changes,raw=True)
        print('Saved',dict(counts),'skipped',dict(errors),flush=True)
        if errors['Chart HTTP 429']>20: raise RuntimeError('Rate limited, resume next run')
        if start>=150 and not counts: raise RuntimeError('Chart reader unavailable')
    if pending and not counts: raise RuntimeError('No charts updated')

if __name__=='__main__': main()
