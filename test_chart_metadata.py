import unittest
from chart_metadata import measure,unpack

def event(name,beat,**data):
    return {'archetype':name,'data':[{'name':k,'value':v} for k,v in {'#BEAT':beat,**data}.items()]}

class ChartTests(unittest.TestCase):
    def test_timing(self):
        level={'entities':[event('#BPM_CHANGE',0,**{'#BPM':120}),event('#BPM_CHANGE',4,**{'#BPM':60}),
          event('NormalTapNote',0),event('Skill',1),event('FeverChance',2),event('FeverStart',5),
          event('CriticalFlickNote',3),event('NormalTickNote',6),event('AnchorNote',7),event('NormalTailReleaseNote',8)]}
        row=measure(level,{'fever_end_time':5},4)
        self.assertEqual((row['skill1Notes'],row['feverChanceSeconds'],row['feverNotes'],row['lastNoteSeconds']),(2,2,1,6))
        self.assertAlmostEqual(row['skill1Weight'],100*3.1/5.1,4)
        self.assertNotIn('skill2Start',row)
        self.assertNotIn('feverEnd',measure(level))
        with self.assertRaises(ValueError): measure(level,expected=5)
    def test_gzip(self):
        import gzip
        self.assertEqual(unpack(gzip.compress(b'{"entities":[]}')),{'entities':[]})
