import {cookies} from 'next/headers'
import {scryptSync,timingSafeEqual} from 'node:crypto'
import {createDemoClassStudents} from '@/lib/demo-class'
import {database,token,digest,denied} from '@/lib/accounts'

export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return denied()
 const {role,login:raw,password,action,code}=await req.json()
 const jar=await cookies(),db=database()
 const fail=(message:string)=>new Response(message,{status:400})
 try{
 const old=digest(jar.get('field_session')?.value||'')
 const now=Date.now()
 db.prepare('DELETE FROM sessions WHERE expires<?').run(now)
 const cleanDemo=()=>{
   db.exec(`DELETE FROM forms WHERE uid IN (SELECT id FROM users WHERE login LIKE '@demo-%' AND id NOT IN (SELECT uid FROM sessions));
   DELETE FROM users WHERE login LIKE '@demo-%' AND id NOT IN (SELECT uid FROM sessions);`)
 }
 if(action==='logout'){
 db.prepare('DELETE FROM sessions WHERE token=?').run(old)
 cleanDemo()
 jar.delete('field_session')
 return Response.json({})
 }
 function start(uid:number){
   const value=token()
   db.prepare('DELETE FROM sessions WHERE token=?').run(old)
   db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(value),uid,now+43200000)
   cleanDemo()
   jar.set('field_session',value,{httpOnly:true,sameSite:'lax',secure:new URL(req.url).protocol==='https:',path:'/',maxAge:43200})
   return Response.json({role})
 }
 if(role==='teacher'){
   if(action!=='login'||!process.env.TEACHER_LOGIN_CODE||code!==process.env.TEACHER_LOGIN_CODE)return fail('验证码不正确，请重新输入')
   db.prepare('INSERT OR IGNORE INTO users(role,login,salt,hash) VALUES(?,?,?,?)').run(role,'@teacher',token(),token())
   return start(db.prepare('SELECT id FROM users WHERE login=?').get('@teacher').id)
 }
 if(role==='student'&&action==='demo'){
   const sample=createDemoClassStudents()[15].state
   sample.photos=[]
   sample.cover.number='SIM-016'
   const uid=-parseInt(token().slice(0,12),16)-1
   db.prepare('INSERT INTO users(id,role,login,salt,hash) VALUES(?,?,?,?,?)').run(uid,role,'@demo-'+token(),token(),token())
   db.prepare('INSERT INTO forms VALUES(?,?,1,?)').run(uid,JSON.stringify(sample),now)
   return start(Number(uid))
 }
 const login=String(raw||'').trim()
 if(role!=='student'||!['register','login'].includes(action)||!/^[\w.-]{2,40}$/.test(login)||typeof password!=='string'||password.length<8||password.length>128)return fail('请检查账号，密码需为 8 至 128 位')
 const key=role+':'+login
 db.prepare('DELETE FROM attempts WHERE until<?').run(now)
 if(db.prepare('SELECT 1 FROM attempts WHERE account=? AND count>=10').get(key))return fail('尝试次数过多，请稍后再试')
 db.prepare('INSERT INTO attempts VALUES(?,1,?) ON CONFLICT(account) DO UPDATE SET count=count+1').run(key,now+300000)
 let user=db.prepare('SELECT * FROM users WHERE role=? AND login=?').get(role,login)
 if(action==='register'){
 if(user)return fail('账号已注册，请直接登录')
 const salt=token()
 const result=db.prepare('INSERT INTO users(role,login,salt,hash) VALUES(?,?,?,?)').run(role,login,salt,scryptSync(password,salt,64).toString('hex'))
 user={id:result.lastInsertRowid}
 }else if(!user||!timingSafeEqual(scryptSync(password,user.salt,64),Buffer.from(user.hash,'hex')))return fail('身份、账号或密码有误')
 db.prepare('DELETE FROM attempts WHERE account=?').run(key)
 return start(user.id)
 }finally{db.close()}
}
