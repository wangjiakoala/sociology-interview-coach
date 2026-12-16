import type {CourseState} from './course'
export type PathNote={step:number;note:string;time:string;revision:boolean}
export type Learner={id:string;state:CourseState;history:PathNote[];version:number;updated:string}
export type Room={code:string;key:string;name:string}
export async function classroom(action:string,body:object){
 const r=await fetch('/api/classroom',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body})})
 if(!r.ok)throw new Error(await r.text())
 return r.json()
}
