import {current,database,denied} from '@/lib/accounts'
import {randomBytes,createHash} from 'node:crypto'
import {createEmptyState,restoreState,STAGES,reportIssues,filledQuestions} from '@/lib/course'
import {buildTeacherInsights} from '@/lib/teacher-insights'
import type {Learner} from '@/lib/classroom'
type Member=Learner & {secret:string}
type ClassData={name:string;members:Member[]}
const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
const fail=(s:string)=>new Response(s,{status:400})
const visible=({id,state,history,version,updated}:Member)=>({id,state,history,version,updated})
export async function POST(req:Request){
 const user=await current()
 if(!user)return denied()
 if(user.login.startsWith('@demo-'))return fail('模拟体验不会提交到真实班级')
 const db=database()
 try{
 const raw=await req.text()
 if(raw.length>3000000)return fail('材料过大，请精简后同步')
 const b=JSON.parse(raw)
 const teacher=user.role==='teacher'
 if(!(teacher?['rooms','create','list','review']:['submit','feedback']).includes(b.action))return denied()
 if(b.action==='rooms')return Response.json(db.prepare('SELECT name,code FROM rooms WHERE uid=? ORDER BY rowid DESC').all(user.id))
 if(b.action==='create'){
 const name=String(b.name||'').trim().slice(0,40),code=randomBytes(5).toString('hex').toUpperCase()
 if(!name)return fail('请填写班级名称')
 db.prepare('INSERT INTO rooms VALUES(?,?,?,?)').run(code,user.id,name,JSON.stringify({name,members:[]}))
 return Response.json({name,code})
 }
 const code=b.code
 if(typeof code!=='string'||!/^[A-F0-9]{10}$/.test(code))return fail('请检查班级码')
 db.exec('BEGIN IMMEDIATE')
 const row=db.prepare('SELECT uid,data FROM rooms WHERE code=?').get(code)
 if(!row||teacher&&row.uid!==user.id)return denied()
 const membership=db.prepare('SELECT code FROM memberships WHERE uid=?').get(user.id)
 if(!teacher&&membership&&membership.code!==code)return denied()
 const room:ClassData=JSON.parse(row.data)
 const secret=digest('student:'+user.id)
 const save=(data:ClassData)=>{
 db.prepare('UPDATE rooms SET data=? WHERE code=?').run(JSON.stringify(data),code)
 if(!teacher)db.prepare('INSERT OR IGNORE INTO memberships VALUES(?,?)').run(user.id,code)
 db.exec('COMMIT')
 }
 if(teacher&&b.action==='list')return Response.json(room.members.map(visible))
 const member=room.members.find(m=>teacher?m.id===b.id:m.secret===secret)
 if(b.action==='submit'&&!teacher){

 const state=restoreState(b.state)
 if(state.outlineStatus==='待审核'&&filledQuestions(state)<10)return fail('提纲至少需要 10 道非空问题')
 if(state.reportStatus==='已提交'){
   const issues=reportIssues(state)
   if(issues.length)return fail(issues[0])
 }
 const id=user.login
 state.cover.number=id
 if(id==="local"||!state.cover.name.trim()||!id||id.length>60)return fail('请先填写姓名和学号')
 if(member?member.id!==id:room.members.some(m=>m.id===id))return fail('学号不匹配或已加入，请核对账号')
 if(member&&b.version!==member.version)return fail('教师有新反馈，请先接收')
 state.chat=[];state.sources.forEach(s=>s.raw='')
 // Only the owning teacher can issue decisions for this class.
 const old=member?.state||createEmptyState()
 const sameTopic=(['topic','aim','origin'] as const).every(k=>state[k]===old[k])
 const sameOutline=sameTopic&&JSON.stringify([state.questions,state.intents])===JSON.stringify([old.questions,old.intents])
 for(const k of ['topicStatus','outlineStatus'] as const){
   const unchanged=k==='topicStatus'?sameTopic:sameOutline
   if(state[k]==='已通过'||state[k]==='已退回')state[k]=unchanged?old[k]:'待审核'
   if(!member&&b.state[k]==='已通过')state[k]='待审核'
 }
 state.topicReviews=old.topicReviews
 state.outlineReviews=old.outlineReviews
 state.reportAnnotations=old.reportAnnotations
 state.teacherGrade=old.teacherGrade
 buildTeacherInsights(state)
 const next={id,state,history:member?.history||[],secret,version:(member?.version||0)+1,updated:new Date().toISOString()}
 if(member)Object.assign(member,next);else room.members.push(next)
 save(room)
 return Response.json({version:next.version,name:room.name,id,topicStatus:state.topicStatus,outlineStatus:state.outlineStatus})
 }
 if(!member)return fail('无权查看该记录')
 if(!teacher&&b.action==='feedback'){
 if(member.version===b.version)return Response.json({})
 return Response.json(visible(member))
 }
 if(!teacher||b.action!=='review')return fail('没有教师权限')
 if(b.version!==member.version)return fail('学生材料已更新，请返回大屏重新打开')
 const {topicStatus,outlineStatus,topicReviews,outlineReviews,teacherGrade,reportAnnotations}=restoreState(b.state)
 Object.assign(member.state,{topicStatus,outlineStatus,topicReviews,outlineReviews,teacherGrade,reportAnnotations})
 if(b.path){
 const {step,note,revision}=b.path
 if(!Number.isInteger(step)||step<0||step>STAGES.length||!String(note).trim())return fail('请选择学习路径并填写意见')
 member.history.push({step,note:String(note).slice(0,800),revision:!!revision,time:new Date().toISOString()})
 }
 member.version++
 save(room)
 return Response.json(visible(member))
 }catch{return fail('班级数据读写失败，请检查材料或服务器存储')}finally{db.close()}
}
