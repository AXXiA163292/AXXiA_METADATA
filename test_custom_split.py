import ast
import pathlib
import re
import unittest

tree = ast.parse(pathlib.Path(__file__).with_name('custom.py').read_text())
functions = [node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name in ('xx_column_map', 'is_x', 'mirror_public_rows', 'public_xx_visibility')]
scope = {'re': re}
exec(compile(ast.Module(body=functions, type_ignores=[]), 'custom.py', 'exec'), scope)

class FakeSheet:
    id = 42
    row_count = 3
    spreadsheet = None
    def __init__(self):
        self.spreadsheet = self
        self.requests = []
    def get(self, range_name, **kwargs):
        if range_name == 'A2:C':
            return [['60001', '', 'normal'], ['XOLD', '', 'old']]
        if range_name == 'A3:DS3':
            row = [''] * 123
            row[39] = '=IF($J3="","manual","auto")'
            return [row]
        if range_name == 'A1:DS1':
            row = [''] * 123
            row[1] = '=VSTACK("cover",ARRAYFORMULA(""))'
            return [row]
        raise AssertionError(range_name)
    def add_rows(self, n):
        self.row_count += n
    def batch_update(self, body):
        self.requests = body['requests']

class CustomSplitTests(unittest.TestCase):
    def test_column_map(self):
        mapping = scope['xx_column_map'](['id', 'auto', 'private', 'auto', 'Ranked'],
                                         ['id', 'missing', 'auto', 'Ranked', 'auto', 'auto'])
        self.assertEqual(mapping, [0, None, 1, 4, 3, None])

    def test_prefix(self):
        self.assertTrue(scope['is_x']('x001'))
        self.assertFalse(scope['is_x']('60001'))
    def test_public_only(self):
        row = ['-'] * 18
        row[0] = 'chart-id'
        row[10] = 'https://example.test/cover'
        for visibility in ('Unlisted', 'Private', 'Unknown', '-', ''):
            row[9] = visibility
            self.assertFalse(scope['public_xx_visibility'](row))
        row[9] = 'Public'
        self.assertTrue(scope['public_xx_visibility'](row))
        row[0] = '-'
        self.assertFalse(scope['public_xx_visibility'](row))
    def test_revoke_only_mirror(self):
        ws = FakeSheet()
        scope['mirror_public_rows'](ws, [])
        self.assertTrue(ws.requests)
        for request in ws.requests:
            self.assertEqual(request['updateCells']['range']['startRowIndex'], 2)
        self.assertNotIn('old', str(ws.requests))
    def test_publish_updates_existing_x_slot(self):
        ws = FakeSheet()
        record = ['X001', '', 'https://example.test/chart'] + [''] * 120
        record[12] = 'Public'
        scope['mirror_public_rows'](ws, [record])
        self.assertIn('X001', str(ws.requests))
        self.assertNotIn('60001', str(ws.requests))
        self.assertTrue(all(r['updateCells']['range']['startRowIndex'] == 2 for r in ws.requests))

if __name__ == '__main__':
    unittest.main()
