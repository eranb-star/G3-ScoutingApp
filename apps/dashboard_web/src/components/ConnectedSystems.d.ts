import type {EngineeringProps} from './Systems'
import type {Row} from '../lib/seasonGraph'
export default function ConnectedSystems(props:Omit<EngineeringProps,'save'>&{items:{id:string,name:string}[],tree:object,maps:{task_id:string,subsystem_id:string}[],rows:Row[],canManage:boolean,openManager:()=>void,saveNode:(key:string,patch:object)=>Promise<boolean>,dirty:boolean}):JSX.Element
