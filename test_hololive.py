import requests
from collections import Counter
import gzip,json
base='https://sonolus.holodori.best/sonolus/levels/'
for url in (base+'holodori-m0302-expert',base+'list','https://api.holodori.best/api/songs/m0302','https://api.holodori.best/api/songs','https://api.github.com/orgs/HolodoriDB/repos'):
 try:
  r=requests.get(url,timeout=12)
  print(url,r.status_code)
  obj=r.json()
  if 'github.com' in url: print([x['name'] for x in obj]); continue
  if type(obj)==list: print(len(obj),str(obj[0])[:1000]);continue
  print(list(obj)[:30])
  if 'item' in obj or 'items' in obj:
   item=obj['item'] if 'item' in obj else obj['items'][0]
   print({k:item.get(k) for k in ('name','title','artists','author','rating','tags','data','cover','bgm','preview')},'engine',item.get('engine',{}).get('name'),item.get('engine',{}).get('version'))
   print(obj.get('pageCount'),len(obj.get('items',[])),str(obj.get('description'))[:320])
   if 'item' in obj:
    from urllib.parse import urljoin
    raw=requests.get(urljoin(url,item['data']['url']),timeout=15).content
    level=json.loads(gzip.decompress(raw) if raw.startswith(bytes([31,139])) else raw)
    print(Counter(e['archetype'] for e in level['entities']))
  else: print(str(obj)[:1900])
 except Exception as e: print(type(e).__name__)
print(requests.get(base+'holodori-m0302-expert').json()['description'][:1400])
print(level.keys(),level.get('bgmOffset'),[next(e for e in level['entities'] if e['archetype']==t) for t in ('#BPM_CHANGE','NormalTapNote','SkillActivationLine')])
api='https://api.github.com/repos/HolodoriDB/holodori-db-eng-diff/'
tree=requests.get(api+'git/trees/HEAD?recursive=1').json()['tree']
for item in tree:
 p=item['path']
 if 'music' in p.lower() and p.endswith('.json') and p.count('/')<3:
  print(p)
  if p.lower().endswith(('music.json','musicdifficulty.json','musicscore.json','musicmaster.json')):
   data=requests.get('https://raw.githubusercontent.com/HolodoriDB/holodori-db-eng-diff/HEAD/'+p).json()
   print(str(data)[:1200])
