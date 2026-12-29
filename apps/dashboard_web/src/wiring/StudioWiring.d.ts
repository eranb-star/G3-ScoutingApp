import type {ReactNode} from 'react'
import type {Object3D} from 'three'
import type {StudioScene,Vec3,StudioWiring} from '../lib/robotStudio'
export function useStudioWiring(scene:StudioScene|null,assets:Map<string,Object3D>,scope:unknown[],selected:string,pick:(id:string)=>void,enabled:boolean,presets?:unknown,shared?:{desk?:boolean;initial?:boolean;write?:(draft:StudioWiring)=>void}):{report?:unknown;panel?:ReactNode;lines?:{color:string;points:Vec3[]}[]}
