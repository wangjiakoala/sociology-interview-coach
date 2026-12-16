'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock3,
  FileCheck2,
  FileText,
  History,
  Images,
  Inbox,
  ListChecks,
  MessageSquareText,
  Quote,
  Sparkles,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { StatusBadge } from '@/components/course-ui';
import { formatTime, type CourseState } from '@/lib/course';
import {
  buildTeacherInsights,
  type TeacherOverviewTarget,
} from '@/lib/teacher-insights';
import { cn } from '@/lib/utils';

const panelClass = 'rounded-[20px] border border-border bg-card shadow-xs';

type ReviewFilter = 'pending' | 'reviewed' | 'all';

export function TeacherOverview({ state, onNavigate }: {
  state: CourseState;
  onNavigate: (target: TeacherOverviewTarget) => void;
}) {
  const insights = useMemo(() => buildTeacherInsights(state), [state]);
  const [filter, setFilter] = useState<ReviewFilter>('pending');
  const filteredTasks = insights.tasks.filter(task => (
    filter === 'all' || (filter === 'pending' ? task.pending : task.reviewed)
  ));
  const identity = [state.cover.major, state.cover.className, state.cover.number].filter(Boolean).join(' · ');

  const materials = [
    {
      icon: <FileCheck2 />,
      label: '访谈表单',
      value: `${insights.savedSourceCount} / ${insights.sourceCount} 份`,
      detail: insights.unconfirmedSourceCount ? `${insights.unconfirmedSourceCount} 份已保存但未确认` : '已保存表单均有确认记录',
    },
    {
      icon: <Quote />,
      label: '已确认原话',
      value: `${state.records.length} 条`,
      detail: `${insights.reportEvidenceCount} 条纳入当前报告选材`,
    },
    {
      icon: <UsersRound />,
      label: '去重受访者',
      value: `${insights.respondentCount} 位`,
      detail: '按受访者代号去重统计',
    },
    {
      icon: <FileText />,
      label: '报告正文',
      value: `${insights.filledReportSections} / ${insights.reportSectionsTotal} 节`,
      detail: `${state.reportCustomSections.length} 个自定义小节 · ${insights.annotationCount} 条教师批注`,
    },
    {
      icon: <Images />,
      label: '照片材料',
      value: `${state.photos.length} 张`,
      detail: `第三章 ${insights.implementationPhotoCount} 张 · 第四章 ${insights.resultPhotoCount} 张`,
    },
    {
      icon: <BarChart3 />,
      label: '数据图表',
      value: `${insights.chartCount} 个`,
      detail: '图表由学生录入数据，导出时统一绘制',
    },
  ];

  return (
    <div className="space-y-5" data-testid="teacher-overview">
      <section className={cn(panelClass, 'overflow-hidden')} aria-label="当前学生档案">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)]">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><UserRound className="size-6" /></span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-2xl font-bold text-primary">{state.cover.name || '未填写姓名'}</h2>
                  <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] text-muted-foreground">学生学习档案</span>
                </div>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{identity || '专业、班级和学号尚未填写'}</p>
              </div>
            </div>
            <p className="mt-5 text-xs font-semibold text-muted-foreground">当前研究选题</p>
            <p className="mt-1.5 font-serif text-xl font-bold leading-8">{state.topic || '尚未填写选题'}</p>
            <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-6 text-muted-foreground">{state.aim || '研究问题尚未填写。'}</p>
          </div>
          <div className="flex flex-col justify-center rounded-2xl bg-primary/[0.055] p-5">
            <div className="flex items-end justify-between gap-3">
              <div><p className="text-xs font-semibold text-muted-foreground">六步课程完成度</p><p className="mt-1 font-serif text-4xl font-bold text-primary">{insights.progress}%</p></div>
              <span className="pb-1 text-xs text-muted-foreground">{insights.completedStages} / 6 个节点</span>
            </div>
            <Progress value={insights.progress} className="mt-4 h-2" aria-label={`课程完成度 ${insights.progress}%`} />
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="size-3.5" />{insights.latestActivityAt ? `最近活动：${formatTime(insights.latestActivityAt)}` : '暂无过程记录'}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(350px,0.75fr)]">
        <Panel title="六步学习进度" description="完成状态与材料数量来自学生当前草稿和提交记录。" icon={<ListChecks />}>
          <ol className="mt-2 divide-y divide-border/70">
            {insights.stages.map(stage => (
              <li key={stage.id} className="grid grid-cols-[36px_minmax(0,1fr)_auto] items-start gap-3 py-4 first:pt-2 last:pb-0">
                <span className={cn(
                  'mt-0.5 grid size-8 place-items-center rounded-full',
                  stage.complete ? 'bg-primary text-primary-foreground' : stage.attention ? 'bg-clay/10 text-clay' : 'bg-muted text-muted-foreground',
                )}>
                  {stage.complete ? <Check className="size-4" /> : <Circle className="size-3" />}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{stage.name}</p>
                  <p className="mt-1 break-words text-xs leading-5 text-muted-foreground">{stage.detail}</p>
                </div>
                <span className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap',
                  stage.complete ? 'bg-primary/10 text-primary' : stage.attention ? 'bg-clay/10 text-clay' : 'bg-muted text-muted-foreground',
                )}>{stage.status}</span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="教师待办" description="只把学生已提交且等待教师处理的事项计入待办。" icon={<Inbox />}>
          <div role="group" aria-label="教师待办筛选" className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1">
            {([
              ['pending', `待处理 (${insights.pendingCount})`],
              ['reviewed', `已处理 (${insights.reviewedCount})`],
              ['all', `全部 (${insights.tasks.length})`],
            ] as Array<[ReviewFilter, string]>).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  'min-h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors',
                  filter === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-paper-warm text-muted-foreground hover:text-primary',
                )}
              >{label}</button>
            ))}
          </div>
          <div className="mt-4 space-y-3" data-testid="teacher-review-tasks">
            {filteredTasks.length ? filteredTasks.map(task => (
              <article key={task.id} className="rounded-2xl border border-border/80 bg-paper-warm/45 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="text-sm font-semibold">{task.title}</p><p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{task.description}</p></div>
                  <StatusBadge status={task.status} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-3">
                  <span className="text-[11px] text-muted-foreground">{task.time ? formatTime(task.time) : task.pending ? '等待教师处理' : '尚未形成提交记录'}</span>
                  <Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={() => onNavigate(task.target)} aria-label={`打开${task.title}`}>查看并处理<ArrowRight /></Button>
                </div>
              </article>
            )) : (
              <div className="rounded-2xl border border-dashed border-border bg-paper-warm/35 px-4 py-8 text-center">
                <CheckCircle2 className="mx-auto size-7 text-primary" />
                <p className="mt-3 text-sm font-semibold">当前筛选下没有任务</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">可切换到“全部”查看选题、提纲和报告状态。</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => setFilter('all')}>查看全部任务</Button>
              </div>
            )}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="材料收集明细" description="区分已保存、已确认和实际纳入报告的材料，避免混算。" icon={<BookOpenCheck />}>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {materials.map(item => <MetricCell key={item.label} {...item} />)}
          </div>
        </Panel>

        <Panel title="AI 辅助与教师反馈痕迹" description="展示过程使用次数和生成状态，不自动换算分数。" icon={<Bot />}>
          <dl className="mt-3 divide-y divide-border/70">
            <InfoRow label="访谈助教对话" value={`${state.chat.length} 条`} detail={`学生 ${insights.userChatCount} 条 · 助教 ${insights.assistantChatCount} 条`} />
            <InfoRow label="逐题 AI 反馈" value={`${insights.feedbackCount} 题`} detail={`${insights.questionRoundCount} 轮问题修改记录`} />
            <InfoRow label="AI 报告草稿" value={insights.hasReportDraft ? '已生成' : '未生成'} detail={insights.hasReportDraft ? '教师仍需核对真实引文与学生后续修改' : '尚无报告生成记录'} />
            <InfoRow label="AI 学习评价" value={insights.hasLearningEvaluation ? state.learningEvaluation.grade || '已生成' : '未生成'} detail={insights.hasLearningEvaluation && state.learningEvaluation.createdAt ? formatTime(state.learningEvaluation.createdAt) : '不与教师正式评价混用'} />
            <InfoRow label="教师报告批注" value={`${insights.annotationCount} 条`} detail={state.teacherGrade.grade ? `正式评价：${state.teacherGrade.grade}` : '尚未形成教师正式评价'} />
          </dl>
          <p className="mt-4 flex gap-2 rounded-xl bg-primary/5 p-3 text-xs leading-5 text-muted-foreground"><Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />AI 仅提供辅助建议；通过、退回、批注和课程等级以教师操作为准。</p>
        </Panel>
      </div>

      <section className={cn(panelClass, 'p-5 sm:p-6')} aria-labelledby="teacher-evidence-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex items-center gap-2 text-primary"><MessageSquareText className="size-5" /><h2 id="teacher-evidence-title" className="font-serif text-xl font-bold">受访者证据概览</h2></div><p className="mt-1.5 text-xs leading-5 text-muted-foreground">按受访者代号汇总已确认原话，便于核对材料来源与知情同意。</p></div>
          <span className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">{insights.respondents.length} 位受访者 · {state.records.length} 条原话</span>
        </div>
        {insights.respondents.length ? (
          <div className="mt-5 overflow-x-auto" data-testid="teacher-evidence-table">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead><tr className="border-y border-border bg-paper-warm/60 text-xs text-muted-foreground"><th className="px-4 py-3 font-semibold">受访者</th><th className="px-4 py-3 font-semibold">身份与年龄</th><th className="px-4 py-3 font-semibold">访谈日期</th><th className="px-4 py-3 font-semibold">地点</th><th className="px-4 py-3 font-semibold">确认原话</th><th className="px-4 py-3 font-semibold">知情同意</th></tr></thead>
              <tbody>{insights.respondents.map(record => (
                <tr key={record.respondent} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3.5 font-serif text-base font-bold text-primary">{record.respondent || '未填写代号'}</td>
                  <td className="px-4 py-3.5 text-xs leading-5">{[record.identity, record.age].filter(Boolean).join(' · ') || '未填写'}</td>
                  <td className="px-4 py-3.5 text-xs">{record.date || '未填写'}</td>
                  <td className="max-w-48 px-4 py-3.5 text-xs leading-5">{record.location || '未填写'}</td>
                  <td className="px-4 py-3.5 font-semibold">{record.quotes} 条</td>
                  <td className="px-4 py-3.5"><span className={cn('inline-flex items-center gap-1.5 text-xs font-medium', record.consent ? 'text-primary' : 'text-clay')}>{record.consent ? <Check className="size-3.5" /> : <AlertCircle className="size-3.5" />}{record.consent ? '已确认' : '需核对'}</span></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <div className="mt-5 rounded-2xl border border-dashed border-border bg-paper-warm/35 py-8 text-center text-sm text-muted-foreground">学生确认访谈原话后，这里会显示真实受访者证据。</div>}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="待补全与人工核对" description="仅列出由当前表单规则检测到的事项，不生成风险评分。" icon={<AlertCircle />}>
          <div className="mt-4" data-testid="teacher-attention-list">
            {insights.attention.length ? <ul className="space-y-2.5">{insights.attention.slice(0, 5).map((item, index) => <li key={`${index}-${item}`} className="flex gap-2.5 rounded-xl bg-clay/[0.065] p-3 text-xs leading-5"><AlertCircle className="mt-0.5 size-4 shrink-0 text-clay" /><span>{item}</span></li>)}</ul> : <div className="flex gap-3 rounded-xl bg-primary/5 p-4 text-sm leading-6"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" /><p>当前没有由规则检测到的待补全项，仍建议教师逐条核对原始材料。</p></div>}
            {insights.attention.length > 5 && <p className="mt-3 text-xs text-muted-foreground">另有 {insights.attention.length - 5} 项，可在对应材料与报告页继续核对。</p>}
          </div>
        </Panel>

        <Panel title="最近过程记录" description="保留学生操作、AI 使用和教师审核的真实时间线。" icon={<History />}>
          <div className="mt-3">
            {insights.recentLogs.length ? <ol className="divide-y divide-border/70">{insights.recentLogs.map(item => <li key={item.id} className="grid gap-1 py-3 first:pt-1 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-3"><time className="text-[11px] leading-5 text-muted-foreground">{formatTime(item.createdAt)}</time><span className="text-xs leading-5">{item.text}</span></li>)}</ol> : <p className="py-8 text-center text-sm text-muted-foreground">暂无过程记录</p>}
            <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => onNavigate('logs')}>查看全部使用记录<ChevronRight /></Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return <section className={cn(panelClass, 'p-5 sm:p-6')}><div className="flex items-center gap-2 text-primary"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 [&>svg]:size-4.5">{icon}</span><h2 className="font-serif text-xl font-bold">{title}</h2></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{description}</p>{children}</section>;
}

function MetricCell({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-2xl bg-paper-warm/55 p-4"><div className="flex items-center justify-between gap-3"><span className="text-xs font-semibold text-muted-foreground">{label}</span><span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary [&>svg]:size-4">{icon}</span></div><p className="mt-1 font-serif text-xl font-bold text-primary">{value}</p><p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{detail}</p></div>;
}

function InfoRow({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-3 first:pt-1"><dt className="text-sm font-medium">{label}</dt><dd className="text-right text-sm font-semibold text-primary">{value}</dd><dd className="col-span-2 text-[11px] leading-5 text-muted-foreground">{detail}</dd></div>;
}
