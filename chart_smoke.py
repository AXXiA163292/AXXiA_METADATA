"""Public chart schema check. Never read or log audio, private charts or user metadata."""
from collections import Counter
import requests, gzip, re, json
from urllib.parse import urljoin, urlsplit

def read(url):
    response = requests.get(url, timeout=16)
    print(urlsplit(url).hostname, response.status_code)
    response.raise_for_status()
    return response

def official():
    sus=read('https://asset3.pjsekai.moe/music/music_score/0001_01/master').content.decode('utf-8-sig')
    print('SUS channels',Counter(re.findall(r'^#\d{3}([0-9])',sus,re.M)))
    print('Markers',Counter(x for lane,seq in re.findall(r'^#\d{3}1([0fF]):\s*([a-zA-Z0-9]+)',sus,re.M) for x in re.findall('..',seq) if x!='00'))
    assert '#BPM' in sus

def custom():
    base='https://untitledcharts.com/sonolus/levels/list'
    for item in read(base).json()['items'][:3]:
        print('level schema', sorted(item))
        url=urljoin(base,item['data']['url'])
        assert urlsplit(url).hostname in ('untitledcharts.com','cdn.untitledcharts.com')
        raw=read(url).content
        data=json.loads(gzip.decompress(raw) if raw.startswith(b'\x1f\x8b') else raw)
        print('LevelData',sorted(data))
        classes={e['archetype']:sorted(d['name'] for d in e['data']) for e in data['entities']}
        print('archetypes',str(classes)[:2800])
if __name__=='__main__':
    for check in [official,custom]:
        try: check()
        except Exception as error: print(check.__name__,type(error).__name__)
