"""Prepare a local-only demo package from existing G3 component sources."""
import sys,os,json,base64
from pathlib import Path
root=Path(__file__).resolve().parents[6]/'docs'/'staging'
assets=root/'g3-lab.local'
assets.mkdir(exist_ok=True)
os.chdir(root/'orbit.local')
sys.path[:0]=[os.getcwd(),str(Path.cwd()/'lib')]
from util import *
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.StlAPI import StlAPI_Writer
import numpy as np, fast_simplification as fs
out={}
def emit(name,p,f,limit=30000):
 p=np.ascontiguousarray(p,dtype='f')
 _,idx,inv=np.unique(np.round(p/.10).astype('i').view('V12').ravel(),return_index=True,return_inverse=True)
 ff=inv[f].astype('i');ff=ff[(np.diff(np.sort(ff),axis=1)>0).all(1)]
 v=p[idx]
 if len(ff)>limit:v,ff=fs.simplify(v.astype(float),ff,target_count=limit)
 def enc(x):return base64.b64encode(x.tobytes()).decode()
 print(name,len(ff),v.min(0).round(1),v.max(0).round(1),flush=True)
 out[name]=[enc(np.round(v*20).astype('<i2')),enc(ff.astype('<u2' if len(v)<65536 else '<u4')),len(v)]
for name,file,t in [('frame','liteframe',20000),('module','detailmodule',64000),('wheel','detailwheel',11000),('pdh','detailpd',30000)]:
 a=np.load(file+'.npz');p=a['p'];f=a['f']
 if name=='module':
  c=p[f].mean(1)
  for x,y in [(181.7,-288.5),(283.5,-186.7)]:
   f=f[~((np.hypot(c[:,0]-x,c[:,1]-y)<34)&(c[:,2]<92))];c=p[f].mean(1)
 emit(name,p,f,t)
for name in ['ll4','rsl','vh','sb8','vrm','breaker8','k8out','rio','ORBIT_R7_PS12180FR']:
 a=read(name)
 BRepMesh_IncrementalMesh(a,.32,False,.42,True)
 w=StlAPI_Writer();w.ASCIIMode=False
 temp=str(assets/'temp.stl')
 assert w.Write(a,temp)
 p=np.fromfile(temp,dtype=np.dtype([('n','<f4',3),('p','<f4',(3,3)),('a','<u2')]),offset=84)['p'].reshape(-1,3)
 emit(name,p,np.arange(len(p)).reshape(-1,3),45000 if name=='rio' else 15500)
 (assets/'models.json').write_text(json.dumps(out))
