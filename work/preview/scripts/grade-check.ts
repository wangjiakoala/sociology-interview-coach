import assert from 'node:assert/strict'
import {createSampleState,restoreState,reportIssues,contextForLearningEvaluation,parseLearningEvaluationGrade} from '../src/lib/course'
import {fillInterviewRecordTemplate} from '../src/lib/interview-template'
import {parseInterviewTemplate} from '../src/lib/interview-import'
import {createDemoClassStudents} from '../src/lib/demo-class'
import {evaluationPlan,checkQuestions} from '../src/lib/feedback-check'
import {INTERVIEW_TEMPLATE_BASE64} from '../src/lib/interview-template-binary'
const state=createSampleState()
state.cover.name='测试姓名甲'
for(const count of [10,11,15,35]){
 state.questions=Array.from({length:count},(_,i)=>i===4&&count>10?'':'问'+(i+1))
 const doc=fillInterviewRecordTemplate(restoreState(state))
 const blank=parseInterviewTemplate(doc)!
 assert.equal(blank.interviewer,'')
 assert.deepEqual(blank.rows.map(x=>x.question),state.questions)
 const source=createDemoClassStudents()[15].state.sources[0]
 Object.assign(source,{interviewer:'S01',consent:true,purposeConsent:true,withdrawConsent:true,anonymousConsent:true,recording:'否',recordingConsent:'否'})
 source.rows=blank.rows.map((row,i)=>({...row,id:String(i),quote:'答'+i,follow:'追问'+i,verified:true}))
 state.sources=[source]
 const filled=parseInterviewTemplate(fillInterviewRecordTemplate(state,source.key))!
 assert.equal(filled.rows.length,count)
 assert.equal(filled.rows[count-1].quote,'答'+(count-1))
 assert.equal(filled.interviewer,'S01')
 assert.equal(filled.consent,true)
 console.log(count,'OK')
}
assert.equal(parseInterviewTemplate(Buffer.from(INTERVIEW_TEMPLATE_BASE64,'base64'))?.consent,false)
const demo=createDemoClassStudents()[15].state
demo.photos=[];demo.charts=[];demo.mode='个人';demo.implementationDuration='40分钟'
demo.report=demo.report.map((_,i)=>i===0?'背景':'')
assert(reportIssues(demo).some(x=>x.includes('调查结果')))
for(const i of [3,6,7,8])demo.report[i]='调查过程与发现'
assert.deepEqual(reportIssues(demo),[])
const plan=evaluationPlan(contextForLearningEvaluation(demo))
assert.equal(parseLearningEvaluationGrade(plan.render('【综合等级】优秀\n选题｜优秀｜1-999')),'')
const question='你是不是因为食堂便宜才去食堂？'
assert.match(checkQuestions('question',{questionNumber:1,question},'可保留'),/建议修改/)
assert.match(checkQuestions('outline',{questions:[{number:1,question}]},'第1题｜可保留'),/建议修改/)
console.log('PASS')
import {getSocialReportTemplate} from '../src/lib/social-report-template'
import PizZip from 'pizzip'
const xml=new PizZip(getSocialReportTemplate()).file('word/document.xml')!.asText()
assert(!xml.includes('至少附三张'))
assert(xml.includes('现场照片选填'))
const result=['【综合等级】良好',...['选题','问题设计','访谈实施','材料整理','调查报告','过程投入'].map((d,i)=>d+'｜良好｜'+(i+1)+'-1')].join('\n')
demo.reflection='我保留了开放的开场问题，便于受访者自然讲述。'
const revised=evaluationPlan(contextForLearningEvaluation(demo))
assert.equal(parseLearningEvaluationGrade(revised.render(result)),'良好')
assert.equal(parseLearningEvaluationGrade(revised.render(result.replace('3-1','3-999'))),'')
demo.reflection='';demo.groupWork='';demo.questionRounds={}
assert.equal(parseLearningEvaluationGrade(evaluationPlan(contextForLearningEvaluation(demo)).render(result)),'')
console.log('rubric PASS')
