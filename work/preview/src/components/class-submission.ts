'use client'
import {useEffect} from 'react'
import {classroom,type Learner,type PathNote} from '@/lib/classroom'
import {STAGES,type CourseState} from '@/lib/course'
import {toast} from 'sonner'
import type {StateUpdater} from '@/lib/store'

type Connection={key:string;code:string;version:number}
function storage(id:string){return 'class:'+sessionStorage.getItem('uid')}
function connection(id:string):Connection|null{
 return JSON.parse(sessionStorage.getItem(storage(id))||'null')
}
export async function submitWork(state:CourseState){
 if(sessionStorage.getItem('studentDemo')==='yes'){
 toast.info('模拟体验不会提交到真实班级')
 return false
 }
 const id=state.cover.number.trim()
 const invite=new URLSearchParams(location.search).get('course')
 const saved=connection(id)
 if(!invite&&!saved){toast.error('请通过教师分享的课堂链接提交，草稿已保留');return false}
 if(!id){toast.error('请先填写学号');return false}
 if(invite&&saved&&saved.code!==invite){toast.error('此学号已关联其他班级，请核对课堂链接');return false}
 const room=saved||{code:invite,key:Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join(''),version:0}
 try{
 const result=await classroom('submit',{...room,state:{...state,chat:[],sources:state.sources.map(s=>({...s,raw:''}))}})
 sessionStorage.setItem(storage(id),JSON.stringify({...room,version:result.version}))
 return true
 }catch(e){toast.error((e as Error).message);return false}
}

export function useTeacherFeedback(number:string,update:(u:StateUpdater)=>void){
 useEffect(()=>{
 const id=number.trim()
 if(!id)return
 let live=true
 const check=async()=>{
 const room=connection(id)
 let history:PathNote[]=[]
 let s:CourseState|undefined
 if(room){
 const reply:Learner=await classroom('feedback',room)
 if(!live||!reply.version||connection(id)?.version!==room.version)return
 history=reply.history;s=reply.state
 sessionStorage.setItem(storage(id),JSON.stringify({...room,version:reply.version}))
 toast.success('教师反馈已更新，可在过程记录中查看')
 }
 if(!live||(!s&&!history.length))return
 update(prev=>{
 if(prev.cover.number.trim()!==id)return prev
 const notes=history.filter(h=>!prev.logs.some(l=>l.id==='path-'+h.time)).map(h=>({id:'path-'+h.time,createdAt:h.time,text:'教师'+(h.revision?'要求补做':'确认学习路径')+' · '+(STAGES[h.step]?.short||'完成学习')+'　'+h.note}))
 if(!s&&!notes.length)return prev
 const same=s&&prev.topic===s.topic&&prev.aim===s.aim&&prev.origin===s.origin
 const review=s?{topicReviews:s.topicReviews,outlineReviews:s.outlineReviews,teacherGrade:s.teacherGrade,reportAnnotations:s.reportAnnotations,
 ...(same?{topicStatus:s.topicStatus}:{}),
 ...(same&&JSON.stringify(prev.questions)===JSON.stringify(s.questions)?{outlineStatus:s.outlineStatus}:{})}:{}
 return {...prev,...review,logs:[...prev.logs,...notes].slice(-200)}
 })
 }
 const run=()=>void check().catch(()=>{})
 run();const timer=setInterval(run,12000)
 return()=>{live=false;clearInterval(timer)}
 },[number,update])
}
