import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from mapkit import *; from kit import *
M = Map('garden', title='test', seed=3, bounds=[-20, -12, 0, 20, 12, 9], sky='kloofendal_48d_partly_cloudy_puresky', skypower=.4, sun=[150, 45], sunpower=3.4, suncolor=(1, .92, .8), sunsize=.8)
std(M); M.mat('g', 'leafy_grass', 3); M.mat('w', 'stone_wall_04', 2.5); M.mat('water', '', 1, (.02, .06, .07), water=1)
M.quad((-60, -40, 0), (60, -40, 0), (60, 60, 0), (-60, 60, 0), 'g', dens=.4); M.box(-20, 12, 0, 20, 12.5, 5, 'w'); M.quad((-60, -80, .1), (60, -80, .1), (60, -14, .1), (-60, -14, .1), 'water', dens=.2)
for i, k in enumerate(('fir:10', 'leaf:8', 'plane:9', 'olive:5', 'palm:8', 'jung:9')): M.prop('g_' + k, -17 + i * 6.8, 5, 0, 0, col=None)
for i, k in enumerate(('bush:1.4', 'jbush:1.6', 'fern:.9', 'broad:1.6', 'grass:.5', 'dry:.6', 'reed:1', 'fir:3')): M.prop('g_' + k, -14 + i * 3.6, -4, 0, 0, col=None)
M.prop('g_ivy:3', -10, 12, .2, 0, col=None); M.prop('g_ivy:3', -8, 12, 1.6, 0, col=None); M.prop('g_vine:3', 4, 12, 5, 0, col=None); M.prop('g_giant:18', 0, 26, 0, 0, col=None)
if __name__ == '__main__': bake(M, quick=True)
