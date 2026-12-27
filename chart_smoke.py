"""Public chart reference before publishing. No music or player data."""
from chart_metadata import measure,official_chart,fetch
level=official_chart(fetch('https://storage.pjsk.moe/storage/jp/music/music_score/0520_01/master.txt',5000000))
row=measure(level,{'fever_end_time':99.54545454545455},1058)
assert [row[k] for k in ('tap','flick','trace','holdStart','holdEnd','holdTick','hiddenTick')]==[557,127,36,104,46,12,176]
assert [row[f'skill{i}Notes'] for i in range(1,7)]==[56,31,41,48,46,48]
assert [round(row[f'skill{i}Weight'],1) for i in range(1,7)]==[5.9,2.4,3.5,5.2,4.8,6.1]
print('Reference validated',row)
dream=official_chart(fetch('https://storage.pjsk.moe/storage/jp/music/music_score/0696_01/master.txt',5000000))
stats=measure(dream,{'project_sekai':True},795)
print('Dream Kiss',stats)
assert [stats[f'skill{i}Notes'] for i in range(1,7)]==[37,32,33,40,49,42]
assert [stats[k] for k in ('feverChanceNotes','feverNotes')]==[115,79]
assert round(stats['feverWeight'],1)==11.5
