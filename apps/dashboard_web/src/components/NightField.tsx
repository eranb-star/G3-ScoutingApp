import {useState,useEffect,useRef} from 'react';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {validateGlb} from '../lib/robotModel';
import {useLocalization} from '../lib/localization';
import type {SeasonPackage} from '../lib/seasonPackage';
import {FIELD_SEASONS} from '../lib/fieldSeasons';
import {assetBuffer} from './FieldTwinCanvas';
type Pt=[number,number];
export default function NightField({geo,file,save,paths}:{geo:SeasonPackage;file?:ArrayBuffer;save?:(p:Pt[],name:string)=>void;paths:{name:string;points:Pt[]}[]}){
 const {pick}=useLocalization(),host=useRef<HTMLDivElement>(null);
 const [view,setView]=useState(0),[robots,setRobots]=useState<Pt[]>([]),[pts,setPts]=useState<Pt[]>([]),[mode,setMode]=useState('orbit'),[model,useModel]=useState(true),[info,tell]=useState(''),[name,label]=useState(''),[labels,show]=useState(true);
 const {length:L,width:W,obstacles}=geo.field;
 const [focus,inspect]=useState('')
 const selected=obstacles.find(x=>x.id===focus)
 const path=pts.reduce((s,[x,y],i)=>i?s+Math.hypot(x-pts[i-1][0],y-pts[i-1][1]):0,0);
 const update=useRef<(a:Pt[],b:Pt[])=>void>(()=>{}),tool=useRef(mode);tool.current=mode
 const canvas=useRef<HTMLDivElement>(null);
 useEffect(()=>{
 const div=canvas.current!;const abort=new AbortController();let r:T.WebGLRenderer;
 try{r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})}catch{tell(pick("WebGL unavailable. Use plan view below.","אין תמיכה בתלת־ממד. השתמשו בתרשים למטה."));return}
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(46,1,.02,600);
 scene.background=new T.Color(0x120e22);cam.up.set(0,0,1);r.setPixelRatio(Math.min(1.6,devicePixelRatio));div.append(r.domElement);
 const ctl=new OrbitControls(cam,r.domElement);ctl.maxPolarAngle=Math.PI*.5;ctl.minDistance=.25;ctl.maxDistance=150;
 const proxy=new T.Group(),overlay=new T.Group();scene.add(proxy,overlay,new T.HemisphereLight(0xffffff,0xbbbbee,2));const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,-6,10);scene.add(sun);
 const box=(g:T.Group,x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>{
 const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}));m.position.set(x,y,z);g.add(m);
 };
 box(proxy,0,0,-.06,L,W,.1,0x444261);
 for(const side of [-1,1]){box(proxy,side*(L/2-.12),0,.04,.24,W,.1,side<0?0xff3357:0x329afe);box(proxy,0,side*W/2,.1,L,.06,.2,0xdcdafa)}
 for(const {min:a,max:b,id} of obstacles){
 box(proxy,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,b.x-a.x,b.y-a.y,b.z-a.z,0xbe619d);
 if(labels){const c=document.createElement('canvas');c.width=384;c.height=64;const ctx=c.getContext('2d')!;ctx.fillStyle='#261433';ctx.fillRect(0,0,384,64);ctx.fillStyle='white';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.fillText(id,192,44,374);const tag=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c)}));tag.scale.set(2.3,.38,1);tag.position.set((a.x+b.x)/2,(a.y+b.y)/2,b.z+.35);proxy.add(tag)}
 }
 const draw=()=>r.render(scene,cam);
 const observer=new ResizeObserver(()=>{const w=div.clientWidth,h=div.clientHeight;if(!w||!h)return;r.setSize(w,h);cam.aspect=w/h;const f=Math.max(W,L/cam.aspect)*1.45;
 if(view===2){cam.position.set(-L/2-.5,0,1.65);ctl.target.set(0,0,.65)}else cam.position.set(0,view?-.001:-f*.74,view?f:f*.87);
 if(selected){const {min:a,max:b}=selected,x=(a.x+b.x)/2,y=(a.y+b.y)/2;ctl.target.set(x,y,0);cam.position.set(x,y-3,4)}
 cam.updateProjectionMatrix();ctl.update();draw()});observer.observe(div);ctl.addEventListener('change',draw);
 const release=(s:T.Object3D)=>s.traverse(obj=>{const m=obj as T.Mesh;if(m.geometry)m.geometry.dispose();if(m.material)for(const mat of [m.material].flat()){(mat as T.MeshStandardMaterial).map?.dispose();mat.dispose()}});
 update.current=(robots,pts)=>{release(overlay);overlay.clear(); robots.forEach(([x,y],i)=>box(overlay,x,y,.43,.8,.8,.86,i%2?0x388cff:0xff2849));
 pts.forEach(([x,y],i)=>{box(overlay,x,y,.13,.15,.15,.26,0xffdd44);if(i){const a=new T.Vector3(...pts[i-1],.15),dir=new T.Vector3(x,y,.15).sub(a),len=dir.length();if(len>.02)overlay.add(new T.ArrowHelper(dir.normalize(),a,len,0xffdd44,Math.min(.4,len/3),.21))}});
draw()}
 const def=FIELD_SEASONS.find(s=>s.year===geo.season);
 tell('');
 if(model&&(file||def))void (async()=>{
 const data=file||await assetBuffer('field',abort.signal,def!);if(abort.signal.aborted)return;
 if(file)validateGlb(data);const m=(await new GLTFLoader().parseAsync(data,'')).scene;
 if(abort.signal.aborted){release(m);return}
 m.rotateX(Math.PI/2);
 const bounds=new T.Box3().setFromObject(m),sz=bounds.getSize(new T.Vector3());
 if(!sz.length()||file&&(Math.abs(sz.x/L-1)>.12||Math.abs(sz.y/W-1)>.12)){release(m);throw Error()}
 scene.add(m);proxy.visible=false;draw();tell(pick('CAD · check origin and axes','מודל CAD · בדקו ראשית צירים וכיוונים'))
 })().catch(()=>{if(!abort.signal.aborted)tell(pick('Model unavailable or dimensions differ. Sketch shown.','המודל לא זמין או שהמידות שונות. מוצג תרשים.'))});
 let down=[0,0];r.domElement.onpointerdown=e=>{down=[e.clientX,e.clientY]};
 r.domElement.onpointerup=e=>{if(tool.current==='orbit'||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;
 const rect=r.domElement.getBoundingClientRect(),ray=new T.Raycaster(),hit=new T.Vector3();ray.setFromCamera(new T.Vector2((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height),cam);
 if(ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),0),hit)&&Math.abs(hit.x)<=L/2&&Math.abs(hit.y)<=W/2)(tool.current==='route'?setPts:setRobots)(old=>old.length<(tool.current==='route'?60:6)?[...old,[hit.x,hit.y]]:old)};
 return ()=>{update.current=()=>{};abort.abort();observer.disconnect();ctl.dispose();release(scene);r.dispose();r.domElement.remove()}
 },[geo,view,model,file,labels,selected]);
 useEffect(()=>update.current(robots,pts),[geo,view,model,file,labels,selected,pts,robots]);
 return <div ref={host} className="night-field"><div className="night-tools">{['3D',pick('Top','מבט על'),pick('Driver','נהג')].map((s,i)=><button key={s} aria-pressed={view===i} onClick={()=>{inspect('');setView(i)}}>{s}</button>)}
 <button onClick={()=>useModel(!model)}>{model?pick('Sketch','תרשים'):'CAD'}</button>
 <button onClick={()=>show(!labels)} aria-pressed={labels}>{pick("Labels","תוויות")}</button>
 <button onClick={()=>host.current?.requestFullscreen?.()}>⛶</button></div>
 {obstacles.length>0&&<label>{pick('Focus on a zone · check clearance against drawings','התמקדות באזור · בדקו מרווחים מול השרטוטים')}<select value={focus} onChange={e=>inspect(e.target.value)}><option value="">{pick('Whole field','כל המגרש')}</option>{obstacles.map(b=><option key={b.id} value={b.id}>{geo.season===2026?pick('Reference zone','אזור ייחוס')+' · '+((b.min.x+b.max.x)/2).toFixed(1)+' m':b.id}</option>)}</select></label>}
 {selected&&<p>{pick('Check the approach path and turning room. Verify height and width in official drawings.','בדקו את נתיב הגישה ומקום לסיבוב. אמתו גובה ורוחב בשרטוטים הרשמיים.')}</p>}
 <button onClick={()=>{const c=canvas.current?.querySelector('canvas');if(c){const a=document.createElement('a');a.download='G3-'+geo.season+'-field.png';a.href=c.toDataURL();a.click()}}}>{pick('Save field image','שמירת תמונת מגרש')}</button>
 <div ref={canvas} className="night-canvas"/>
 <p>{info||pick('Sketch · approximate','תרשים משוער')} · {L.toFixed(2)} × {W.toFixed(2)} m · {pick("Floor distance","מרחק על הרצפה")} {path.toFixed(2)} m</p>
 <div className="night-tools">
 {['orbit','route','robot'].map((s,i)=><button key={s} aria-pressed={mode===s} onClick={()=>setMode(s)}>{[pick('Orbit','סיבוב'),pick('Tap to trace','סימון מסלול בלחיצה'),pick('Add robot','הצבת רובוט')][i]}</button>)}
 <button onClick={()=>{setPts([]);setRobots([])}}>{pick('Clear','ניקוי')}</button></div>
 {save&&pts.length>1&&<div className="night-tools"><input aria-label="Route" placeholder={pick('Route name','שם המסלול')} value={name} maxLength={60} onChange={e=>label(e.target.value)}/><button disabled={!name.trim()} onClick={()=>save(pts,name)}>{pick('Share route','שיתוף מסלול')}</button></div>}
 {paths.map((p,i)=><button key={i} onClick={()=>setPts(p.points)}>{p.name}</button>)}
 <details><summary>{pick("Plan and heights","תרשים וגבהים")}</summary>
 <svg viewBox={[-L/2,-W/2,L,W].join(' ')} style={{width:'100%',background:'#302540'}}>{obstacles.map(({id,min:a,max:b})=><rect key={id} x={a.x} y={-b.y} width={b.x-a.x} height={b.y-a.y} fill="#ed78ba"/>)}</svg>
 {obstacles.map(b=><div key={b.id}>{b.id} · {geo.field.geometry==='proxy'?pick('approximate zone · not a measured height','אזור משוער · הגובה אינו מדוד'):b.max.z+' m'}</div>)}</details></div>
}
