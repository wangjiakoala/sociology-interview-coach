import {current,database,denied} from '@/lib/accounts'
export async function GET(){
 const user=await current()
 if(!user)return denied()
 const db=database()
 try{
 const row=db.prepare('SELECT body,version FROM forms WHERE uid=?').get(user.id)
 const membership=db.prepare('SELECT code FROM memberships WHERE uid=?').get(user.id)
 return Response.json({user:user.login.startsWith('@demo-')?{...user,login:"SIM-016",demo:true}:user,version:row?.version||0,state:row?JSON.parse(row.body):null,code:membership?.code},{headers:{'Cache-Control':'no-store'}})
 }finally{db.close()}
}
export async function PUT(req:Request){
 const user=await current()
 if(!user||user.role!=='student')return denied()
 const {uid,version,state}=await req.json()
 if(uid!==user.id||!Number.isSafeInteger(version)||!state?.cover||!Array.isArray(state.report))return denied()
 const db=database()
 try{
 const body=JSON.stringify(state)
 const result=version===0?db.prepare('INSERT OR IGNORE INTO forms VALUES(?,?,1,?)').run(uid,body,Date.now()):
 db.prepare('UPDATE forms SET body=?,version=version+1,updated=? WHERE uid=? AND version=?').run(body,Date.now(),uid,version)
 return result.changes?Response.json({version:version+1}):new Response('其他窗口已更新，请刷新',{status:409})
 }finally{db.close()}
}
