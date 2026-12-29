import type {StudioScene,StudioOption} from '../lib/robotStudio'
export default function HarnessDesk(props:{scene:StudioScene,assets:Map<string,import('three').Object3D>,pick:(english:string,hebrew:string)=>string,option:StudioOption,editable:boolean,modify:(work:(scene:StudioScene)=>void)=>void}):JSX.Element
