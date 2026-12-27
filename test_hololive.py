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
    from hololive import reference,analyze,parse_level,localize
    assert parse_level(item)==('m0302','ex')
    assert [reference(l) for l in range(27,31)]==[29,30.6,32.3,34.2]
    assert len(localize(item['title']))>=6
    stats=analyze(urljoin(base,item['data']['url']))
    print(stats)
    assert stats['BpmMin']==160 and stats['Skill1Start']==18
if __name__=='__main__': verify()
