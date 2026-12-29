"""Convert local vendor STEP files from the lab cache, never publish vendor assets."""
from pathlib import Path
import sys, base64, json, hashlib
import numpy as np
assets=Path(__file__).resolve().parents[6]/'docs'/'staging'/'g3-lab.local'
sys.path.insert(0,str(assets.parent/'orbit.local'/'lib'))
import fast_simplification as fs
from OCP.STEPControl import STEPControl_Reader
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.StlAPI import StlAPI_Writer
from OCP.BRepPrimAPI import BRepPrimAPI_MakeBox,BRepPrimAPI_MakeCylinder
from OCP.gp import gp_Pnt,gp_Ax2,gp_Dir
def encode(a):return base64.b64encode(a.tobytes()).decode()
out={}
for name in ['encoder','range','di','led','imu','bus','limit','beam']:
 if name=='beam':
  # Reference body and optical axis from 2168 / QT50CM, no assumed hole pattern.
  shape=BRepPrimAPI_MakeBox(17,10,9).Shape()
  shapes=[shape,BRepPrimAPI_MakeCylinder(gp_Ax2(gp_Pnt(17,5,4.5),gp_Dir(1,0,0)),2.5,3).Shape()]
 else:
  path=assets/(name+'.step')
  print(name,hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
  r=STEPControl_Reader()
  r.ReadFile(str(path))
  assert r.TransferRoots()
  shapes=[r.OneShape()]
 pts=[]
 for shape in shapes:
  BRepMesh_IncrementalMesh(shape,.08,False,.38,True)
  w=StlAPI_Writer();w.ASCIIMode=False
  temp=str(assets/'catalog-tmp.stl')
  assert w.Write(shape,temp)
  pts.append(np.fromfile(temp,dtype=np.dtype([('n','<f4',3),('p','<f4',(3,3)),('a','<u2')]),offset=84)['p'].reshape(-1,3))
 p=np.concatenate(pts)
 if name=='led':
  # Orient the manufacturer's integral flying leads along the deck.
  p=p[:,[0,2,1]].copy();p[:,2]*=-1
 if name=='range':
  p=p[:,[0,2,1]].copy();p[:,1]*=-1
 v,inv=np.unique(p.round(3),axis=0,return_inverse=True)
 f=inv.reshape(-1,3).astype('i')
 if len(f)>22000:v,f=fs.simplify(v.astype(float),f,target_count=22000)
 print(name,len(f),np.ptp(v,axis=0),flush=True)
 assert np.abs(v).max()<1600 and len(f)>10
 out[name]=[encode(np.round(v*20).astype('<i2')),encode(f.astype('<u2' if len(v)<65536 else '<u4')),len(v)]
(assets/'catalog.json').write_text(json.dumps(out))
