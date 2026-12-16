'use client';

import { useState } from 'react';
import { FileText, History, ListChecks, MessageSquareText } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/course-ui';
import { TeacherOverview } from '@/components/teacher-overview';
import { DEMO_CLASS_NOTICE, type DemoStudent } from '@/lib/demo-class';
import { formatTime, getReportDisplaySections, type CourseState } from '@/lib/course';
import type { TeacherOverviewTarget } from '@/lib/teacher-insights';

type DetailTab = 'overview' | TeacherOverviewTarget;

export function DemoStudentDetail({ student, initialTab, onClose }: {
  student: DemoStudent | null;
  initialTab: DetailTab;
  onClose: () => void;
}) {
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);

  return (
    <Dialog open={Boolean(student)} onOpenChange={open => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[92vh] w-[calc(100vw-24px)] overflow-y-auto p-4 sm:max-w-[1180px] sm:p-6" data-testid="demo-student-detail">
        {student && <>
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl text-primary">{student.state.cover.name} · 只读学情详情</DialogTitle>
            <DialogDescription>{student.state.cover.className} · {student.state.cover.number} · {student.state.topic}</DialogDescription>
          </DialogHeader>
          <p className="rounded-xl border border-clay/20 bg-clay/[0.065] px-4 py-3 text-xs leading-5 text-clay">{DEMO_CLASS_NOTICE} 当前详情不提供审核提交操作。</p>
          <Tabs value={activeTab} onValueChange={value => setActiveTab(value as DetailTab)} className="gap-5">
            <TabsList className="scrollbar-none h-auto w-full flex-nowrap justify-start gap-2 overflow-x-auto rounded-2xl border border-border bg-paper-warm p-2">
              <TabsTrigger value="overview" className="shrink-0 rounded-full px-4 py-2.5">学情总览</TabsTrigger>
              <TabsTrigger value="topic" className="shrink-0 rounded-full px-4 py-2.5">选题内容</TabsTrigger>
              <TabsTrigger value="outline" className="shrink-0 rounded-full px-4 py-2.5">访谈提纲</TabsTrigger>
              <TabsTrigger value="report" className="shrink-0 rounded-full px-4 py-2.5">调查报告</TabsTrigger>
              <TabsTrigger value="logs" className="shrink-0 rounded-full px-4 py-2.5">使用记录</TabsTrigger>
            </TabsList>
            <TabsContent value="overview"><TeacherOverview state={student.state} onNavigate={setActiveTab} /></TabsContent>
            <TabsContent value="topic"><DemoTopic state={student.state} /></TabsContent>
            <TabsContent value="outline"><DemoOutline state={student.state} /></TabsContent>
            <TabsContent value="report"><DemoReport state={student.state} /></TabsContent>
            <TabsContent value="logs"><DemoLogs state={student.state} /></TabsContent>
          </Tabs>
        </>}
      </DialogContent>
    </Dialog>
  );
}

function DemoTopic({ state }: { state: CourseState }) {
  return <DetailPanel icon={<FileText />} title="选题申报内容" status={<StatusBadge status={state.topicStatus} />}>
    <h3 className="font-serif text-2xl font-bold text-primary">{state.topic}</h3>
    <dl className="mt-5 space-y-4">
      <DetailRow label="研究问题" value={state.aim} />
      <DetailRow label="选题来源" value={state.origin} />
      <DetailRow label="调查对象" value={state.audience} />
      <DetailRow label="场所与方式" value={`${state.venue} · ${state.method}`} />
      <DetailRow label="进入途径与伦理" value={state.access} />
      <DetailRow label="预期材料" value={state.outcome} />
    </dl>
    <ReadOnlyHistory items={state.topicReviews.map(review => ({ id: review.id, text: `${review.result}：${review.reason}`, time: review.createdAt }))} />
  </DetailPanel>;
}

function DemoOutline({ state }: { state: CourseState }) {
  const questions = state.questions.map((question, index) => ({ question, index })).filter(item => item.question.trim());
  return <DetailPanel icon={<ListChecks />} title={`访谈提纲 · ${questions.length} 题`} status={<StatusBadge status={state.outlineStatus} />}>
    <div className="mt-5 space-y-3">{questions.map(({ question, index }) => <article key={`${index}-${question}`} className="rounded-xl border border-border/70 bg-paper-warm/35 p-4"><p className="text-sm leading-6"><strong className="mr-2 text-clay">Q{index + 1}</strong>{question}</p><p className="mt-1.5 text-xs leading-5 text-muted-foreground">调查意图：{state.intents[index] || '未填写'}</p>{state.feedback[String(index)] && <p className="mt-2 rounded-lg bg-primary/5 p-2.5 text-xs leading-5 text-primary">AI 反馈：{state.feedback[String(index)]}</p>}</article>)}</div>
    <ReadOnlyHistory items={state.outlineReviews.map(review => ({ id: review.id, text: `${review.result}：${review.summary}`, time: review.createdAt }))} />
  </DetailPanel>;
}

function DemoReport({ state }: { state: CourseState }) {
  const sections = getReportDisplaySections(state);
  return <DetailPanel icon={<MessageSquareText />} title="调查报告与评价" status={<StatusBadge status={state.teacherGrade.grade ? '已评价' : state.reportStatus} />}>
    <div className="mt-4 grid gap-3 sm:grid-cols-3"><SummaryCell label="报告小节" value={`${sections.filter(section => section.text.trim()).length} / ${sections.length}`} /><SummaryCell label="照片与图表" value={`${state.photos.length} 张 · ${state.charts.length} 个`} /><SummaryCell label="教师正式评价" value={state.teacherGrade.grade || '未评价'} /></div>
    {state.teacherGrade.comment && <p className="mt-4 rounded-xl bg-primary/5 p-4 text-sm leading-6"><strong>教师评语：</strong>{state.teacherGrade.comment}</p>}
    <div className="mt-5 space-y-4">{sections.map(section => <article key={section.id} className="border-b border-border/70 pb-4 last:border-0"><p className="text-xs text-muted-foreground">{section.chapter}</p><h3 className="mt-1 font-serif text-lg font-bold">{section.title}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6">{section.text || '（本小节尚未填写）'}</p></article>)}</div>
  </DetailPanel>;
}

function DemoLogs({ state }: { state: CourseState }) {
  return <DetailPanel icon={<History />} title="使用记录"><div className="mt-4">{state.logs.length ? state.logs.slice().reverse().map(item => <div key={item.id} className="grid gap-1 border-b border-border/70 py-3 text-sm last:border-0 sm:grid-cols-[10rem_1fr]"><time className="text-xs leading-5 text-muted-foreground">{formatTime(item.createdAt)}</time><span>{item.text}</span></div>) : <p className="py-8 text-center text-sm text-muted-foreground">暂无演示记录</p>}</div></DetailPanel>;
}

function DetailPanel({ icon, title, status, children }: { icon: React.ReactNode; title: string; status?: React.ReactNode; children: React.ReactNode }) {
  return <section className="rounded-[20px] border border-border bg-card p-5 shadow-xs sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2 text-primary"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 [&>svg]:size-4">{icon}</span><h2 className="font-serif text-xl font-bold">{title}</h2></div>{status}</div>{children}</section>;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return <div className="grid gap-1 border-b border-border/60 pb-4 text-sm leading-6 sm:grid-cols-[9rem_1fr] sm:gap-4"><dt className="font-semibold text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap">{value || '（未填写）'}</dd></div>;
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-paper-warm/60 p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-serif text-lg font-bold text-primary">{value}</p></div>;
}

function ReadOnlyHistory({ items }: { items: Array<{ id: string; text: string; time: string }> }) {
  if (!items.length) return null;
  return <div className="mt-5 border-t border-border pt-4"><h3 className="text-sm font-semibold">历史审核</h3>{items.map(item => <p key={item.id} className="mt-2 rounded-lg bg-muted/50 p-3 text-xs leading-5">{item.text}<span className="mt-1 block text-muted-foreground">{formatTime(item.time)}</span></p>)}</div>;
}
