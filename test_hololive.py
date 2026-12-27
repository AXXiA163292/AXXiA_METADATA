"""Public schema check for the reference level and speed option."""
import requests, gzip, json
from urllib.parse import urljoin

base='https://sonolus.holodori.best/sonolus/levels/'
def verify():
    item=requests.get(base+'holodori-m0302-expert',timeout=25).json()['item']
    assert item['rating']==29 and '幽霊船戦' in item['title']
    engine=item['engine']
    print(engine['name'],engine['version'],engine['configuration'])
    src=urljoin(base,engine['configuration']['url'])
    if src.startswith('https://sonolus.holodori.best/'):
        raw=requests.get(src,timeout=25).content
        options=json.loads(gzip.decompress(raw) if raw[:2]==b'\x1f\x8b' else raw)['options']
        print('options',len(options),[(i,x['name']) for i,x in enumerate(options)])
    for branch in ('main','master'):
        r=requests.get('https://raw.githubusercontent.com/HolodoriDB/holodori-db-eng-diff/'+branch+'/Music.json',timeout=20)
        print(branch,r.status_code,len(r.content),r.text[:50])
    print('page 1',requests.get(base+'list?page=1',timeout=20).json()['items'][0]['name'])
if __name__=='__main__': verify()
