import type {StudioScene,StudioOption} from '../lib/robotStudio'
export default function HarnessDesk(props:{option:StudioOption,editable:boolean,modify:(work:(scene:StudioScene)=>void)=>void}):JSX.Element
