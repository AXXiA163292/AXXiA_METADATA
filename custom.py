import datetime
import json
import os
import re
import subprocess
import sys
import time

REQUIRED = {
    'requests': 'requests',
    'bs4': 'beautifulsoup4',
    'gspread': 'gspread',
    'google.oauth2': 'google-auth',
}

for module_name, pip_name in REQUIRED.items():
  try:
    __import__(module_name)
  except ImportError:
    subprocess.check_call([sys.executable, '-m', 'pip', 'install', pip_name])

import gspread
from google.oauth2.service_account import Credentials
import requests

SPREADSHEET_ID = '1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak'
SHEET_NAME = 'custom'
XX_SPREADSHEET_ID = '1mBDbWoTsZlg-tgdnX7DBCSX1bx6EdEFIaKW6Gb4SkC8'
XX_SHEET_NAME = 'custom_XX!'

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
SERVICE_ACCOUNT = os.path.join(SCRIPT_DIR, 'service_account.json')
DELAY = 0.3
IS_GITHUB_ACTIONS = os.environ.get('GITHUB_ACTIONS') == 'true'

S = requests.Session()
S.headers.update({'User-Agent': 'Mozilla/5.0'})
EMPTY = ['-'] * 18


def resolve_url(url):
  url = url.strip()
  if re.match(r'^[0-9a-f]{32}$', url):
    return 'https://untitledcharts.com/sonolus/levels/UnCh-' + url
  if re.match(r'^rush-\d+-\d+-\w+$', url):
    return 'https://sonolus.sbuga.com/sonolus/levels/sekai-rush-' + url[5:]
  if re.match(r'^\d+-\d+-\w+$', url):
    return 'https://sonolus.sekai.best/sonolus/levels/sekai-best-' + url
  if re.match(r'^\d+$', url):
    return (
        'https://coconut.sonolus.com/next-sekai/sonolus/levels/coconut-next-sekai-'
        + url
    )
  m = re.search(r'untitledcharts\.com/levels/(UnCh-[0-9a-f]+)/?$', url)
  if m:
    return 'https://untitledcharts.com/sonolus/levels/' + m.group(1)
  m = re.search(
      r'coconut\.sonolus\.com/next-sekai/levels/(coconut-next-sekai-\d+)/?$',
      url,
  )
  if m:
    return (
        'https://coconut.sonolus.com/next-sekai/sonolus/levels/' + m.group(1)
    )
  m = re.search(r'sonolus\.sekai\.best/levels/(sekai-best-[\w-]+)/?$', url)
  if m:
    return 'https://sonolus.sekai.best/sonolus/levels/' + m.group(1)
  m = re.search(r'sonolus\.sbuga\.com/levels/(sekai-rush-[\w-]+)/?$', url)
  if m:
    return 'https://sonolus.sbuga.com/sonolus/levels/' + m.group(1)
  m = re.search(r'cc\.milkbun\.org/levels/(chcy-[\w]+)/?$', url)
  if m:
    return 'https://cc.milkbun.org/sonolus/levels/' + m.group(1)
  m = re.search(r'ptlv\.sevenc7c\.com/levels/(ptlv-[\w]+)/?$', url)
  if m:
    return 'https://ptlv.sevenc7c.com/sonolus/levels/' + m.group(1)
  return url


def is_url(val):
  return bool(
      val
      and (
          val.startswith('http')
          or re.match(r'^[0-9a-f]{32}$', val)
          or re.match(r'^(rush-)?\d+[-\w]*$', val)
      )
  )


def fetch_level(raw_url, xx=False):
  api_url = resolve_url(raw_url)
  try:
    r = S.get(api_url, timeout=15)
    data = r.json()
  except Exception:
    return EMPTY[:]

  if not (
      data.get('item')
      and data['item'].get('cover')
      and data['item'].get('bgm')
  ):
    return EMPTY[:]

  it = data['item']
  url = api_url

  if 'untitledcharts.com' in url:
    source, apiBase = 'Untitled Charts', 'https://untitledcharts.com'
  elif 'coconut.sonolus.com/next-sekai' in url:
    source, apiBase = 'Next Sekai', 'https://coconut.sonolus.com/next-sekai'
  elif 'sonolus.sekai.best' in url:
    source, apiBase = 'Sekai Best', 'https://sonolus.sekai.best'
  elif 'sonolus.sbuga.com' in url:
    source, apiBase = 'Sbuga', 'https://sonolus.sbuga.com'
  elif 'cc.milkbun.org' in url:
    source, apiBase = 'Chart Cyanvas', 'https://cc.milkbun.org'
  elif 'ptlv.sevenc7c.com' in url:
    source, apiBase = 'Potato Leave', 'https://ptlv.sevenc7c.com'
  else:
    source, apiBase = '-', ''

  def asset(srl):
    if not srl or not srl.get('url'):
      return '-'
    u = srl['url']
    return u if u.startswith('http') else apiBase + u

  level_id = it.get('name', '-')
  for prefix in ['UnCh-', 'coconut-next-sekai-', 'chcy-', 'ptlv-']:
    if level_id.startswith(prefix):
      level_id = level_id[len(prefix) :]
      break

  KNOWN_DIFFS = {'EASY', 'NORMAL', 'HARD', 'EXPERT', 'MASTER', 'APPEND'}
  META_ICONS = {'heartHollow', 'comment', 'clock', 'unlock', 'lock'}
  AGO_RE = re.compile(r'^\d+(s|min|h|d|w|mo|y)\s*ago$', re.I)

  tags = it.get('tags') or []
  difficulty = '-'
  for t in tags:
    if t.get('title', '').lstrip('#').upper() in KNOWN_DIFFS:
      difficulty = t['title'].lstrip('#').upper()
      break
  if difficulty == '-':
    for d in KNOWN_DIFFS:
      if d in (it.get('title', '')).upper():
        difficulty = d
        break

  tag_list = []
  for t in tags:
    lbl = t.get('title', '').lstrip('#')
    if lbl.upper() in KNOWN_DIFFS or t.get('icon') in META_ICONS:
      continue
    if t.get('icon') == 'tag' or (not t.get('icon') and not AGO_RE.match(lbl)):
      tag_list.append(lbl)
  tags_col = ','.join(tag_list) if tag_list else '-'

  privacy = '-'
  # The UnCh Sonolus endpoint omits the lock tag on public charts; explicit
  # visibility, when supplied, takes precedence over that convention.
  for t in tags:
    if t.get('icon') in ('unlock', 'lock'):
      privacy = t.get('title', '-')
      break
  if xx and source == 'Untitled Charts':
    explicit = next((str(obj[k]).strip().lower() for obj in (it, data)
                     for k in ('visibility', 'status', 'privacy')
                     if isinstance(obj.get(k), str)), '')
    if explicit in ('private', 'unlisted', 'public'):
      privacy = explicit.capitalize()
    elif explicit and explicit not in ('published', 'active'):
      privacy = 'Unknown'
    elif privacy == '-':
      privacy = 'Public'

  likes = comments_count = '-'
  for t in tags:
    if t.get('icon') == 'heartHollow':
      likes = t.get('title', '-')
    if t.get('icon') == 'comment':
      comments_count = t.get('title', '-')

  upload_date = '-'
  if source == 'Untitled Charts':
    # Prefer absolute publication timestamps from the API, not relative tags.
    def publication_date(value):
      try:
        if isinstance(value, (int, float)) or str(value).isdigit():
          stamp = float(value)
          if stamp > 1e12:
            stamp /= 1000
          if stamp < 946684800:
            return '-'
          dt = datetime.datetime.fromtimestamp(stamp, datetime.timezone.utc)
        else:
          dt = datetime.datetime.fromisoformat(str(value).replace('Z', '+00:00'))
        if 2000 <= dt.year <= datetime.date.today().year:
          return dt.strftime('%d/%m/%Y')
      except (ValueError, TypeError, OverflowError, OSError):
        pass
      return '-'

    for obj in (it, data):
      for key in ('publishedAt', 'published_at', 'createdAt', 'created_at', 'uploadedAt', 'uploaded_at'):
        candidate = publication_date(obj.get(key))
        if candidate != '-':
          upload_date = candidate
          break
      if upload_date != '-':
        break
  if source != 'Untitled Charts':
    for t in tags:
      if not t.get('title') or t.get('icon'):
        continue
      m = re.match(r'^(\d+)(mo|w|d|h)\s*ago$', t['title'].strip(), re.I)
      if not m:
        continue

      num, unit = int(m.group(1)), m.group(2).lower()
      now = datetime.date.today()
      if unit == 'mo':
        now = now.replace(month=((now.month - 1 - num) % 12) + 1)
      elif unit == 'w':
        now -= datetime.timedelta(weeks=num)
      elif unit == 'd':
        now -= datetime.timedelta(days=num)
      upload_date = now.strftime('%m/%Y')
      break

  staff_pick = any(
      t.get('icon') == 'trophy' and 'staff' in t.get('title', '').lower()
      for t in tags
  )

  name = it.get('name', '')
  if source == 'Untitled Charts':
    level_url = f'https://untitledcharts.com/levels/{name}/'
  elif source == 'Next Sekai':
    level_url = f'https://coconut.sonolus.com/next-sekai/levels/{name}'
  elif source == 'Sekai Best':
    level_url = f'https://sonolus.sekai.best/levels/{name}'
  elif source == 'Sbuga':
    level_url = f'https://sonolus.sbuga.com/levels/{name}'
  elif source == 'Chart Cyanvas':
    level_url = f'https://cc.milkbun.org/levels/{name}'
  else:
    level_url = '-'

  if source == 'Untitled Charts' and level_url != '-':
    try:
      page_r = S.get(level_url, timeout=15)
      page_h = page_r.text
      dm = re.search(
          r'article:published_time"[^>]*content="(\d{4})-(\d{2})-(\d{2})', page_h
      )
      if dm:
        upload_date = f'{dm.group(3)}/{dm.group(2)}/{dm.group(1)}'
      if upload_date == '-':
        from bs4 import BeautifulSoup
        soup = BeautifulSoup(page_h, 'html.parser')
        for meta in soup.find_all('meta'):
          if (meta.get('property') or meta.get('name')) in ('article:published_time', 'datePublished'):
            upload_date = publication_date(meta.get('content'))
            if upload_date != '-':
              break
        if upload_date == '-':
          for match in re.finditer(r'"(?:datePublished|publishedAt|published_at|createdAt|created_at|uploadedAt)"\s*:\s*(?:"([^"]+)"|(\d{10,13}))', page_h):
            upload_date = publication_date(match.group(1) or match.group(2))
            if upload_date != '-':
              break
      lm2 = re.search(
          r'stat-label[^>]*>Likes</span>[\s\S]{0,100}?stat-value[^>]*>(\d+)<',
          page_h,
      )
      if lm2:
        likes = lm2.group(1)
      cm2 = re.search(
          r'stat-label[^>]*>Comments</span>[\s\S]{0,100}?stat-value[^>]*>(\d+)<',
          page_h,
      )
      if cm2:
        comments_count = cm2.group(1)
    except Exception:
      pass

  # Untitled Charts exposes relative publication age as a clock tag.
  # Use it only when no absolute publication date is available.
  if source == 'Untitled Charts' and upload_date == '-':
    for tag in tags:
      if tag.get('icon') != 'clock':
        continue
      match = re.fullmatch(r'(\d+)\s*(s|min|h|d|w)\s*ago', tag.get('title', '').strip(), re.I)
      if match:
        amount = int(match.group(1))
        seconds = amount * {'s': 1, 'min': 60, 'h': 3600, 'd': 86400, 'w': 604800}[match.group(2).lower()]
        published = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(seconds=seconds)
        upload_date = published.strftime('%d/%m/%Y')
        break

  return [
      level_id,
      it.get('title') or '-',
      it.get('artists') or '-',
      it.get('author') or '-',
      it.get('rating') or '-',
      difficulty,
      data.get('description') or '-',
      tags_col,
      str(staff_pick),
      privacy,
      asset(it.get('cover')),
      asset(it.get('bgm')),
      asset(it.get('preview')),
      asset(it.get('data')),
      level_url,
      likes,
      comments_count,
      upload_date,
  ]



def is_x(song_id):
  return str(song_id or '').strip().upper().startswith('X')


def public_xx_visibility(values):
  return len(values) == 18 and values[0] != '-' and str(values[9]).strip().lower() == 'public' and str(values[10]).startswith('https://')


def xx_column_map(headers, target):
  # Repeated labels (audioLink, auto) belong to distinct columns.
  positions = {}
  for i, name in enumerate(headers):
    if name:
      positions.setdefault(name, []).append(i)
  seen = {}
  result = []
  for name in target:
    index = seen.get(name, 0)
    choices = positions.get(name, [])
    result.append(choices[index] if index < len(choices) else None)
    seen[name] = index + 1
  return result


def sync_xx(client, public_ws):
  # Private source is never fetched through a public CSV URL.
  private = client.open_by_key(XX_SPREADSHEET_ID).worksheet(XX_SHEET_NAME)
  headers = private.row_values(1)
  target = public_ws.row_values(1)
  # Fetch writes a fixed D:U block. Only the mirror needs column translation.
  if headers[:21] != target[:21] or headers[:3] != ['id', 'cover', 'input'] or headers[12:13] != ['privacy']:
    raise RuntimeError('Custom source headers differ; refusing to publish.')
  mapping = xx_column_map(headers, target[:123])
  rows = private.get('A2:DS', value_render_option='UNFORMATTED_VALUE')
  if any(row and is_x(row[0]) for row in rows):
    # Do not process embargoed material if the source workbook is link-shared.
    response = client.http_client.session.get(
        f'https://www.googleapis.com/drive/v3/files/{XX_SPREADSHEET_ID}',
        params={'fields': 'permissions(type,role,view)', 'includePermissionsForView': 'published'},
        timeout=15)
    response.raise_for_status()
    permissions = response.json().get('permissions', [])
    if not permissions or any(p.get('type') != 'user' or p.get('view') == 'published' for p in permissions):
      raise RuntimeError('XX! workbook must have Restricted general access before processing X charts.')
  updates = []
  confirmed = set()
  for i, row in enumerate(rows, 2):
    if not row or not is_x(row[0]) or len(row) < 3 or not row[2]:
      continue
    raw = str(row[2]).strip().rstrip('/')
    # No private titles, links, song IDs or descriptions in public Actions logs.
    if not re.fullmatch(r'https://untitledcharts\.com/levels/UnCh-[0-9a-f]{32}', raw, re.I):
      updates.append({'range': f'M{i}', 'values': [['Unknown']]})
      continue
    time.sleep(DELAY)
    values = fetch_level(raw, xx=True)
    if values == EMPTY or values[0] == '-' or not str(values[10]).startswith('https://'):
      # Keep prior private metadata, but never publish stale visibility.
      updates.append({'range': f'M{i}', 'values': [['Unknown']]})
      continue
    updates.append({'range': f'D{i}:U{i}', 'values': [values]})
    if public_xx_visibility(values):
      confirmed.add(i)
  if updates:
    private.batch_update(updates, value_input_option='RAW')
  # Read calculated values after refresh. Only rows with freshly confirmed
  # public visibility may cross the workbook boundary.
  refreshed = private.get('A2:DS', value_render_option='UNFORMATTED_VALUE')
  records = []
  for i, row in enumerate(refreshed, 2):
    if i in confirmed and len(row) >= 13 and is_x(row[0]) and str(row[12]).lower() == 'public':
      # Revalidate the identity and URL against the row originally fetched.
      if str(row[0]) == str(rows[i-2][0]) and str(row[2]).strip().rstrip('/') == str(rows[i-2][2]).strip().rstrip('/'):
        record = [row[c] if c is not None and c < len(row) else '' for c in mapping]
        if target[32:35] == ['title_jp', 'title_en', 'romanizedTitle'] and mapping[34] is not None and all(str(record[c]).strip() in ('','-') for c in (32,33,34)):
          record[34] = record[4]
        records.append(record)
  mirror_public_rows(public_ws, records)
  print(f'XX! custom source synchronized: {len(records)} public chart rows.')


def mirror_public_rows(ws, records):
  existing = ws.get('A2:C', value_render_option='UNFORMATTED_VALUE')
  slots = [i for i, row in enumerate(existing, 2) if row and is_x(row[0])]
  if not records and not slots:
    return
  occupied = {i for i, row in enumerate(existing, 2) if row and (row[0] or (len(row) > 2 and row[2])) and not is_x(row[0])}
  free = iter(i for i in range(2, max(ws.row_count, len(existing)+1)+len(records)+1) if i not in occupied and i not in slots)
  targets = slots[:len(records)]
  targets.extend(next(free) for _ in range(len(records)-len(targets)))
  high = max(targets + slots)
  if high > ws.row_count:
    ws.add_rows(high-ws.row_count)
  # Raw catalog uses live formulas over this tab; these rows are a derived
  # public mirror. Preserve the existing normal rows and all formula anchors.
  template = ws.get('A3:DS3', value_render_option='FORMULA')[0]
  anchors = ws.get('A1:DS1', value_render_option='FORMULA')[0]
  spill = {i for i, val in enumerate(anchors) if str(val).startswith('=')}
  row_formulas = {i: str(val) for i, val in enumerate(template) if str(val).startswith('=') and i not in spill}
  requests = []
  def grid(r, start=0, end=123):
    return {'sheetId': ws.id, 'startRowIndex': r-1, 'endRowIndex': r, 'startColumnIndex': start, 'endColumnIndex': end}
  def cell(value):
    if value == '' or value is None:
      return {}
    if isinstance(value, bool):
      return {'userEnteredValue': {'boolValue': value}}
    if isinstance(value, (int, float)):
      return {'userEnteredValue': {'numberValue': value}}
    return {'userEnteredValue': {'stringValue': str(value)}}
  def write_row(rownum, record):
    values = {}
    for c in range(123):
      if c in spill:
        continue
      if c in row_formulas:
        # Row-local formulas are filled using their destination row.
        values[c] = {'userEnteredValue': {'formulaValue': re.sub(r'\$J3\b', f'$J{rownum}', row_formulas[c])}}
      elif c-1 in row_formulas and record and len(record) > c-1 and str(record[c-1]).lower() == 'auto':
        values[c] = {}
      else:
        values[c] = cell(record[c] if c < len(record) else '')
    for start in sorted(values):
      if start-1 in values:
        continue
      end = start+1
      while end in values:
        end += 1
      requests.append({'updateCells': {'range': grid(rownum, start, end), 'rows': [{'values': [values[c] for c in range(start, end)]}], 'fields': 'userEnteredValue'}})
  for rownum, record in zip(targets, records):
    if rownum not in slots:
      for paste in ('PASTE_FORMAT', 'PASTE_DATA_VALIDATION'):
        requests.append({'copyPaste': {'source': grid(3), 'destination': grid(rownum), 'pasteType': paste, 'pasteOrientation': 'NORMAL'}})
    write_row(rownum, record)
  for rownum in slots[len(records):]:
    write_row(rownum, [])
  # Batch atomically: revoked rows and new public rows change together.
  if requests:
    ws.spreadsheet.batch_update({'requests': requests})


def CUSTOM():
  print('=== CUSTOM() started ===')
  scopes = [
      'https://www.googleapis.com/auth/spreadsheets',
      'https://www.googleapis.com/auth/drive',
  ]

  if os.environ.get('GCP_SA_KEY'):
    creds = Credentials.from_service_account_info(
        json.loads(os.environ['GCP_SA_KEY']), scopes=scopes
    )
  else:
    creds = Credentials.from_service_account_file(
        SERVICE_ACCOUNT, scopes=scopes
    )

  client = gspread.authorize(creds)
  ws = client.open_by_key(SPREADSHEET_ID).worksheet(SHEET_NAME)
  sync_error = False
  try:
    sync_xx(client, ws)
  except Exception as exc:
    sync_error = True
    # Do not log private chart URLs or response bodies.
    status = getattr(getattr(exc, 'response', None), 'status_code', None)
    reason = str(exc) if isinstance(exc, RuntimeError) and str(exc) in ('Custom source headers differ; refusing to publish.', 'XX! workbook must have Restricted general access before processing X charts.') else type(exc).__name__
    print(f'XX! chart synchronization failed: {reason}; HTTP status: {status}. Continuing normal custom updates.', flush=True)
    try:
      mirror_public_rows(ws, [])
    except Exception:
      print('Could not clear stale XX! public mirror. Inspect sheet access.')

  col_a = ws.col_values(1)
  col_c = ws.col_values(3)
  ids = col_a[1:]
  urls = col_c[1:]

  if not urls:
    print('No data in column C.')
    if sync_error:
      raise RuntimeError('XX! custom synchronization failed.')
    return

  cleaned_urls = [(raw or '').strip().rstrip('/') for raw in urls]
  ws.update(
      range_name=f'C2:C{1+len(cleaned_urls)}',
      values=[[v] for v in cleaned_urls],
  )

  updates = []
  total_urls = len(cleaned_urls)

  for i, raw in enumerate(cleaned_urls):
    row = i + 2
    song_id = ids[i].strip() if i < len(ids) else '-'
    if not raw or is_x(song_id):
      continue

    if not is_url(raw):
      if song_id and song_id != '-':
        print(f'  [{i+1}/{total_urls}] {song_id} • {raw} — not a URL')
      else:
        print(f'  [{i+1}/{total_urls}] {raw} — not a URL')
      updates.append((row, EMPTY[:]))
      continue

    time.sleep(DELAY)
    values = fetch_level(raw)
    song_name = values[1] if values[1] != '-' else raw
    if song_id and song_id != '-':
      print(f'  [{i+1}/{total_urls}] {song_id} • {song_name}')
    else:
      print(f'  [{i+1}/{total_urls}] {song_name}')
    updates.append((row, values))

  if updates:
    data_batch = [
        {'range': f'{SHEET_NAME}!D{r}:U{r}', 'values': [v]} for r, v in updates
    ]
    ws.spreadsheet.values_batch_update(
        {'valueInputOption': 'RAW', 'data': data_batch}
    )

  print(f'=== Done. {len(updates)} rows written. ===')
  if sync_error:
    raise RuntimeError('XX! custom synchronization failed.')


if __name__ == '__main__':
  try:
    CUSTOM()
  except Exception as e:
    import traceback

    traceback.print_exc()
    if IS_GITHUB_ACTIONS:
      raise
  finally:
    if not IS_GITHUB_ACTIONS:
      input('Press Enter to exit...')