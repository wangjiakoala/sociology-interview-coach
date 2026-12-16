'use client';

import {ClassBoard} from './class-board'
import { useState } from 'react';
import { BookOpenCheck, Check, ClipboardCheck, FileText, History, MessageSquareText, RotateCcw, UsersRound } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/course-ui';
import { TeacherReportPanel } from '@/components/teacher-report-panel';
import { TeacherOverview } from '@/components/teacher-overview';
import { TeacherClassDemo } from '@/components/teacher-class-demo';
import { Field, inputClass, selectClass } from '@/components/form-controls';
import { useCourseStore } from '@/lib/store';
import { formatTime, makeId, type CourseState } from '@/lib/course';
import { buildTeacherInsights } from '@/lib/teacher-insights';

import {rubric,levelGuide} from '@/lib/rubric'
const dimensions = rubric.map(d=>d.name)

export function TeacherWorkspace({projection=false}:{projection?:boolean}={}) {
  const local=useCourseStore()
  if(!local.hydrated)return <main className="p-10">正在读取教学数据…</main>
  return <ClassBoard projection={projection} local={local} Review={ReviewDesk}/>
}

function ReviewDesk({state,update,log,remote=false}:{state:CourseState;update:ReturnType<typeof useCourseStore>['update'];log:(text:string)=>void;remote?:boolean}) {
  const [topicResult, setTopicResult] = useState<'已通过' | '已退回'>('已通过');
  const [topicReason, setTopicReason] = useState('');
  const [topicSuggestion, setTopicSuggestion] = useState('');
  const [outlineResult, setOutlineResult] = useState<'已通过' | '已退回'>('已通过');
  const [outlineSummary, setOutlineSummary] = useState('');
  const [questionComments, setQuestionComments] = useState<Record<number, string>>({});
  const [grade, setGrade] = useState<CourseState['teacherGrade']['grade']>(state.teacherGrade.grade);
  const [comment, setComment] = useState(state.teacherGrade.comment);
  const [scores, setScores] = useState<Record<string, string>>(state.teacherGrade.dimensions);
  const [activeTab, setActiveTab] = useState('overview');
  const [viewMode, setViewMode] = useState<'local' | 'demo'>('local');


  function reviewTopic() {
    if (!topicReason.trim()) return toast.error('请填写审核依据或退回原因。');
    update(previous => ({
      ...previous,
      topicStatus: topicResult,
      topicReviews: [...previous.topicReviews, { id: makeId('review'), result: topicResult, reason: topicReason.trim(), suggestion: topicSuggestion.trim(), createdAt: new Date().toISOString() }],
    }));
    log(`教师${topicResult}选题：${topicReason.trim()}`);
    setTopicReason(''); setTopicSuggestion('');
    toast.success(remote?"已暂存，请发布审核结果":`选题${topicResult}，学生端可查看`);
  }

  function reviewOutline() {
    if (!outlineSummary.trim()) return toast.error('请填写整份提纲的审核意见。');
    const items = Object.entries(questionComments).filter(([, text]) => text.trim()).map(([index, text]) => ({ index: Number(index), text: text.trim(), comment: text.trim() }));
    update(previous => ({
      ...previous,
      outlineStatus: outlineResult,
      outlineReviews: [...previous.outlineReviews, { id: makeId('outline-review'), result: outlineResult, summary: outlineSummary.trim(), items, createdAt: new Date().toISOString() }],
    }));
    log(`教师${outlineResult}访谈提纲`);
    setOutlineSummary(''); setQuestionComments({});
    toast.success(remote?"已暂存，请发布审核结果":`提纲${outlineResult}，学生端可查看`);
  }

  function saveGrade() {
    if (!grade || !comment.trim()) return toast.error('请选择等级并填写评语。');
    update({ teacherGrade: { grade, comment: comment.trim(), dimensions: scores } });
    log(`教师完成报告评价：${grade}`);
    toast.success(remote?'已暂存，请发布审核结果':'报告等级与评语已回传到学生端');
  }

  const insights = buildTeacherInsights(state);
  const pendingCount = insights.pendingCount;
  return (
    <div className="teacher-workspace min-h-screen pb-16">
      <main className="mx-auto max-w-[1600px] px-4 py-7 sm:px-7 lg:px-16">
        {viewMode === 'demo' ? <TeacherClassDemo onExit={() => setViewMode('local')} /> : <>
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-7">
          <div><p className="mb-2 text-xs font-semibold tracking-[0.14em] text-primary">TEACHER REVIEW DESK</p><h1 className="font-serif text-[42px] font-bold leading-tight tracking-wide text-primary">教师工作台</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">{remote ? "请在上方发布暂存的审核、标注与评分。" : "本机作业 · 审核结果自动保存。"}</p></div>
          <div className="flex flex-wrap items-center gap-3">{!remote&&<Button variant="outline" onClick={() => setViewMode('demo')}><UsersRound />20 人班级演示</Button>}<StatusBadge status={pendingCount ? '待审核' : '草稿'} /></div>
        </div>
        <section className="mb-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="教师核心指标">
          <Summary icon={<ClipboardCheck />} label="课程完成度" value={`${insights.progress}%`} detail={`${insights.completedStages} / 6 个流程节点已完成`} />
          <Summary icon={<BookOpenCheck />} label="待教师处理" value={`${pendingCount} 项`} detail={`选题 ${state.topicStatus} · 提纲 ${state.outlineStatus}`} />
          <Summary icon={<MessageSquareText />} label="访谈材料" value={`${state.records.length} 条原话`} detail={`${insights.savedSourceCount} / ${insights.sourceCount} 份表单 · ${insights.respondentCount} 位受访者`} />
          <Summary icon={<FileText />} label="报告小节" value={`${insights.filledReportSections} / ${insights.reportSectionsTotal}`} detail={`${state.photos.length} 张照片 · ${insights.chartCount} 个图表 · ${state.teacherGrade.grade || '未评价'}`} />
        </section>
        {!state.topic ? <div className="rounded-2xl border border-dashed border-primary/30 bg-card p-12 text-center"><BookOpenCheck className="mx-auto mb-4 size-9 text-primary" /><h2 className="font-serif text-2xl font-bold">等待学生开始作业</h2><p className="mt-2 text-sm text-muted-foreground">学生填写选题并同步后，可在这里查看。</p></div> : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-5">
            <TabsList className="scrollbar-none h-auto w-full flex-nowrap justify-start gap-2 overflow-x-auto rounded-2xl border border-border bg-paper-warm p-2"><TabsTrigger value="overview" className="shrink-0 rounded-full px-5 py-3">学情总览</TabsTrigger><TabsTrigger value="topic" className="shrink-0 rounded-full px-5 py-3">选题审核</TabsTrigger><TabsTrigger value="outline" className="shrink-0 rounded-full px-5 py-3">提纲审核</TabsTrigger><TabsTrigger value="report" className="shrink-0 rounded-full px-5 py-3">报告评价</TabsTrigger><TabsTrigger value="logs" className="shrink-0 rounded-full px-5 py-3">使用记录</TabsTrigger></TabsList>
            <TabsContent value="overview"><TeacherOverview state={state} onNavigate={setActiveTab} /></TabsContent>
            <TabsContent value="topic" className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
              <article className="rounded-2xl border border-border bg-card p-6 shadow-xs"><div className="mb-5 flex items-start justify-between gap-3"><div><p className="text-xs text-muted-foreground">学生选题</p><h2 className="mt-2 font-serif text-3xl font-bold">{state.topic}</h2></div><StatusBadge status={state.topicStatus} /></div><dl className="space-y-5 text-sm leading-7"><ReviewRow label="研究问题" value={state.aim} /><ReviewRow label="选题来源" value={state.origin} /><ReviewRow label="对象与场所" value={`${state.audience}\n${state.venue} · ${state.method}`} /><ReviewRow label="进入途径与伦理" value={state.access} /><ReviewRow label="预期材料" value={state.outcome} /></dl></article>
              <article className="rounded-2xl border border-border bg-card p-6 shadow-xs"><h2 className="font-serif text-2xl font-bold">填写审核意见</h2><div className="mt-5 space-y-4"><Field label="审核结论"><select value={topicResult} onChange={event => setTopicResult(event.target.value as '已通过' | '已退回')} className={selectClass}><option>已通过</option><option>已退回</option></select></Field><Field label="审核依据 / 退回原因"><Textarea value={topicReason} onChange={event => setTopicReason(event.target.value)} rows={4} className={inputClass} placeholder="对照六项判准写明依据…" /></Field><Field label="修改建议（可选）"><Textarea value={topicSuggestion} onChange={event => setTopicSuggestion(event.target.value)} rows={3} className={inputClass} /></Field><Button className="w-full" onClick={reviewTopic}><Check />{remote?'暂存审核意见':'确认并回传学生'}</Button></div><ReviewHistory items={state.topicReviews.map(review => ({ id: review.id, status: review.result, text: review.reason, time: review.createdAt }))} /></article>
            </TabsContent>
            <TabsContent value="outline" className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
              <article className="rounded-2xl border border-border bg-card p-6 shadow-xs"><div className="mb-5 flex justify-between"><h2 className="font-serif text-2xl font-bold">访谈提纲 · {state.questions.filter(question => question.trim()).length} 题</h2><StatusBadge status={state.outlineStatus} /></div><div className="space-y-4">{state.questions.filter(question => question.trim()).map((question, index) => <div key={`${index}-${question}`} className="border-b border-border/70 pb-4"><p className="text-sm leading-6"><strong className="mr-2 text-clay">Q{index + 1}</strong>{question}</p><p className="mt-1 text-xs text-muted-foreground">意图：{state.intents[index] || '未填写'}</p><Input aria-label={`第 ${index + 1} 题教师批注`} value={questionComments[index] ?? ''} onChange={event => setQuestionComments(previous => ({ ...previous, [index]: event.target.value }))} placeholder="本题批注（可选）" className={`${inputClass} mt-2`} /></div>)}</div></article>
              <article className="rounded-2xl border border-border bg-card p-6 shadow-xs"><h2 className="font-serif text-2xl font-bold">整份提纲结论</h2><div className="mt-5 space-y-4"><Field label="审核结论"><select value={outlineResult} onChange={event => setOutlineResult(event.target.value as '已通过' | '已退回')} className={selectClass}><option>已通过</option><option>已退回</option></select></Field><Field label="总体意见"><Textarea value={outlineSummary} onChange={event => setOutlineSummary(event.target.value)} rows={6} className={inputClass} placeholder="评价结构、问法与可执行性；退回时写明优先修改项…" /></Field><Button className="w-full" onClick={reviewOutline}><Check />{remote?'暂存审核意见':'确认并回传学生'}</Button></div><ReviewHistory items={state.outlineReviews.map(review => ({ id: review.id, status: review.result, text: review.summary, time: review.createdAt }))} /></article>
            </TabsContent>
            <TabsContent value="report" className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(330px,0.8fr)]">
              <TeacherReportPanel state={state} update={update} log={log} />
              <article className="rounded-2xl border border-border bg-card p-6 shadow-xs"><h2 className="font-serif text-2xl font-bold">六维学习评价</h2>{state.reflection && <p className="mt-3 whitespace-pre-wrap text-sm">学生反思 · {state.reflection}</p>}<details className="mt-3 text-sm"><summary>查看四档判据</summary>{rubric.map((d,i)=><div key={d.key} className="mt-3"><strong>{d.name}</strong><p className="whitespace-pre-line leading-6">{levelGuide(i)}</p></div>)}</details><div className="mt-5 space-y-4"><Field label="综合等级"><select value={grade} onChange={event => setGrade(event.target.value as CourseState['teacherGrade']['grade'])} className={selectClass}><option value="">请选择</option><option>优秀</option><option>良好</option><option>合格</option><option>待改进</option></select></Field>{dimensions.map(dimension => <Field key={dimension} label={dimension}><select value={scores[dimension] ?? ''} onChange={event => setScores(previous => ({ ...previous, [dimension]: event.target.value }))} className={selectClass}><option value="">未评价</option><option>优秀</option><option>良好</option><option>合格</option><option>待改进</option></select></Field>)}<Field label="综合评语"><Textarea value={comment} onChange={event => setComment(event.target.value)} rows={5} className={inputClass} placeholder="指出材料、分析与写作的具体优点和下一步建议…" /></Field><Button className="w-full" onClick={saveGrade}><Check />{remote?'暂存学习评价':'保存评价并回传'}</Button></div></article>
            </TabsContent>
            <TabsContent value="logs"><article className="rounded-2xl border border-border bg-card p-6"><h2 className="flex items-center gap-2 font-serif text-2xl font-bold"><History />学生使用记录</h2><div className="mt-5">{state.logs.length ? state.logs.slice().reverse().map(item => <div key={item.id} className="grid gap-1 border-b border-border/70 py-3 text-sm sm:grid-cols-[10rem_1fr]"><time className="text-xs text-muted-foreground">{formatTime(item.createdAt)}</time><span>{item.text}</span></div>) : <p className="py-8 text-center text-sm text-muted-foreground">暂无记录</p>}</div></article></TabsContent>
          </Tabs>
        )}
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><RotateCcw className="size-3.5" />{remote?'班级审核须在上方发布。':'本机审核只影响当前浏览器的作业。'}</p>
        </>}
      </main>
    </div>
  );
}

function Summary({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-border bg-card p-5 shadow-xs"><div className="mb-4 flex items-center justify-between text-muted-foreground"><span className="text-xs font-semibold">{label}</span><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary [&>svg]:size-5">{icon}</span></div><p className="font-serif text-2xl font-bold text-primary">{value}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p></div>;
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return <div className="grid gap-1 border-b border-border/60 pb-4 sm:grid-cols-[8rem_1fr] sm:gap-4"><dt className="font-bold text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap">{value || '（未填写）'}</dd></div>;
}

function ReviewHistory({ items }: { items: Array<{ id: string; status: '已通过' | '已退回'; text: string; time: string }> }) {
  if (!items.length) return null;
  return <div className="mt-6 border-t border-border pt-5"><h3 className="mb-3 text-sm font-bold">历史审核</h3>{items.slice().reverse().map(item => <div key={item.id} className="mb-3 rounded-md bg-muted/50 p-3 text-xs"><div className="mb-2 flex justify-between"><StatusBadge status={item.status} /><time className="text-muted-foreground">{formatTime(item.time)}</time></div><p className="leading-5">{item.text}</p></div>)}</div>;
}
