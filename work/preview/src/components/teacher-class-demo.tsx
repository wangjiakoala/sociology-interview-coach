'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileText,
  Inbox,
  ListChecks,
  MessageSquareText,
  Search,
  UsersRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { selectClass } from '@/components/form-controls';
import { StatusBadge } from '@/components/course-ui';
import { DemoStudentDetail } from '@/components/demo-student-detail';
import {
  createDemoClassStudents,
  DEMO_CLASS_NOTICE,
  type DemoStudent,
} from '@/lib/demo-class';
import {
  buildTeacherInsights,
  type TeacherInsights,
  type TeacherOverviewTarget,
  type TeacherReviewTarget,
  type TeacherReviewTask,
} from '@/lib/teacher-insights';
import { formatTime } from '@/lib/course';
import { cn } from '@/lib/utils';

type StudentFilter = 'all' | 'pending' | 'attention' | 'completed';
type QueueFilter = 'pending' | 'reviewed' | 'all';
type QueueStage = 'all' | TeacherReviewTarget;
type DemoRow = DemoStudent & { insights: TeacherInsights };
type DetailTab = 'overview' | TeacherOverviewTarget;

const panelClass = 'rounded-[20px] border border-border bg-card shadow-xs';

export function TeacherClassDemo({ onExit }: { onExit: () => void }) {
  const students = useMemo(() => createDemoClassStudents(), []);
  const rows = useMemo<DemoRow[]>(() => students.map(student => ({ ...student, insights: buildTeacherInsights(student.state) })), [students]);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [studentFilter, setStudentFilter] = useState<StudentFilter>('all');
  const [queueFilter, setQueueFilter] = useState<QueueFilter>('pending');
  const [queueStage, setQueueStage] = useState<QueueStage>('all');
  const [showAllQueue, setShowAllQueue] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [initialDetailTab, setInitialDetailTab] = useState<DetailTab>('overview');

  const averageProgress = Math.round(rows.reduce((total, row) => total + row.insights.progress, 0) / rows.length);
  const pendingTotal = rows.reduce((total, row) => total + row.insights.pendingCount, 0);
  const reportSubmitted = rows.filter(row => row.state.reportStatus === '已提交').length;
  const gradedCount = rows.filter(row => Boolean(row.state.teacherGrade.grade)).length;
  const followUpCount = rows.filter(row => row.insights.attention.length > 0).length;
  const pendingByStage = {
    topic: rows.reduce((total, row) => total + Number(row.insights.tasks[0].pending), 0),
    outline: rows.reduce((total, row) => total + Number(row.insights.tasks[1].pending), 0),
    report: rows.reduce((total, row) => total + Number(row.insights.tasks[2].pending), 0),
  };
  const stageDistribution = rows[0].insights.stages.map((stage, stageIndex) => {
    const completed = rows.filter(row => row.insights.stages[stageIndex].complete).length;
    return { name: stage.name, completed, percentage: Math.round((completed / rows.length) * 100) };
  });

  const normalizedSearch = search.trim().toLowerCase();
  const filteredStudents = rows.filter(row => {
    const matchesSearch = !normalizedSearch || [row.state.cover.name, row.state.cover.number, row.state.topic].some(value => value.toLowerCase().includes(normalizedSearch));
    const matchesClass = classFilter === 'all' || row.state.cover.className === classFilter;
    const matchesStatus = studentFilter === 'all'
      || (studentFilter === 'pending' && row.insights.pendingCount > 0)
      || (studentFilter === 'attention' && row.insights.attention.length > 0)
      || (studentFilter === 'completed' && row.insights.progress === 100 && Boolean(row.state.teacherGrade.grade));
    return matchesSearch && matchesClass && matchesStatus;
  });

  const allQueueItems = rows.flatMap(row => row.insights.tasks.map(task => ({ student: row, task })));
  const queueItems = allQueueItems
    .filter(item => queueStage === 'all' || item.task.target === queueStage)
    .filter(item => queueFilter === 'all' || (queueFilter === 'pending' ? item.task.pending : item.task.reviewed))
    .sort((a, b) => Number(b.task.pending) - Number(a.task.pending) || lastActiveAt(b.student).localeCompare(lastActiveAt(a.student)));
  const visibleQueueItems = showAllQueue ? queueItems : queueItems.slice(0, 8);
  const selectedStudent = rows.find(row => row.id === selectedId) ?? null;

  function openStudent(student: DemoStudent, tab: DetailTab = 'overview') {
    setSelectedId(student.id);
    setInitialDetailTab(tab);
  }

  function resetStudentFilters() {
    setSearch('');
    setClassFilter('all');
    setStudentFilter('all');
  }

  return (
    <div data-testid="teacher-class-demo">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div><p className="mb-2 text-xs font-semibold tracking-[0.14em] text-primary">CLASS LEARNING OVERVIEW · DEMO</p><h1 className="font-serif text-[42px] font-bold leading-tight tracking-wide text-primary">班级教学工作台</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">20 名学生、2 个班级的界面演示。查看六步进度、材料收集和审核队列，再进入单个学生的只读档案。</p></div>
        <Button variant="outline" onClick={onExit}><ArrowLeft />返回本机学生</Button>
      </div>
      <p className="mb-5 flex gap-2.5 rounded-2xl border border-clay/20 bg-clay/[0.065] px-4 py-3 text-xs leading-5 text-clay" role="note"><AlertCircle className="mt-0.5 size-4 shrink-0" />{DEMO_CLASS_NOTICE}</p>

      <section className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="班级核心指标">
        <ClassMetric icon={<UsersRound />} label="学生总数" value={`${rows.length} 人`} detail="社会学 1 班 10 人 · 社会学 2 班 10 人" />
        <ClassMetric icon={<ClipboardCheck />} label="平均完成度" value={`${averageProgress}%`} detail={`${followUpCount} 人存在待跟进或待补全事项`} />
        <ClassMetric icon={<Inbox />} label="待审核任务" value={`${pendingTotal} 项`} detail={`选题 ${pendingByStage.topic} · 提纲 ${pendingByStage.outline} · 报告 ${pendingByStage.report}`} />
        <ClassMetric icon={<FileText />} label="报告提交" value={`${reportSubmitted} / ${rows.length}`} detail={`${gradedCount} 人已有教师正式评价`} />
      </section>

      <div className="mb-5 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <Panel icon={<ListChecks />} title="六步完成情况" description="每项显示达到该步骤完成条件的真实演示人数。">
          <div className="mt-5 space-y-4">{stageDistribution.map(stage => <div key={stage.name}><div className="mb-2 flex items-center justify-between gap-3 text-xs"><span className="font-medium">{stage.name}</span><span className="text-muted-foreground">{stage.completed} / {rows.length} 人 · {stage.percentage}%</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, stage.percentage))}%` }} /></div></div>)}</div>
        </Panel>
        <Panel icon={<BookOpenCheck />} title="班级材料汇总" description="把 20 份演示作业的同名指标相加，不生成虚构成绩。">
          <div className="mt-4 grid grid-cols-2 gap-3">
            <MiniMetric label="已确认原话" value={`${rows.reduce((total, row) => total + row.state.records.length, 0)} 条`} />
            <MiniMetric label="已保存表单" value={`${rows.reduce((total, row) => total + row.insights.savedSourceCount, 0)} 份`} />
            <MiniMetric label="照片材料" value={`${rows.reduce((total, row) => total + row.state.photos.length, 0)} 张`} />
            <MiniMetric label="数据图表" value={`${rows.reduce((total, row) => total + row.state.charts.length, 0)} 个`} />
            <MiniMetric label="助教对话" value={`${rows.reduce((total, row) => total + row.state.chat.length, 0)} 条`} />
            <MiniMetric label="逐题 AI 反馈" value={`${rows.reduce((total, row) => total + row.insights.feedbackCount, 0)} 题`} />
          </div>
        </Panel>
      </div>

      <section className={cn(panelClass, 'mb-5 p-5 sm:p-6')} aria-labelledby="demo-review-title">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><div className="flex items-center gap-2 text-primary"><Inbox className="size-5" /><h2 id="demo-review-title" className="font-serif text-xl font-bold">任务批阅队列</h2></div><p className="mt-1.5 text-xs text-muted-foreground">跨学生汇总选题、提纲和报告任务，点击后进入对应学生的只读内容。</p></div>
          <span className="rounded-full bg-clay/10 px-3 py-1.5 text-xs font-semibold text-clay">{pendingTotal} 项待处理</span>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="班级审核状态筛选" className="scrollbar-none flex gap-2 overflow-x-auto">
            {([
              ['pending', `待处理 (${allQueueItems.filter(item => item.task.pending).length})`],
              ['reviewed', `已处理 (${allQueueItems.filter(item => item.task.reviewed).length})`],
              ['all', `全部 (${allQueueItems.length})`],
            ] as Array<[QueueFilter, string]>).map(([value, label]) => <button key={value} type="button" aria-pressed={queueFilter === value} onClick={() => { setQueueFilter(value); setShowAllQueue(false); }} className={cn('min-h-9 shrink-0 rounded-full border px-3.5 text-xs font-medium', queueFilter === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-paper-warm text-muted-foreground')}>{label}</button>)}
          </div>
          <select aria-label="审核阶段筛选" value={queueStage} onChange={event => { setQueueStage(event.target.value as QueueStage); setShowAllQueue(false); }} className={cn(selectClass, 'h-10 w-auto min-w-36 rounded-xl px-3 text-xs')}><option value="all">全部审核阶段</option><option value="topic">选题申报审核</option><option value="outline">访谈提纲审核</option><option value="report">调查报告评价</option></select>
        </div>
        <div className="mt-4 space-y-3" data-testid="demo-review-queue">
          {visibleQueueItems.length ? visibleQueueItems.map(({ student, task }) => <QueueCard key={`${student.id}-${task.id}`} student={student} task={task} onOpen={() => openStudent(student, task.target)} />) : <div className="rounded-2xl border border-dashed border-border py-8 text-center text-sm text-muted-foreground">当前筛选下没有审核任务</div>}
        </div>
        {queueItems.length > 8 && <Button variant="outline" size="sm" className="mt-4 w-full" onClick={() => setShowAllQueue(value => !value)}>{showAllQueue ? '收起任务列表' : `展开全部 ${queueItems.length} 条任务`}<ArrowRight /></Button>}
      </section>

      <section className={cn(panelClass, 'p-5 sm:p-6')} aria-labelledby="demo-student-list-title">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex items-center gap-2 text-primary"><UsersRound className="size-5" /><h2 id="demo-student-list-title" className="font-serif text-xl font-bold">学生列表</h2></div><p className="mt-1.5 text-xs text-muted-foreground">当前显示 {filteredStudents.length} / {rows.length} 人，卡片数字与个人详情使用同一数据源。</p></div><span className="text-xs text-muted-foreground">20 人演示档案</span></div>
        <div className="mt-5 grid gap-3 lg:grid-cols-[minmax(240px,1fr)_190px_190px]">
          <div className="relative"><Search className="pointer-events-none absolute left-3.5 top-3 size-4 text-muted-foreground" /><Input aria-label="搜索演示学生" value={search} onChange={event => setSearch(event.target.value)} placeholder="搜索姓名、学号或选题…" className="h-11 rounded-xl border-border bg-paper-warm/45 pl-10 shadow-none" /></div>
          <select aria-label="学生班级筛选" value={classFilter} onChange={event => setClassFilter(event.target.value)} className={cn(selectClass, 'h-11 rounded-xl px-3 text-sm')}><option value="all">全部班级</option><option>社会学 1 班</option><option>社会学 2 班</option></select>
          <select aria-label="学生状态筛选" value={studentFilter} onChange={event => setStudentFilter(event.target.value as StudentFilter)} className={cn(selectClass, 'h-11 rounded-xl px-3 text-sm')}><option value="all">全部状态</option><option value="pending">有待审核任务</option><option value="attention">有待跟进事项</option><option value="completed">已完成并评价</option></select>
        </div>
        {filteredStudents.length ? <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="demo-student-grid">{filteredStudents.map(student => <StudentCard key={student.id} student={student} onOpen={() => openStudent(student)} />)}</div> : <div className="mt-5 rounded-2xl border border-dashed border-border py-12 text-center"><p className="text-sm font-semibold">没有符合条件的学生</p><Button variant="outline" size="sm" className="mt-4" onClick={resetStudentFilters}>清除筛选</Button></div>}
      </section>

      <DemoStudentDetail key={`${selectedId ?? 'closed'}-${initialDetailTab}`} student={selectedStudent} initialTab={initialDetailTab} onClose={() => setSelectedId(null)} />
    </div>
  );
}

function QueueCard({ student, task, onOpen }: { student: DemoRow; task: TeacherReviewTask; onOpen: () => void }) {
  return <article className="rounded-2xl border border-border/80 bg-paper-warm/35 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="rounded-lg bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">{task.title}</span><span className="text-xs text-muted-foreground">完成度 {student.insights.progress}%</span></div><p className="mt-2 text-sm font-semibold">{student.state.cover.name}<span className="ml-2 font-normal text-muted-foreground">{student.state.cover.number} · {student.state.cover.className}</span></p><p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted-foreground">{task.description}</p></div><StatusBadge status={task.status} /></div><div className="mt-3 flex items-center justify-between gap-3 border-t border-border/60 pt-3"><span className="text-[11px] text-muted-foreground">{task.time ? formatTime(task.time) : task.pending ? '学生已提交，等待教师处理' : '暂无提交时间'}</span><Button variant="ghost" size="sm" className="h-8 px-2.5 text-xs" onClick={onOpen} aria-label={`查看${student.state.cover.name}的${task.title}`}>查看学生内容<ArrowRight /></Button></div></article>;
}

function StudentCard({ student, onOpen }: { student: DemoRow; onOpen: () => void }) {
  const { state, insights } = student;
  return <article className="flex min-w-0 flex-col rounded-2xl border border-border/80 bg-paper-warm/25 p-4" data-testid="demo-student-card" data-student-name={state.cover.name}><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 font-serif text-lg font-bold text-primary">{state.cover.name.slice(0, 1)}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-serif text-lg font-bold">{state.cover.name}</h3><StudentStatus student={student} /></div><p className="mt-1 text-[11px] text-muted-foreground">{state.cover.number} · {state.cover.className}</p></div></div><p className="mt-4 line-clamp-2 min-h-10 text-sm font-medium leading-5">{state.topic}</p><div className="mt-4"><div className="mb-2 flex items-center justify-between text-xs"><span className="text-muted-foreground">课程完成度</span><span className="font-semibold text-primary">{insights.progress}%</span></div><Progress value={insights.progress} className="h-1.5" /></div><dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-muted/45 p-3 text-center"><div><dt className="text-[10px] text-muted-foreground">问题</dt><dd className="mt-1 text-xs font-semibold">{insights.filledQuestionCount} 题</dd></div><div><dt className="text-[10px] text-muted-foreground">原话</dt><dd className="mt-1 text-xs font-semibold">{state.records.length} 条</dd></div><div><dt className="text-[10px] text-muted-foreground">报告</dt><dd className="mt-1 text-xs font-semibold">{insights.filledReportSections} 节</dd></div></dl><div className="mt-auto pt-4"><p className="mb-3 text-[11px] text-muted-foreground">最近活动：{lastActiveAt(student) ? formatTime(lastActiveAt(student)) : '暂无记录'}</p><Button variant="outline" size="sm" className="w-full" onClick={onOpen} aria-label={`查看${state.cover.name}的学情`}>查看学情<ArrowRight /></Button></div></article>;
}

function StudentStatus({ student }: { student: DemoRow }) {
  if (student.insights.pendingCount) return <StatusBadge status="待审核" />;
  if (student.state.teacherGrade.grade) return <StatusBadge status="已评价" />;
  if (student.insights.attention.length) return <span className="rounded-full bg-clay/10 px-2.5 py-1 text-[11px] font-medium text-clay">待跟进</span>;
  return <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary"><CheckCircle2 className="size-3" />进行中</span>;
}

function ClassMetric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-[20px] border border-border bg-card p-5 shadow-xs"><div className="mb-4 flex items-center justify-between text-muted-foreground"><span className="text-xs font-semibold">{label}</span><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary [&>svg]:size-5">{icon}</span></div><p className="font-serif text-3xl font-bold text-primary">{value}</p><p className="mt-2 text-xs leading-5 text-muted-foreground">{detail}</p></div>;
}

function Panel({ icon, title, description, children }: { icon: ReactNode; title: string; description: string; children: ReactNode }) {
  return <section className={cn(panelClass, 'p-5 sm:p-6')}><div className="flex items-center gap-2 text-primary"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 [&>svg]:size-4">{icon}</span><h2 className="font-serif text-xl font-bold">{title}</h2></div><p className="mt-2 text-xs leading-5 text-muted-foreground">{description}</p>{children}</section>;
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-paper-warm/60 p-3.5"><p className="text-[11px] text-muted-foreground">{label}</p><p className="mt-1 font-serif text-lg font-bold text-primary">{value}</p></div>;
}

function lastActiveAt(student: DemoStudent): string {
  return student.state.logs[student.state.logs.length - 1]?.createdAt ?? '';
}
