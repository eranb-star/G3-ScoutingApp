import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {TransformControls} from 'three/examples/jsm/controls/TransformControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {activeOption,descendants,jointValues,type StudioScene,type Vec3,type StudioView} from '../lib/robotStudio';
import {cloneGeometryObject,disposeObject,stockGeometry} from '../lib/robotStudioGeometry';
import type {CheckMesh} from '../lib/studioChecks';
import {useLocalization} from '../lib/localization';

export type StudioCanvasApi={fit:()=>void;focus:(id:string)=>void;view:(direction:'top'|'front'|'iso')=>void;capture:()=>{camera:Vec3;target:Vec3};restore:(v:StudioView,visibility?:boolean)=>void;image:()=>string;meshes:()=>CheckMesh[];boxes:()=>{id:string;min:Vec3;max:Vec3}[]};
type Props={renderOnChange?:boolean;onSurface?:(id:string,localMetres:Vec3)=>void;wiring?:{color:string;points:Vec3[]}[];scene:StudioScene;assets:Map<string,T.Object3D>;selected:string;onSelect:(id:string)=>void;onTransform:(id:string,position:Vec3,rotation:Vec3)=>void;onDrop:(kind:string,position:Vec3)=>void;mode:'translate'|'rotate';space:'world'|'local';snap:number;present:boolean;section?:{axis:'x'|'y'|'z';offset:number};explode?:number;motion:number;jointPositions?:Record<string,number>;isolated:boolean;onCameraChange?:(view:{camera:Vec3;target:Vec3})=>void};
export default forwardRef<StudioCanvasApi,Props>(function RobotStudioCanvas(props,ref){
 const redraw=useRef(true)
 useEffect(()=>{redraw.current=true},[props.scene,props.assets,props.selected,props.renderOnChange])
 const host=useRef<HTMLDivElement>(null),latest=useRef(props);latest.current=props;const runtime=useRef<{camera:T.PerspectiveCamera;orbit:OrbitControls;gizmo:TransformControls;root:T.Group;renderer:T.WebGLRenderer;objects:Map<string,T.Group>;fit:(id?:string)=>void}|null>(null);const {pick}=useLocalization();const [error,setError]=useState('');
 useImperativeHandle(ref,()=>({fit:()=>runtime.current?.fit(),focus:id=>runtime.current?.fit(id),view:direction=>{const r=runtime.current;if(!r)return;const distance=r.camera.position.distanceTo(r.orbit.target);r.camera.position.copy(r.orbit.target).addScaledVector(direction==='top'?new T.Vector3(.0001,0,1):direction==='front'?new T.Vector3(1,0,.0001):new T.Vector3(1,-1,.8).normalize(),distance);r.orbit.update();},capture:()=>{const r=runtime.current;return {camera:r?.camera.position.toArray() as Vec3??[2,-2,1.5],target:r?.orbit.target.toArray() as Vec3??[0,0,0]};},restore:(v,visibility=true)=>{const r=runtime.current;if(r){r.camera.position.fromArray(v.camera);r.orbit.target.fromArray(v.target);if(visibility)for(const [id,o]of r.objects)o.visible=!v.hidden.includes(id);r.orbit.update();}},image:()=>{const r=runtime.current;if(!r)return '';r.renderer.render(r.root.parent!,r.camera);return r.renderer.domElement.toDataURL('image/png');},meshes:()=>{const r=runtime.current;if(!r)return [];r.root.updateMatrixWorld(true);return [...r.objects].filter(([id])=>{const p=activeOption(latest.current.scene).parts.find(p=>p.id===id);return p&&!p.group&&!p.nonvisual&&!p.reference;}).map(([id,group])=>{const positions:number[]=[];let complete=true;for(const child of group.children.filter(c=>c.userData.geometry))child.traverse(o=>{if(!(o instanceof T.Mesh))return;const position=o.geometry.getAttribute('position'),index=o.geometry.getIndex(),count=index?.count??position.count;for(let i=0;i<count;i++){if(positions.length>=90000){complete=false;break;}const v=new T.Vector3().fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(o.matrixWorld);positions.push(v.x,v.y,v.z);}});return{id,positions,complete:complete&&positions.length>0};});},boxes:()=>{const r=runtime.current;if(!r)return [];r.root.updateMatrixWorld(true);return [...r.objects].map(([id,g])=>{const box=new T.Box3();g.children.filter(c=>c.userData.geometry).forEach(c=>box.union(new T.Box3().setFromObject(c)));return {id,min:box.min.toArray() as Vec3,max:box.max.toArray() as Vec3};}).filter(b=>b.min.every(Number.isFinite));}}),[]);
 useEffect(()=>{
  if(!host.current)return;const element=host.current;let renderer:T.WebGLRenderer;try{renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});}catch{setError('WebGL unavailable');return;}
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor('#132333');renderer.outputColorSpace=T.SRGBColorSpace;element.appendChild(renderer.domElement);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.001,1000);camera.up.set(0,0,1);camera.position.set(2,-2,1.5);
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer),environment=pmrem.fromScene(room,.04);scene.environment=environment.texture;room.dispose();pmrem.dispose();
  const root=new T.Group();scene.add(root,new T.HemisphereLight(0xf6f9ff,0x455264,2));const light=new T.DirectionalLight(0xffffff,3);light.position.set(2,-3,5);scene.add(light);
  const grid=new T.GridHelper(4,40,0x7e8b98,0x2d4355);grid.rotateX(Math.PI/2);grid.position.z=-.001;scene.add(grid);
  const orbit=new OrbitControls(camera,renderer.domElement);orbit.addEventListener('change',()=>latest.current.onCameraChange?.({camera:camera.position.toArray() as Vec3,target:orbit.target.toArray() as Vec3}));orbit.enableDamping=true;orbit.minDistance=.01;orbit.maxDistance=100;const gizmo=new TransformControls(camera,renderer.domElement);scene.add(gizmo.getHelper());
  let drag=false,cancelled=false,original:{position:Vec3;rotation:Vec3}|null=null;
  gizmo.addEventListener('dragging-changed',event=>{orbit.enabled=!event.value;drag=!!event.value;if(drag){cancelled=false;const o=gizmo.object;original=o?{position:o.position.toArray() as Vec3,rotation:[o.rotation.x,o.rotation.y,o.rotation.z]}:null;}});
  gizmo.addEventListener('mouseUp',()=>{const o=gizmo.object;if(o&&!cancelled)latest.current.onTransform(o.userData.id,o.position.toArray() as Vec3,[o.rotation.x,o.rotation.y,o.rotation.z]);original=null;});
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&original&&gizmo.object){cancelled=true;gizmo.object.position.fromArray(original.position);gizmo.object.rotation.set(...original.rotation);gizmo.detach();orbit.enabled=true;drag=false;}};window.addEventListener('keydown',key);
  const objects=new Map<string,T.Group>();const fit=(id?:string)=>{const box=new T.Box3().setFromObject(id?objects.get(id)??root:root);if(box.isEmpty())return;const center=box.getCenter(new T.Vector3()),size=Math.max(.1,box.getSize(new T.Vector3()).length());orbit.target.copy(center);camera.position.copy(center).addScaledVector(new T.Vector3(1,-1,.8).normalize(),size*1.6);camera.near=Math.max(.0001,size/10000);camera.far=Math.max(100,size*100);camera.updateProjectionMatrix();orbit.update();};
  runtime.current={camera,orbit,gizmo,root,renderer,objects,fit};
  const ray=new T.Raycaster();let down=[0,0];const pointerDown=(e:PointerEvent)=>{down=[e.clientX,e.clientY];};const pointerUp=(e:PointerEvent)=>{if(drag||gizmo.axis||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const hit=ray.intersectObject(root,true).find(h=>{let o:T.Object3D|null=h.object;while(o&&o!==root){if(!o.visible)return false;o=o.parent;}return true;});let o:T.Object3D|null=hit?.object??null;while(o&&!o.userData.id)o=o.parent;if(o&&hit&&latest.current.onSurface)latest.current.onSurface(o.userData.id,o.worldToLocal(hit.point.clone()).toArray() as Vec3);else if(o)latest.current.onSelect(o.userData.id);};
  const drop=(e:DragEvent)=>{e.preventDefault();const kind=e.dataTransfer?.getData('application/g3-studio-shape');if(!kind||latest.current.present)return;const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),new T.Vector3());if(hit)latest.current.onDrop(kind,hit.toArray() as Vec3);};const over=(e:DragEvent)=>e.preventDefault();
  renderer.domElement.addEventListener('pointerdown',pointerDown);renderer.domElement.addEventListener('pointerup',pointerUp);element.addEventListener('drop',drop);element.addEventListener('dragover',over);
  const lost=(e:Event)=>{e.preventDefault();setError('Graphics context lost. Reload the saved design.');};renderer.domElement.addEventListener('webglcontextlost',lost);
  const resize=new ResizeObserver(()=>{const w=element.clientWidth,h=element.clientHeight;if(w&&h){redraw.current=true;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();}});resize.observe(element);
  orbit.addEventListener('change',()=>{redraw.current=true})
  let frame=0
  const render=()=>{
   frame=requestAnimationFrame(render)
   orbit.update()
   if(latest.current.renderOnChange&&!redraw.current)return
   redraw.current=false
   renderer.render(scene,camera)
  }
  render()
  return()=>{cancelAnimationFrame(frame);resize.disconnect();window.removeEventListener('keydown',key);element.removeEventListener('drop',drop);element.removeEventListener('dragover',over);gizmo.dispose();orbit.dispose();disposeObject(root);grid.geometry.dispose();(grid.material as T.Material).dispose();environment.dispose();renderer.dispose();renderer.domElement.remove();runtime.current=null;};
 },[]);
 useEffect(()=>{const r=runtime.current;if(!r)return;r.gizmo.detach();disposeObject(r.root);r.root.clear();r.objects.clear();const option=activeOption(props.scene),geometryIds=new Set([props.selected,...descendants(option.parts,props.selected)]),visibleIds=new Set(geometryIds);let ancestor=option.parts.find(p=>p.id===props.selected)?.parent;while(ancestor){visibleIds.add(ancestor);ancestor=option.parts.find(p=>p.id===ancestor)?.parent;}
  for(const p of option.parts){const group=new T.Group();group.userData.id=p.id;group.position.fromArray(p.position);group.rotation.set(...p.rotation);group.visible=props.isolated?visibleIds.has(p.id):!p.hidden;const asset=p.assetId?props.assets.get(p.assetId):null;
   if(p.shape){const mesh=new T.Mesh(stockGeometry(p.shape),new T.MeshStandardMaterial({color:p.color,roughness:.5,metalness:.18,transparent:p.opacity<1,opacity:p.opacity,side:T.DoubleSide,depthWrite:p.opacity===1}));mesh.userData.geometry=true;mesh.visible=!props.isolated||geometryIds.has(p.id);group.add(mesh);}
   else if(asset){const clone=cloneGeometryObject(asset);clone.userData.geometry=true;clone.visible=!props.isolated||geometryIds.has(p.id);group.add(clone);}
   group.traverse(o=>{if(o instanceof T.Mesh){const mats=Array.isArray(o.material)?o.material:[o.material];for(const m of mats)if(m instanceof T.MeshStandardMaterial)m.emissive.set(p.id===props.selected?0x200013:0);}});r.objects.set(p.id,group);
  }
  for(const p of option.parts){const group=r.objects.get(p.id)!;(p.parent?r.objects.get(p.parent)??r.root:r.root).add(group);}
  if(!props.isolated)for(const w of props.wiring??[]){
   if(w.points.length<2)continue;
   const line=new T.Line(new T.BufferGeometry().setFromPoints(w.points.map(p=>new T.Vector3(...p))),new T.LineBasicMaterial({color:w.color}));
   line.raycast=()=>{};r.root.add(line);
  }
  const selected=option.parts.find(p=>p.id===props.selected);if(selected&&!selected.locked&&!props.present)r.gizmo.attach(r.objects.get(selected.id)!);
 },[props.scene,props.assets,props.selected,props.present,props.isolated,props.wiring]);
 useEffect(()=>{const r=runtime.current;if(!r)return;const option=activeOption(props.scene);for(const p of option.parts){const g=r.objects.get(p.id);if(g){g.position.fromArray(p.position);g.rotation.set(...p.rotation);}}
  const values=jointValues(option.joints,props.motion,props.jointPositions);if(props.present)for(const j of option.joints){if(j.reviewRequired)continue;const g=r.objects.get(j.partId);if(!g)continue;const value=values.get(j.id)??0;const axis=new T.Vector3(j.axis==='x'?1:0,j.axis==='y'?1:0,j.axis==='z'?1:0);if(j.kind==='slide')g.translateOnAxis(axis,value);else{const q=new T.Quaternion().setFromAxisAngle(axis,value),pivot=new T.Vector3(...j.origin);g.position.add(pivot.clone().sub(pivot.clone().applyQuaternion(q)).applyEuler(g.rotation));g.quaternion.multiply(q);}}
  if(props.present&&props.explode){r.root.updateMatrixWorld(true);const center=new T.Box3().setFromObject(r.root).getCenter(new T.Vector3());for(const p of option.parts.filter(p=>!p.group&&!p.nonvisual)){const g=r.objects.get(p.id);if(!g)continue;const point=g.getWorldPosition(new T.Vector3()),direction=point.clone().sub(center);if(direction.lengthSq()<1e-8)direction.set(0,0,1);point.addScaledVector(direction.normalize(),props.explode*.5);g.position.copy(g.parent!.worldToLocal(point));g.updateMatrixWorld(true);}}
 },[props.explode,props.motion,props.jointPositions,props.present,props.scene,props.assets]);
 useEffect(()=>{const r=runtime.current;if(r)r.renderer.clippingPlanes=props.present&&props.section?[new T.Plane(new T.Vector3(props.section.axis==='x'?-1:0,props.section.axis==='y'?-1:0,props.section.axis==='z'?-1:0),props.section.offset)]:[];},[props.present,props.section]);
 useEffect(()=>{const r=runtime.current;if(r){r.gizmo.setMode(props.mode);r.gizmo.setSpace(props.space);r.gizmo.setTranslationSnap(props.snap||null);r.gizmo.setRotationSnap(props.snap?Math.PI/36:null);}},[props.mode,props.space,props.snap]);
 return <div className="studio-canvas" ref={host} aria-label={pick('3D design. Select parts here or in the assembly list.','תכנון תלת־ממד. בחרו חלקים כאן או ברשימת המכלולים.')}>{error&&<p role="alert">{pick('3D unavailable. Your part list remains accessible.','תלת־ממד אינו זמין. רשימת החלקים עדיין זמינה.')} {error}</p>}<span className="studio-axis" dir="ltr">Z ↑ · X forward · metres</span></div>;
});
