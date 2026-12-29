"""One row per playable Hololive Dreams song. Store media references only."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from urllib.parse import urljoin
import json
import os
import re
import time
from chart_metadata import BOOK, fetch, unpack, measure, timeline, CATEGORIES

HOST = 'https://sonolus.holodori.best'
LEVELS = HOST + '/sonolus/levels/'
MODES = {'easy':'ez','normal':'nm','hard':'hr','expert':'ex'}
LANGS = dict(jp='ja',tc='zht',en='en',kr='ko',cn='zhs',id='id')
CREDITS = ['creatorArtist','lyricist','composer','arranger']
METRICS = ['TotalNoteCount','LastNoteSeconds','BpmMin','BpmMax',*[k[0].upper()+k[1:] for k in CATEGORIES],
           *[f'Skill{i}Start' for i in range(1,7)]]
HEADERS = ['id','seq','jacket','jacketUrl','displayTitle',*['title_'+k for k in LANGS],
           'romanizedTitle','pronunciation_jp','searchAliases',
           *[x for field in CREDITS for x in ['display'+field[0].upper()+field[1:],*[field+'_'+k for k in LANGS]]],
           'assetbundleName','unit','gameLength','songSeconds','releaseDate','publishedAt','type','singerType',
           'characterIds','releaseType','hasMv','mvUrl','audioLink','chorusStart','chorusEnd',
           'pageUrl','engine','engineVersion','scoreCoefficientPermil','isHighestScoreRatingTarget',
           *[d+k for d in MODES.values() for k in ['PlayLevel',*METRICS,'Constant','LevelLink','ChartUrl','ChartAssetId']], 'characterNames','characterGroupIds','characterGroupNames','singerDisplayName']

def request(url,limit=8000000):
    for attempt in range(3):
        try: return unpack(fetch(url,limit))
        except Exception:
            if attempt==2: raise
            time.sleep(2**attempt)

def db(name):
    for root in ('https://raw.githubusercontent.com/HolodoriDB/holodori-db-eng-diff/main/',
                 'https://raw.githubusercontent.com/HolodoriDB/holodori-db-eng-diff/master/'):
        try: return unpack(fetch(root+name+'.json',8000000))
        except Exception: continue
    raise RuntimeError('No master data for '+name)

def localize(value):
    if not value: return {}
    if value.startswith('##LOCALIZE:'): return json.loads(value.removeprefix('##LOCALIZE:'))
    return {'en':value}

def reference(level):
    return round(level*(1.04+((level-23)/22)**2),1)

def parse_level(item):
    match=re.fullmatch(r'holodori-(m[0-9]+)-(easy|normal|hard|expert)',item['name'])
    if not match or item['engine']['name']!='holodori': raise ValueError('Unrecognized Holodori level '+item['name'])
    return match[1],MODES[match[2]]

def charts():
    first=request(LEVELS+'list')
    pages=first['pageCount']
    if not 1<=pages<=300: raise ValueError('Invalid page count')
    result=defaultdict(dict)
    for page in range(pages):
        data=request(LEVELS+'list?page='+str(page)) if page else first
        if data['pageCount']!=pages or not data['items']: raise ValueError('Catalog changed during sync')
        for item in data['items']:
            sid,d=parse_level(item)
            if d in result[sid]: raise ValueError('Duplicate level '+item['name'])
            result[sid][d]=item
    return result

def analyze(url):
    if not url.startswith(LEVELS+'holodori-'): raise ValueError('Unexpected chart server')
    level=request(url)
    try: metrics=measure(level)
    except (ValueError, KeyError) as err:
        from collections import Counter
        print('Unmeasured chart',url,str(err),Counter(e['archetype'] for e in level['entities']))
        return {}
    for e in level['entities']:
        if e['archetype']=='SkillActivationLine': e['archetype']='Skill'
    marks=timeline(level)[1].get('Skill',[])
    for i,(start,_) in enumerate(marks,1): metrics[f'skill{i}Start']=round(start,4)
    return {k:metrics[k[0].lower()+k[1:]] for k in METRICS if k[0].lower()+k[1:] in metrics}

def song(sid,levels,music,assets,old):
    item=levels.get('ex') or next(iter(levels.values()))
    info=request(LEVELS+item['name'])
    desc=info.get('description','')
    title=localize(item['title'])
    row={'id':sid,'seq':music.get('order',''),'displayTitle':title.get('en') or title.get('ja'),
         'pageUrl':'https://holodori.best/songs/'+sid,'engine':item['engine']['name'],'engineVersion':item['engine']['version'],
         'jacketUrl':urljoin(HOST,item['cover']['url']),'audioLink':urljoin(HOST,item['bgm']['url']),
         'unit':'Hololive','assetbundleName':music.get('jacketAssetId','')}
    if not row['displayTitle'] or row['displayTitle']==sid: raise ValueError('No localized title '+sid)
    for k,lang in LANGS.items(): row['title_'+k]=title.get(lang,'')
    for field in CREDITS:
        if field=='creatorArtist': obj=localize(item.get('artists'))
        else:
            marker='#'+field.upper()+':#SEPARATOR_COLON:'
            obj=localize(next((x[len(marker):] for x in desc.splitlines() if x.startswith(marker)),''))
        row['display'+field[0].upper()+field[1:]]=obj.get('en') or obj.get('ja','')
        for k,lang in LANGS.items(): row[field+'_'+k]=obj.get(lang,'')
    aliases=next((x[3:] for x in desc.splitlines() if x.startswith('##:')),'')
    row['searchAliases']=aliases
    if music:
        secs=int(music.get('playingSeconds',0))
        if secs: row.update(songSeconds=secs,gameLength=f'{secs//60:02}:{secs%60:02}')
        if music.get('startTime'):
            stamp=int(music['startTime'])
            row.update(publishedAt=str(stamp),releaseDate=datetime.fromtimestamp(stamp/1000,timezone.utc).date().isoformat())
        for field,key in [('type','categoryType'),('releaseType','releaseType'),('singerType','musicSingerType')]:
            row[field]=music.get(key,'').split('_TYPE_')[-1].replace('_',' ').title()
        row.update(characterIds=','.join(music.get('characterIds',[])),mvUrl=music.get('mvUrl',''),
                   hasMv='Yes' if music.get('mvUrl') else 'No',scoreCoefficientPermil=music.get('liveScoreCoefficientPermil',''),
                   isHighestScoreRatingTarget=str(music.get('isHighestScoreRatingTarget',False)).lower())
        for k in ('chorusStart','chorusEnd'):
            if k+'Millisecond' in music: row[k]=music[k+'Millisecond']/1000
    for d,chart in levels.items():
        url=urljoin(HOST,chart['data']['url'])
        level=chart['rating']
        if not 0<level<=60: raise ValueError('Bad level')
        row[d+'PlayLevel']=level
        row[d+'Constant']=reference(level)
        row[d+'LevelLink']=HOST+'/levels/'+chart['name']
        row[d+'ChartUrl']=url
        row[d+'ChartAssetId']=assets.get((sid,d),'')
        if old.get(d+'ChartUrl')==url and old.get(d+'PlayLevel')==level and old.get(d+'TotalNoteCount') and datetime.now(timezone.utc).weekday()!=6:
            stats={k:old.get(d+k,'') for k in METRICS}
        else: stats=analyze(url)
        row.update({d+k:v for k,v in stats.items()})
    return row

def publish(book,sheet,rows):
    # All values, sizes and styling change in one Sheets transaction.
    n=len(rows)+1
    existing=sheet.row_values(1)
    if existing[:3]==HEADERS[:3]:
        missing=[k for k in HEADERS if k not in existing]
        layout=existing+missing
    else:
        layout=list(HEADERS)
    grid={'sheetId':sheet.id,'startRowIndex':0,'endRowIndex':n,'startColumnIndex':0,'endColumnIndex':len(HEADERS)}
    template=book.worksheet('METADATA_RAW')
    src=book.fetch_sheet_metadata(params={'includeGridData':'true','ranges':'METADATA_RAW!A1:G3','fields':'sheets(data(rowMetadata(pixelSize),columnMetadata(pixelSize)))'})['sheets'][0]['data'][0]
    def cell(value):
        if value=='': return {}
        return {'userEnteredValue':{'numberValue' if type(value) in (float,int) else 'stringValue':value}}
    values=[{'values':[cell(k) for k in HEADERS]}]
    for i,row in enumerate(rows,2):
        data=[cell(row.get(k,'')) for k in HEADERS]
        data[2]={'userEnteredValue':{'formulaValue':f'=IMAGE(D{i})'}}
        values.append({'values':data})
    requests=[{'updateSheetProperties':{'properties':{'sheetId':sheet.id,'gridProperties':{
        'rowCount':max(n,sheet.row_count),'columnCount':max(len(layout),sheet.col_count),'frozenRowCount':1,'frozenColumnCount':3}},
        'fields':'gridProperties(rowCount,columnCount,frozenRowCount,frozenColumnCount)'}},
        *[{'updateCells':{'range':{'sheetId':sheet.id,'startRowIndex':0,'endRowIndex':max(n,sheet.row_count),'startColumnIndex':layout.index(k),'endColumnIndex':layout.index(k)+1},'rows':[{'values':[v['values'][i]]} for v in values],'fields':'userEnteredValue'}} for i,k in enumerate(HEADERS)],
        {'copyPaste':{'source':dict(grid,sheetId=template.id,endColumnIndex=7),'destination':dict(grid,endColumnIndex=7),'pasteType':'PASTE_FORMAT'}}]
    for dim,limits in [('ROWS',[(0,1,0),(1,n,1)]),('COLUMNS',[(i,i+1,i) for i in range(7)])]:
        for start,end,i in limits:
            meta=src.get('rowMetadata' if dim=='ROWS' else 'columnMetadata',[])
            if i>=len(meta) or not meta[i].get('pixelSize'): continue
            requests.append({'updateDimensionProperties':{'range':{'sheetId':sheet.id,'dimension':dim,'startIndex':start,'endIndex':end},
                'properties':meta[i],'fields':'pixelSize'}})
    book.batch_update({'requests':requests})

def translation_index(rows):
    # Some language records are placeholders without a translated string.
    result={}
    for row in rows:
        value=(row.get('data') or {}).get('text')
        if isinstance(value,str) and value.strip():
            result[row['id']]=value
    return result

def main():
    import gspread
    book=gspread.service_account_from_dict(json.loads(os.environ['GCP_SA_KEY'])).open_by_key(BOOK)
    sheet=book.worksheet('hololive')
    header,*body=sheet.get_all_values(value_render_option='UNFORMATTED_VALUE',pad_values=False)
    if header[:3] not in (HEADERS[:3],['musicId','title','artist']): raise ValueError('Unexpected sheet schema')
    old={x[0]:dict(zip(header,x)) for x in body if x and x[0]}
    music={x['id']:x['data'] for x in db('Music')}
    assets={(x['music_id'],MODES[x['data']['difficultyType'].split('_')[-1].lower()]):x['data']['chartAssetId'] for x in db('MusicDifficulty')}
    ruby=translation_index(request('https://raw.githubusercontent.com/HolodoriDB/holodori-db-jpn-diff/main/LangMusic_Jpn.json'))
    characters={x['id']:x['data'] for x in db('Character')}
    groups={x['id']:x['data'] for x in db('CharacterGrouping')}
    group_names=translation_index(db('LangCharacterGrouping_Eng'))
    singer_names=translation_index(db('LangMusic_Eng'))
    catalog=charts()
    if header[0]=='musicId' and all(v.get('title')==sid for sid,v in old.items()):
        old={}  # Legacy rows are sequential placeholders, including nonexistent IDs.
    print('Songs',len(catalog),'levels',sum(map(len,catalog.values())),flush=True)
    if len(catalog)<200 or set(old)-catalog.keys() or any(len(v)!=4 for v in catalog.values()):
        raise ValueError('Incomplete catalog, keeping previous data')
    def build(sid):
        row=song(sid,catalog[sid],music.get(sid,{}),assets,old.get(sid,{}))
        ids=music.get(sid,{}).get('characterIds',[])
        group_ids=list(dict.fromkeys(g for cid in ids for g in characters.get(cid,{}).get('regularCharacterGroupingIds',[])))
        row.update(characterNames=', '.join(characters.get(cid,{}).get('nameEng',cid) for cid in ids),
                   characterGroupIds=','.join(group_ids),
                   characterGroupNames=', '.join(group_names.get(groups.get(g,{}).get('nameLangId',''),g) for g in group_ids),
                   singerDisplayName=singer_names.get(music.get(sid,{}).get('characterGroupDisplayNameLangId',''),old.get(sid,{}).get('singerDisplayName','')))
        row['pronunciation_jp']=ruby.get('la-music_title_ruby-'+sid,'')
        if row['pronunciation_jp']:
            import pykakasi
            row['romanizedTitle']=''.join(w['hepburn'] for w in pykakasi.kakasi().convert(row['pronunciation_jp']))
        return row
    with ThreadPoolExecutor(max_workers=4) as pool:
        rows=list(pool.map(build,sorted(catalog)))
    sample=next(r for r in rows if r['id']=='m0302')
    assert sample['exPlayLevel']==29 and sample['exConstant']==32.3 and sample['title_jp']=='幽霊船戦'
    print('Reference',sample['displayTitle'],sample['exTotalNoteCount'],sample['gameLength'])
    print('Coverage',{k:sum(bool(r.get(k)) for r in rows) for k in ('title_jp','title_en','title_tc','title_cn','title_id','title_kr','songSeconds','displayComposer','audioLink','mvUrl')})
    missing=[(r['id'],d) for r in rows for d in MODES.values() if not r.get(d+'TotalNoteCount')]
    print('No combo',len(missing),missing[:12])
    if len(missing)>len(rows)//4: raise ValueError('Too many missing combos')
    publish(book,sheet,rows)
    print('Published',len(rows),'songs',len(HEADERS),'columns')

if __name__=='__main__': main()
