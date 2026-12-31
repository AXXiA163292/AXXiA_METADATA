"""Read-only preflight for the metadata automation. Never log chart cells or credentials."""
import json
import os

import gspread
from google.oauth2.service_account import Credentials

PJSK = '1Fpp_sJbGjuKxUAcWhZOM1YqHJJrUHTWE56lO4dthhak'
XX = '1mBDbWoTsZlg-tgdnX7DBCSX1bx6EdEFIaKW6Gb4SkC8'

def main():
    credentials = Credentials.from_service_account_info(
        json.loads(os.environ['GCP_SA_KEY']),
        scopes=['https://www.googleapis.com/auth/spreadsheets.readonly',
                'https://www.googleapis.com/auth/drive.metadata.readonly'],
    )
    client = gspread.authorize(credentials)
    ordinary = client.open_by_key(PJSK).worksheet('custom').row_values(1)
    private = client.open_by_key(XX).worksheet('custom_XX!').row_values(1)
    if ordinary[:21] != private[:21] or len(private) < 21 or private[12] != "privacy" or private[:3] != ['id', 'cover', 'input']:
        raise RuntimeError('Required custom chart columns A:U do not match.')
    print(f'Both sources accessible. Public columns {len(ordinary)}, private columns {len(private)}. Required columns match.')
    response = client.http_client.session.get(
        'https://www.googleapis.com/drive/v3/files/' + XX,
        params={'fields': 'permissions(type,role,view)', 'includePermissionsForView': 'published'},
        timeout=15,
    )
    response.raise_for_status()
    permissions = response.json().get('permissions', [])
    if not permissions or any(p.get('type') != 'user' or p.get('view') == 'published' for p in permissions):
        raise RuntimeError('Restricted source visibility could not be verified.')
    print('XX! access is restricted to individual accounts.')

if __name__ == '__main__':
    main()
