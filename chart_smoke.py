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
    for url in [
      'https://storage.sekai.best/sekai-jp-assets/music/music_score/0520_01_rip/master.txt',
      'https://asset3.pjsekai.moe/music/music_score/0520_01/master',
      'https://asset3.pjsekai.moe/music/music_score/0520_01/master.txt',
      'https://storage.pjsk.moe/storage/jp/music/music_score/0520_01/master',
      'https://storage.pjsk.moe/storage/jp/music/music_score/0520_01/master.txt',
      'https://sonolus.sekai.best/sonolus/levels/sekai-best-2-2-master',
      'https://raw.githubusercontent.com/StarMoe-org/MoeSekai-Hub/main/src/tasks/music_meta.py',
      'https://pjsk.moe/en-us/music/520/']:
        try:
            print(url)
            r=read(url)
            if 'sonolus/' in url:
                item=r.json()['item']
                u=urljoin(url,item['data']['url'])
                print('chart host',urlsplit(u).hostname)
                raw=read(u).content
                data=json.loads(gzip.decompress(raw) if raw.startswith(b'\x1f\x8b') else raw)
                print(Counter(e['archetype'] for e in data['entities']))
            elif url.endswith('.py'):
                print([line.strip()[:160] for line in r.text.splitlines() if 'https://' in line or 'fever' in line][:24])
            elif 'pjsk.moe/en' in url:
                print(len(r.content),r.text.find('Fever Chance'),r.text.find('feverChance'),r.text.find('skillSegments'),r.text.find('holdStart'))
            else:
                print(len(r.content),'BPM' in r.text,Counter(x for lane,seq in re.findall(r'^#\d{3}1([0fF]):\s*([a-zA-Z0-9]+)',r.text,re.M) for x in re.findall('..',seq) if x!='00'))
        except Exception as e: print(type(e).__name__)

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
        print('types',Counter(e['archetype'] for e in data['entities']),classes.get('FeverStart'), classes.get('TransientHiddenTickNote'))
if __name__=='__main__':
    for check in [official,custom]:
        try: check()
        except Exception as error: print(check.__name__,type(error).__name__)
