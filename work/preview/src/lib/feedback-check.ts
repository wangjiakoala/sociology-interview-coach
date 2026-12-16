import {REPORT_CHAPTERS} from './course'
import {levels,rubric,levelGuide} from './rubric'
import type {CourseState} from './course'

type Input=Record<string,unknown>
type Question={question:string;number:number}
type Evaluation=Pick<CourseState,'topic'|'origin'|'aim'|'access'|'groupWork'|'logs'|'reflection'> & {
 questions:QuestionWithText[]
 interviewSources: {respondent:string;recording:string;observation:string;consents:Record<string,boolean|string>;rows:{question:string;quote:string;follow:string}[]}[]
 selectedEvidence:CourseState['records']
 reportSections:{title:string;text:string;chapter:string}[]
 questionRevisionRounds:{number:number;rounds:{text:string}[]}[]
}
type QuestionWithText={number:number;text:string}
const leading=/(?:是不是|是否|难道|不就是|难道不是).{0,6}(?:因为|由于)|你也觉得|你不觉得|为什么因为/
export function checkQuestions(mode:string,input:Input,answer:string){
 const single=mode==='question'
 const list:Question[]=single?[{question:String(input.question||''),number:Number(input.questionNumber)}]:Array.isArray(input.questions)?input.questions:[]
 const items=list.filter(x=>x?.question?.trim())
 const lines=answer.split('\n')
 const feedback=items.map(({question,number})=>{
   const prefix='第'+number+'题'
   if(leading.test(question))return prefix+'｜建议修改｜“'+question+'”预设了原因，容易让对方只回答是或否。先请对方回忆一次具体选择，再追问当时的考虑。'
   const line=lines.find(l=>new RegExp('第\\s*'+number+'\\s*题\\s*[｜|]').test(l))
   return line?.trim()||prefix+'｜待核查｜请检查问法是否开放、中立，能否讲出具体经历。'
 })
 if(single)return leading.test(items[0]?.question||'')?'【题号与判断】'+feedback[0]+'\n【结果边界】仅供自查，最终由教师审核。':answer
 const experience=items.find(x=>/回忆|回想|最近一次|上一次|讲讲|经历/.test(x.question))
 const reason=items.find(x=>/因为|为何|为什么|看法|评价/.test(x.question))
 const order=experience&&reason&&items.indexOf(experience)>items.indexOf(reason)
 const needs=items.filter((_,i)=>feedback[i].includes('建议修改')).map(x=>'第'+x.number+'题')
 const overview=lines.find(l=>l.includes('整体顺序与覆盖'))
 return ['【逐题反馈】',...feedback,'','【提纲总评】','已填写 '+items.length+' 道'+(items.length<10?'，还需补 '+(10-items.length)+' 道':'，已达到最低题量'),
 order?'第'+reason.number+'题先问原因或看法，第'+experience.number+'题才问具体经历。建议先问经历。':overview||'请核对经历、原因与看法的顺序及研究问题覆盖情况。',
 needs.length?'优先修改 · '+needs.join('、'):'请复核各题是否紧扣研究问题。','【结果边界】仅供自查，最终由教师审核。'].join('\n')
}

// Only display evidence copied from the submitted material, never model-generated quotations.
export function evaluationPlan(input:Input){
 const s=input as Evaluation
 const groups:string[][]=rubric.map(()=>[])
 function add(i:number,label:string,text?:string){
   if(text?.trim())groups[i].push(label+' · '+text.trim().replace(/\s+/g,' ').slice(0,140))
 }
 add(0,'选题',s.topic);add(0,'研究问题',s.aim);add(0,'联系途径',s.access)
 for(const q of s.questions||[])add(1,'第'+q.number+'题',q.text)
 const selected=s.selectedEvidence||[]
 for(const source of s.interviewSources||[]){
   add(2,source.respondent+' 现场观察',source.observation)
   for(const row of source.rows||[])add(2,source.respondent+' 追问',row.follow)
 }
 for(const r of selected){
   add(2,r.respondent+' 访谈过程',[r.date,r.method,r.follow].filter(Boolean).join(' '))
   add(3,r.citation||r.respondent,r.quote)
 }
 for(const part of s.reportSections||[])add(4,part.title,part.text)
 add(5,'学习反思',s.reflection)
 add(5,'分工',s.groupWork)
 for(const q of s.questionRevisionRounds||[]){
   const current=s.questions?.find(x=>x.number===q.number)?.text
   const earlier=q.rounds.find(x=>x.text&&x.text!==current)
   if(earlier&&current)add(5,'第'+q.number+'题修改',earlier.text+' → '+current)
 }
 for(const log of (s.logs||[]).slice(-8))add(5,'过程记录',log.text)
 const evidence=groups.map((g,i)=>g.map((text,j)=>({id:(i+1)+'-'+(j+1),text})))
 const issues:string[]=[]
 if(!s.aim?.trim()||!s.topic?.trim())issues[0]='研究问题或选题缺失'
 if(groups[1].length<10)issues[1]='提纲未满十题'
 if(!s.interviewSources?.length||s.interviewSources.some(x=>!x.consents?.overall||!x.consents?.purpose||!x.consents?.anonymous||!x.consents?.withdraw||x.recording==='是'&&x.consents?.recording!=='是')){
   issues[2]='访谈授权需核对'
   issues[3]='材料授权需核对'
 }
 if(!selected.length||selected.some(x=>!x.consent))issues[3]='缺少已确认的访谈材料'
 if(!REPORT_CHAPTERS.slice(0,5).every(c=>s.reportSections?.some(p=>p.chapter===c&&p.text?.trim())))issues[4]='五章正文尚不完整'
 if(!groups[5].some(x=>!x.startsWith('过程记录 ·')))issues[5]='缺少可核对的修改、分工或反思，不能仅凭操作日志评定投入'
 const prompt='先核查各项材料是否充分，不能仅凭操作日志评优。以下缺项请标为待核查：'+issues.filter(Boolean).join('、')+'\n'+rubric.map((d,i)=>[d.name,levelGuide(i),...evidence[i].map(e=>e.id+' '+e.text)].join('\n')).join('\n\n')
 const suggestions=['明确调查对象、具体场景与可以联系到对方的途径。','先问具体经历，避免替受访者预设原因。','记录真实追问与当时的情境，确认匿名和访谈授权。','按受访者代号核对原话和上下文。','将主要发现与记录对照，说明结论适用范围。','说明一次修改的理由，或解释为何保留原方案。']
 function render(raw:string){
   let incomplete=false
   const rows=rubric.map((d,i)=>{
     const match=raw.match(new RegExp('(?:^|\\n)\\s*(?:\\d+[.、]\\s*)?'+d.name+'\\s*[｜|]\\s*(优秀|良好|合格|待改进)\\s*[｜|]\\s*(\\d+-\\d+)(?!\\d)'))
     const entry=evidence[i].find(e=>e.id===match?.[2])
     if(!entry||!match||issues[i]||(i===5&&entry.text.startsWith('过程记录 ·')&&match[1]==='优秀')){
       incomplete=true
       return d.name+'｜待核查｜'+(issues[i]||(entry?'仅凭操作日志不足以评优':evidence[i].length?'未能确认模型引用位置':'缺少可核对材料'))+'。'+suggestions[i]
     }
     const grade=match[1]
     const standard=d.standards[levels.findIndex(x=>x===grade)]
     return d.name+'｜'+grade+'\n参考判据 · '+standard+'\n材料节选 · '+entry.text+'\n建议 · '+suggestions[i]
   })
   const grade=raw.match(/【综合等级】[：:]?[ \t]*(优秀|良好|合格|待改进)[。 \t]*$/m)?.[1]
   const conflict=rows.some(row=>/^(访谈实施|调查报告|材料整理)｜待改进/.test(row)) && grade!=='待改进'
   const verify=incomplete||conflict||!grade||!selected.length||selected.some(r=>!r.consent)||!groups[4].length
   return '【综合等级】'+(verify?'待核查':grade)+'\n\n【六维评价】\n'+rows.join('\n\n')+'\n\n【评价边界】依据材料节选给出建议，待核查不计为低等级。真实性、材料对应和最终等级由教师复核。'
 }
 return {prompt,render}
}
