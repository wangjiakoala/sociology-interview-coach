'use client'
import {useState} from 'react'
import {ArrowRight,BookOpen,GraduationCap,NotebookPen,Play} from 'lucide-react'
import './login.css'

export default function Login(){
 const [teacher,setTeacher]=useState(false)
 const [register,setRegister]=useState(false)
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 async function enter(action:string,data={}){
   setBusy(true)
   setError('')
   try{
     const role=teacher?'teacher':'student'
     const res=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,role,action})})
     if(!res.ok){setError(res.status===400?await res.text():'暂时无法登录，请重试');setBusy(false);return}
     const course=new URLSearchParams(location.search).get('course')
     location.replace(teacher?'/teacher':course&&action!=='demo'?'/?course='+encodeURIComponent(course):'/')
   }catch{setError('连接失败，请重试');setBusy(false)}
 }
 return <main className="entry">
 <div className="welcome">
 <small><BookOpen size={21}/> 社会学访谈智能体</small>
 <h1>从身边开始</h1><p>留意日常里，值得多问一句的事。</p>
 </div>
 <section>
 <div className="roles">{['学生端','教师端'].map((name,i)=><button key={name} aria-pressed={teacher===!!i} disabled={busy} onClick={()=>{setTeacher(!!i);setRegister(false);setError('')}}>{i?<GraduationCap/>:<NotebookPen/>}{name}</button>)}</div>
 <h2>{teacher?'教师登录':register?'注册学生账号':'学生登录'}</h2>
 <form key={String(teacher)+register} onSubmit={e=>{
   e.preventDefault()
   void enter(register?'register':'login',Object.fromEntries(new FormData(e.currentTarget)))
 }}>
 {teacher?<label>教师验证码<input className="pin" type="password" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} placeholder="请输入 6 位验证码"/></label>:<>
 <label>学号<input name="login" autoComplete="username" required pattern={"[A-Za-z0-9._\\-]{2,40}"} title="2 到 40 位数字、字母、点、下划线或短横线" placeholder="请输入学号"/></label>
 <label>密码<input name="password" type="password" required minLength={8} maxLength={128} autoComplete={register?'new-password':'current-password'} placeholder={register?'请设置至少 8 位密码':'请输入密码'}/></label>
 </>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy}>{busy?'请稍候…':register?'注册并登录':teacher?'进入教师工作台':'登录'} <ArrowRight/></button>
 </form>
 {!teacher&&<>
 {!register&&<button className="trial" disabled={busy} onClick={()=>enter('demo')}><Play/>学生模拟登录</button>}
 <button className="signup" disabled={busy} onClick={()=>{setRegister(!register);setError('')}}>{register?'已有账号，返回登录':'首次使用？注册学生账号'}</button>
 </>}
 </section></main>
}
