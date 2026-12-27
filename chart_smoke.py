"""Public chart schema check. Never read or log audio, private charts or user metadata."""
from collections import Counter
import requests, gzip, re, json
from urllib.parse import urljoin, urlsplit

def read(url):
    response = requests.get(url, timeout=16)
    print(urlsplit(url).hostname, response.status_code)
    response.raise_for_status()
    return response

def hub():
    root='https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/'
    tree=read('https://api.github.com/repos/StarMoe-org/MoeSekai-Hub/git/trees/main?recursive=1').json()['tree']
    print([x['path'] for x in tree if any(k in x['path'] for k in ('music_meta','chart_stat','skill','score','fever'))][:30])
    data=read(root+'data/music_meta/music_metas.json').json()
    print('metadata sample',str(data[0] if isinstance(data,list) else list(data)[:15])[:1700])

def official():
    sus=read('https://storage.sekai.best/sekai-jp-assets/music/music_score/0001_01_rip/master.txt').content.decode('utf-8-sig')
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
        print('archetypes',sorted(classes))
if __name__=='__main__':
    for check in [hub,official,custom]:
        try: check()
        except Exception as error: print(check.__name__,type(error).__name__)
