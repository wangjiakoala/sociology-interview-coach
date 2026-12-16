'use client'
import {useEffect,useState,type ComponentType} from 'react'
import {ArrowLeft,Maximize2,Minimize2,RefreshCw,Users,Route,ClipboardCheck,BookOpen,ChevronRight,Plus,Check,Monitor} from 'lucide-react'
import {toast} from 'sonner'
import {Toaster} from './ui/sonner'
import {CourseHeader} from './course-ui'
import {createDemoClassStudents} from '@/lib/demo-class'
import {classroom,type Room,type Learner,type PathNote} from '@/lib/classroom'
import {STAGES,type CourseState} from '@/lib/course'
import {buildTeacherInsights} from '@/lib/teacher-insights'
import type {CourseStore,StateUpdater} from '@/lib/store'
import './class-board.css'

type Desk=ComponentType<{state:CourseState;update:(u:StateUpdater)=>void;log:(t:string)=>void;remote?:boolean}>
const fmt=(v:string)=>v?new Date(v).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'—'
function inspect(row:Learner){
 const s=row.state,a=buildTeacherInsights(s)
 const latest=row.history.at(-1)
 const pendingPath=!latest||(row.updated>latest.time&&(latest.revision||a.stages[latest.step]?.complete))
 const flags=[a.pendingCount>0,pendingPath,['已退回'].includes(s.topicStatus)||s.outlineStatus==='已退回',a.filledQuestionCount>0&&a.filledQuestionCount<10,a.unconfirmedSourceCount>0||s.records.some(x=>!x.consent),s.reportStatus==='已提交'&&!s.teacherGrade.grade]
 return {...row,a,flags}
}
const filters=['待教师审核','路径待确认','选题或提纲退回','已设计但不足 10 题','原话或同意待核实','报告待评']
const tips=['核对提交材料，反馈具体修改意见','查看六步证据后指定下一步','对照退回意见，安排二次辅导','示范开放式提问，补足追问','先核对知情同意与访谈原话','核对引文和分析，再填写评价']
export function ClassBoard({local,Review,projection=false}:{local:CourseStore;Review:Desk;projection?:boolean}){
 const [rooms,R]=useState<Room[]>([])
 const [source,S]=useState(()=>projection?(location.search.includes('demo=1')?'demo':rooms.find(r=>r.code===localStorage.getItem('project-room'))?.code||rooms[0]?.code||'demo'):rooms[0]?.code||'empty'),[rows,D]=useState<Learner[]>([]),[chosen,C]=useState<Learner>(),[q,Q]=useState(''),[filter,F]=useState(''),[screen,P]=useState(false),[name,N]=useState(''),[creating,A]=useState(false),[tick,T]=useState(0),[error,E]=useState(''),[stamp,U]=useState('')
 const room=rooms.find(r=>r.code===source),demo=source==='demo'
 function change(v:string){S(v);D([]);F('');Q('');E('');U('');A(false);C(undefined)}
 useEffect(()=>{
 classroom('rooms',{}).then((list:Room[])=>{
 R(list)
 change(projection&&location.search.includes('demo=1')?'demo':(projection&&list.find(r=>r.code===localStorage.getItem('project-room'))?.code)||list[0]?.code||'empty')
 }).catch(e=>E(e.message))
 },[projection])
 async function create(){
 if(!name.trim())return toast.error('请填写班级名称')
 try{const next=await classroom('create',{name});R([next,...rooms]);change(next.code);N('')}catch(e){toast.error((e as Error).message)}
 }
 useEffect(()=>{
 if(chosen)return
 if(demo){D(createDemoClassStudents().map(x=>({...x,updated:'',history:[],version:0})));return}
 if(!room)return
 let live=true
 async function load(){try{const data=await classroom('list',room!);if(live){D(data);E('');U(new Date().toLocaleTimeString('zh-CN'))}}catch(e){if(live)E((e as Error).message)}}
 load();const t=setInterval(load,15000);return()=>{live=false;clearInterval(t)}
 },[room,demo,tick,chosen])
 useEffect(()=>{const fn=()=>{if(!document.fullscreenElement)P(false)};document.addEventListener('fullscreenchange',fn);return()=>document.removeEventListener('fullscreenchange',fn)},[])
 function present(){if(screen){P(false);if(document.fullscreenElement)void document.exitFullscreen()}else{Q('');F('');A(false);P(true);document.documentElement.requestFullscreen?.().catch(()=>{});window.scrollTo(0,0)}}
 const students=rows.map(inspect),n=rows.length
 const count=(k:number)=>students.filter(s=>s.flags[k]).length
 const done=STAGES.map((_,i)=>students.filter(s=>s.a.stages[i].complete).length)
 const percent=(x:number)=>n?Math.round(x/n*100):0
 const summary=[['同步学生',n,Users,''],['待审学生',count(0),ClipboardCheck,filters[0]],['路径待确认',count(1),Route,filters[1]],['报告已提交',done[4],BookOpen,'已交报告']] as const
 const list=students.filter(s=>(!filter||(filter==='已交报告'?s.a.stages[4].complete:filters.includes(filter)?s.flags[filters.indexOf(filter)]:s.a.stages.some((a,i)=>STAGES[i].short===filter&&!a.complete)))&&[s.state.cover.name,s.id,s.state.topic,s.state.cover.number].join(' ').includes(q.trim()))
 const pick=(f:string)=>{F(filter===f?'':f);Q('');if(f&&!screen)document.getElementById('roster')?.scrollIntoView({behavior:'smooth'})}
 const header=!screen&&<CourseHeader state={local.state} teacher/>
 if(projection)return <Projection students={students} room={room} demo={demo} stamp={stamp} error={error} fullscreen={screen} present={present} refresh={()=>T(tick+1)}/>
 return <>{header}<Toaster position="top-center" richColors/>
 {chosen?<Individual key={chosen.id} local={local} Review={Review} row={chosen} room={chosen.id==='local'?undefined:room} demo={demo&&chosen.id!=='local'} back={()=>C(undefined)}/>:
 <main className={'cb '+(screen?'project':'')}>
 <div className="cb-tools"><div><small>FIELD NOTES　 /　 TEACHING</small><h1>班级学情总览</h1></div>
 {!screen&&<><select aria-label="选择班级" value={source} onChange={e=>change(e.target.value)}>
 {!rooms.length&&<option value="empty">我的班级</option>}{rooms.map(r=><option key={r.code} value={r.code}>{r.name}</option>)}<option value="demo">20 人教学演示</option></select>
 <button onClick={()=>A(!creating)}><Plus/>新建班级</button></>}
 <button className="solid" onClick={()=>{if(room)localStorage.setItem('project-room',room.code);location.assign('/teacher/screen'+(room?'':'?demo=1'))}}><Maximize2/>教学大屏</button></div>
 {creating&&!screen&&<section className="cb-create"><input placeholder="班级名称" maxLength={40} value={name} onChange={e=>N(e.target.value)}/><button className="solid" disabled={!name.trim()} onClick={create}>创建班级</button><span>班级将绑定当前教师账号。</span></section>}
 <div className="cb-info">{demo?'教学演示 · 20 人虚拟数据，操作不写入真实班级':room?<>{room.name}　{!screen&&<><button onClick={()=>{const url=location.origin+'/?course='+room.code;if(navigator.clipboard)navigator.clipboard.writeText(url).then(()=>toast.success('已复制课堂链接')).catch(()=>prompt('课堂链接',url));else prompt('课堂链接',url)}}>复制课堂链接</button></>}<span>{stamp?'更新于 '+stamp:'正在加载'} · 每 15 秒刷新</span><button aria-label="刷新" onClick={()=>T(tick+1)}><RefreshCw/></button></>:'尚未创建班级 · 可先体验教学大屏'}</div>
 {error&&<p role="alert">{error}</p>}
 {!n&&!screen&&<section className="cb-create"><span>{room?'将课堂链接发给学生，学生首次提交后会出现在这里。':'新建班级后，将课堂链接发给学生。大屏只统计已提交的作业。'}</span><button className="solid" onClick={()=>change('demo')}><Monitor/>体验 20 人演示</button></section>}
 <div className="cb-stats">{summary.map(([title,value,Icon,f])=><button key={title} onClick={()=>pick(f)}><Icon/><span>{title}</span><strong>{value}</strong><em>{n&&f?percent(value)+'%':'人'}</em></button>)}</div>
 <div className="cb-panels"><section><h2>六阶段完成情况 <small>{screen?'点选查看未完成组的汇总':'点选查看未完成人员'}</small></h2>
 {STAGES.map(({short},i)=><button className="cb-bar" key={short} onClick={()=>pick(short)}><span>{short}</span><i><b style={{width:percent(done[i])+'%'}}/></i><strong>{done[i]} / {n}</strong><em>{percent(done[i])}%</em></button>)}</section>
 <section><h2>教学跟进 <small>同一学生可计入多项</small></h2>{[2,3,4,5].sort((a,b)=>count(b)-count(a)).map(i=><button className={count(i)?'cb-priority':'cb-priority quiet'} key={i} onClick={()=>pick(filters[i])}><strong>{count(i)}</strong><span>{filters[i]}<small>{tips[i]}</small></span><ChevronRight/></button>)}</section></div>
 <section className="cb-roster" id="roster"><div className="cb-tools"><h2>{screen?'课堂过程指标':'学生学习路径'}</h2>{!screen&&<input aria-label="搜索学生" placeholder="搜索姓名、学号或选题" value={q} onChange={e=>Q(e.target.value)}/>}</div>
 {filter&&<button onClick={()=>F('')}>{STAGES.some(x=>x.short===filter)?filter+'未完成':filter} · {list.length} 人　×</button>}
 {screen?<div className="cb-totals">{['已设计问题','逐题诊断次数','确认原话','已生成学习评价'].map((t,i)=><span key={t}>{t}<strong>{list.reduce((v,s)=>v+[s.a.filledQuestionCount,s.a.questionRoundCount,s.state.records.length,Number(s.a.hasLearningEvaluation)][i],0)}</strong></span>)}</div>:
 <><div className="cb-scroll"><table><thead><tr><th>学生 / 选题</th>{STAGES.map(s=><th key={s.short}>{s.short}</th>)}<th>路径确认</th><th>最近同步</th><th>操作</th></tr></thead><tbody>
 {list.map(s=><tr key={s.id}><td><b>{s.state.cover.name} · {s.state.cover.number}</b><small>{s.state.topic||'未填写选题'}</small></td>{s.a.stages.map(a=><td key={a.id} className={a.complete?'ok':a.attention?'warn':''}>{a.complete?'✓ ':''}{a.status}</td>)}<td>{s.flags[1]?'待确认':s.history.at(-1)?.revision?'需补做':'已确认'}</td><td>{fmt(s.updated)}</td><td><button onClick={()=>{C(s);window.scrollTo(0,0)}}>查看与确认 <ChevronRight/></button></td></tr>)}</tbody></table></div>{!list.length&&<p className="py-6 text-center">暂无匹配的学生</p>}</>}</section></main>}</>
}

function Individual({row,room,local,Review,back,demo}:{row:Learner;room?:Room;local:CourseStore;Review:Desk;back:()=>void;demo:boolean}){
 const [draft,D]=useState(row.state),[history,H]=useState(row.history),[version,V]=useState(row.version),[busy,B]=useState(false)
 const personal=row.id==='local',state=personal?local.state:draft
 const a=buildTeacherInsights(state)
 const next=a.stages.findIndex(s=>!s.complete)
 const [step,S]=useState(next<0?6:next),[note,N]=useState(''),[revision,R]=useState(false)
 const [published,J]=useState(row.state)
 const dirty=!personal&&draft!==published
 async function publish(path?:PathNote){
 B(true)
 try{
 if(room){
 const saved=await classroom('review',{...room,id:row.id,version,state:path?published:state,path});V(saved.version);H(saved.history)
 }else if(path){
 const all=[...history,path];H(all)
 if(personal)localStorage.setItem('local-path:'+state.cover.number,JSON.stringify(all))
 }
 if(!path)J(state);if(path)N('')
 toast.success(demo?'演示已更新，退出后不保存':path?'学习路径已确认':'审核结果已发布')
 }catch(e){toast.error((e as Error).message)}finally{B(false)}
 }
 return <><div className="cb individual">
 <div className="cb-tools"><button onClick={()=>{if(!dirty||demo||confirm('审核修改尚未发布，确定离开？'))back()}}><ArrowLeft/>返回数据中心</button><h2>{state.cover.name||'本机学生'}　{state.cover.number}</h2><small>{demo?'演示 · 不保存':room?.name||'本机作业'}</small></div>
 <section><h2>确认学习路径</h2><div className="cb-route">{a.stages.map((s,i)=><button key={s.id} className={step===i?'chosen':''} onClick={()=>S(i)}>{s.name} · {s.status}<small>{s.detail}</small></button>)}</div>
 <div className="cb-tools"><select aria-label="路径决定" value={Number(revision)} onChange={e=>R(!!Number(e.target.value))}><option value="0">确认下一步</option><option value="1">要求补做</option></select><select aria-label="指定学习环节" value={step} onChange={e=>S(+e.target.value)}>{STAGES.map((s,i)=><option key={i} value={i}>{s.short}</option>)}<option value={6}>完成学习</option></select>
 <input style={{flex:'1 1 240px'}} value={note} maxLength={800} onChange={e=>N(e.target.value)} placeholder="填写确认依据和给学生的建议"/>
 <button className="solid" disabled={busy||dirty||!note.trim()||(!state.cover.number&&!demo)||(step===6&&(revision||next>=0))} onClick={()=>publish({step,note,revision,time:new Date().toISOString()})}><Check/>确认学习路径</button></div>
 <p>路径用于指导学生，选题和提纲仍须在下方单独审核。{dirty&&"请先发布暂存的审核结果，再确认路径。"}{!state.cover.number?'请先填写学生学号。':''}</p>
 {history.slice().reverse().map(h=><p key={h.time}>{fmt(h.time)}　{h.revision?'补做':'确认'} · {STAGES[h.step]?.short||'完成学习'}　{h.note}</p>)}</section>
 </div>
 {!personal&&<div className="cb-publish">{demo?'演示模式':dirty?'已暂存 · 发布后学生可接收':'审核后请发布给学生'}<button disabled={busy||!dirty} onClick={()=>publish()}>发布审核结果</button></div>}
 <Review state={state} remote={!personal} update={personal?local.update:u=>D(prev=>typeof u==='function'?u(prev):{...prev,...u})} log={personal?local.log:()=>{}}/></>
}

function Projection({students,room,demo,stamp,error,fullscreen,present,refresh}:{students:ReturnType<typeof inspect>[];room?:Room;demo:boolean;stamp:string;error:string;fullscreen:boolean;present:()=>void;refresh:()=>void}){
 const [now,setNow]=useState(new Date())
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),1000);return()=>clearInterval(timer)},[])
 const n=students.length,total=(fn:(s:ReturnType<typeof inspect>)=>number)=>students.reduce((a,s)=>a+fn(s),0)
 const count=(i:number)=>total(s=>Number(s.flags[i]))
 const completed=STAGES.map((_,i)=>total(s=>Number(s.a.stages[i].complete)))
 const pct=(x:number)=>n?Math.round(100*x/n):0
 const average=pct(completed.reduce((v,c)=>v+c,0)/6)
 const metrics=[['同步学生',n,'人'],['待审学生',count(0),'人'],['路径待确认',count(1),'人'],['报告提交率',pct(completed[4]),'%']]
 const evidence=[['已设计问题',total(s=>s.a.filledQuestionCount),'题'],['逐题修改',total(s=>s.a.questionRoundCount),'轮'],['已确认原话',total(s=>s.state.records.length),'条'],['已交报告',completed[4],'份'],['完成学习评价',completed[5],'人']]
 const steps=STAGES.map((_,i)=>total(s=>Number(s.a.stages.findIndex(t=>!t.complete)===i)))
 const peak=steps.indexOf(Math.max(...steps))
 return <main className="wall">
 <header><div className="wall-brand"><BookOpen/>社会学访谈智能体<small>{demo?'教学演示 · 虚拟数据':room?.name}</small></div>
 <h1>课堂学情数据大屏</h1>
 <div className="wall-clock"><time>{now.toTimeString().slice(0,8)}</time><button aria-label="刷新数据" onClick={refresh}><RefreshCw/></button><button aria-label={fullscreen?'退出全屏':'全屏显示'} onClick={present}>{fullscreen?<Minimize2/>:<Maximize2/>}</button><a href="/teacher">控制台</a></div></header>
 <div className="wall-kpis">{metrics.map(([label,v,unit],i)=><div key={label}><small>0{i+1}</small><span>{label}</span><strong>{!n&&i===3?'—':v}</strong><em>{unit}</em></div>)}</div>
 <div className="wall-mid">
 <section><h2>六阶段完成情况</h2><div className="wall-bars">{completed.map((v,i)=><div key={i}><span>{STAGES[i].short}</span><b>{v} 人</b><em>{pct(v)}%</em><i><u style={{width:pct(v)+'%'}}/></i></div>)}</div></section>
 <section className="wall-center"><h2>全班平均完成度</h2>
 <div className="wall-ring"><svg viewBox="0 0 220 220" aria-hidden="true">
 <circle cx="110" cy="110" r="105" stroke="#86b29c" strokeDasharray="1 5" strokeWidth="4"/>
 <circle cx="110" cy="110" r="90" stroke="#30554b" strokeWidth="13"/>
 <circle cx="110" cy="110" r="90" stroke="#eaca83" strokeWidth="13" pathLength="100" strokeDasharray={average+' 100'} transform="rotate(-90 110 110)" strokeLinecap="round"/>
 <circle cx="110" cy="110" r="76" stroke="#568475"/></svg>
 <div><strong>{n?average+'%':'—'}</strong><small>六阶段等权平均</small></div></div>
 <p>{n?steps[peak]?<>最集中的下一步　<b>{STAGES[peak].short} · {steps[peak]} 人</b></>:'全班已完成六个阶段':'等待学生首次同步'}</p></section>
 <section><h2>教学跟进重点</h2><div className="wall-focus">{[2,3,4,5].sort((a,b)=>count(b)-count(a)).map(i=><div key={i}><strong>{count(i)}</strong><span>{filters[i]}<small>{tips[i]}</small></span></div>)}</div></section>
 </div>
 <section className="wall-evidence">{evidence.map(([t,v,u])=><div key={t}><span>{t}</span><strong>{v}</strong><em>{u}</em></div>)}</section>
 <footer><span>{demo?'教学演示 · 20 人虚拟班级':error||'最近刷新 '+(stamp||'读取中')+'　·　每 15 秒刷新'}</span><span>按已同步学生统计　·　跟进人数可重叠　·　下一步取首个未完成环节</span></footer>
 </main>
}
