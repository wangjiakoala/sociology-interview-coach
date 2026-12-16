'use client';

import {flushForm} from '@/lib/store'
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ClipboardList,
  GraduationCap,
  History,
  Sparkles,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  courseProgress,
  STAGES,
  type CourseState,
  type ReviewStatus,
} from '@/lib/course';
import { cn } from '@/lib/utils';

export function CourseHeader({ state, teacher = false, onRecords, activeStep = 0, onStepChange }: {
  state: CourseState;
  teacher?: boolean;
  onRecords?: () => void;
  activeStep?: number;
  onStepChange?: (step: number) => void;
}) {
  const progress = courseProgress(state);
  const avatar = teacher ? '师' : (state.cover.name.trim().slice(0, 1) || '学');
  return (
    <header className="course-header">
      <div className="course-header-inner">
        <div className="course-brand-group">
          <Link href={teacher ? '/teacher' : '/'} className="course-brand">
            <Image src="/brand-mark.webp" alt="" width={40} height={40} unoptimized priority className="size-10 rounded-xl" />
            <span>社会学访谈智能体</span>
          </Link>
          {teacher && <span className="hidden text-sm text-muted-foreground sm:block">教师工作台</span>}
        </div>
        {!teacher && onStepChange && <div className="course-main-nav-wrap"><StepNavigation active={activeStep} onChange={onStepChange} state={state} inline /></div>}
        <div className="course-header-actions">
          {!teacher && (
            <div className="course-progress">
              <div className="mb-1 flex justify-between text-[11px] text-muted-foreground"><span>作业进度</span><span>{progress}%</span></div>
              <Progress value={progress} className="h-1.5" />
            </div>
          )}
          {!teacher && onRecords && <Button variant="ghost" size="sm" onClick={onRecords} className="course-record-button"><History />过程记录</Button>}
          <Button variant="secondary" size="sm" className="course-teacher-button" onClick={async()=>{
            if(!await flushForm()&&!confirm('表单尚未保存，仍要退出吗？'))return
            const response=await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})})
            if(response.ok)location.replace('/login')
          }}>退出登录</Button>
          {teacher ? <span className="grid size-10 place-items-center rounded-full bg-clay/15 text-sm font-semibold text-clay" aria-label="教师账号">{avatar}</span> : <Image src="/header-avatar-reference.webp" alt="学生账号" width={46} height={46} unoptimized className="course-avatar" />}
        </div>
      </div>
    </header>
  );
}

export function StatusBadge({ status }: { status: ReviewStatus | '草稿' | '已提交' | '已评价' }) {
  const style = status === '已通过' || status === '已提交' || status === '已评价'
    ? 'border-primary/15 bg-primary/10 text-primary'
    : status === '待审核'
      ? 'border-clay/15 bg-clay/10 text-clay'
      : status === '已退回'
        ? 'border-destructive/15 bg-destructive/10 text-destructive'
        : 'border-[#ead7bf] bg-[#f8ecdd] text-[#b46a38]';
  return <Badge variant="outline" className={cn('status-badge', style)}>{status}</Badge>;
}

export function StepNavigation({ active, onChange }: {
  active: number;
  onChange: (step: number) => void;
  state: CourseState;
  inline?: boolean;
}) {
  return (
    <nav aria-label="作业流程" className="course-main-nav scrollbar-none">
      {STAGES.map((stage, index) => (
        <button
          key={stage.name}
          type="button"
          onClick={() => onChange(index)}
          aria-current={active === index ? 'step' : undefined}
          className={cn('course-main-nav-item', active === index && 'is-active')}
        >
          {stage.short}
        </button>
      ))}
    </nav>
  );
}

const sceneNotes = [
  ['调查范围', '菜市场 / 养老院 / 党群服务中心，或你能进入的一处场所'],
  ['作业组织', '个人访谈 2–3 人；小组每人至少 1 人，全组 3–5 人'],
  ['伦理约定', '先知情同意，再开始访谈；录音需另行确认'],
  ['报告证据', '判断要能回到受访者代号、日期与逐字原话'],
];

const directoryTitles = ['申报书目录', '问题设计目录', '提纲与审核', '访谈材料', '报告目录', '学习评价'];
const directories = [
  ['基本信息', '选题与问题', '访谈计划', '六项预检', '审核记录'],
  ['问题清单', '逐题反馈', '修改记录'],
  ['提纲清单', '提纲自查', '审核记录', '访谈表准备'],
  ['访谈清单', '基本信息', '知情同意', '逐题原话', '访谈小结', '材料汇总'],
  ['一　选题背景', '二　调查设计', '三　调查实施', '四　调查结果', '五　结论与讨论', '参考文献', '附录'],
  ['评价概览', '评价依据与建议', '学习反思', '拓展学习'],
];

export function NotebookScene({ step, active, onChange }: { step: number; state: CourseState; active: number; onChange: (section: number) => void }) {
  return (
    <nav aria-label={`${directoryTitles[step]}子页面`} className="course-directory scrollbar-none">
      {directories[step].map((item, index) => (
        <button
          key={item}
          type="button"
          aria-label={item}
          aria-current={active === index ? 'page' : undefined}
          onClick={() => onChange(index)}
          className={cn('course-directory-item', active === index && 'is-active')}
        >
          {step !== 4 && <span className="course-directory-number">{String(index + 1).padStart(2, '0')}</span>}
          <span>{item}</span>
        </button>
      ))}
    </nav>
  );
}

export function Notebook({ children, step, state, section, onSectionChange }: { children: ReactNode; step: number; state: CourseState; section: number; onSectionChange: (section: number) => void }) {
  const referenceHome = step === 0 && section === 0;
  return (
    <div data-stage={step} data-part={section} key={step} className={cn('notebook notebook-enter', referenceHome && 'reference-home')}>
      <aside className="notebook-scene" aria-label={STAGES[step].eyebrow}>
        {step === 0 ? <div className="field-cover">
          <div className="field-heading">
            <span lang="en">—　FIELD NOTES　/　01</span>
            <h2>从<span>身边</span>开始</h2>
            <p>留意日常里，值得多问一句的事。</p>
          </div>
          <div className="field-illustration" role="img" aria-label="两位大学生在校园长椅上访谈" />
        </div> : <><div className="chapter-cover"><small>—　FIELD NOTES　 /　0{step+1}</small><h2>{STAGES[step].eyebrow}</h2><p>{STAGES[step].description}</p></div>
        <Image
          src={step === 1 ? "/campus-fieldwork.webp" : `/scene-${step+1}.webp`}
          alt={["", "食堂里讨论访谈问题", "师生一起审阅提纲", "在茶馆采访店主", "在图书馆整理调查报告", "同学们在银杏树下交流学习心得"][step]}
          width={720}
          height={836}
          unoptimized
          priority={step === 0}
          className="notebook-art"
        /></>}
      </aside>
      <section className="notebook-work" aria-label={`${STAGES[step].name}工作页`}>
        <NotebookScene step={step} state={state} active={section} onChange={onSectionChange} />
        {children}
        {step === 0 && section > 0 && section < 4 && <footer className="leaf-actions">
          <Button variant="ghost" onClick={() => onSectionChange(section-1)}><ArrowLeft />{directories[0][section-1]}</Button>
          <Button onClick={() => onSectionChange(section+1)}>{['','继续填写访谈计划','查看六项预检','前往审核记录'][section]}　→</Button>
        </footer>}
      </section>
    </div>
  );
}

export function PageHeading({ title, status, action }: {
  step: number;
  title: string;
  status?: ReviewStatus | '已提交';
  action?: ReactNode;
}) {
  return (
    <div className="course-page-heading">
      <div className="course-page-heading-main">
        <h2 className="course-page-title">{title}</h2>
        {status && <StatusBadge status={status} />}
      </div>
      {action && <div className="course-page-actions">{action}</div>}
    </div>
  );
}

export function FieldNote({ children, tone = 'default' }: { children: ReactNode; tone?: 'default' | 'warning' | 'ai' }) {
  return (
    <div className={cn(
      'my-5 rounded-2xl border p-4 text-sm leading-7',
      tone === 'warning' && 'border-clay/20 bg-clay/10 text-foreground',
      tone === 'ai' && 'border-primary/15 bg-primary/5 text-foreground',
      tone === 'default' && 'border-border bg-muted/45 text-muted-foreground',
    )}>
      {tone === 'ai' && <span className="mb-2 flex items-center gap-2 text-xs font-semibold text-primary"><Sparkles className="size-4" />AI 研究助理建议</span>}
      {children}
    </div>
  );
}

export function EmptyWorkspace({ onSample }: { onSample: () => void }) {
  return (
    <div className="mb-5 rounded-2xl border border-dashed border-primary/25 bg-primary/5 p-5">
      <span className="mb-3 grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="size-5" /></span>
      <p className="font-semibold text-primary">第一次使用？</p>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">可以从空白申报书开始，也可载入明确标注的教学示范，先熟悉完整流程。</p>
      <Button variant="outline" size="sm" className="mt-4" onClick={onSample}>载入教学示范</Button>
    </div>
  );
}

export function CourseOverview() {
  return (
    <details className="mb-6 rounded-2xl border border-border bg-paper-warm px-5 py-3.5 text-sm text-muted-foreground">
      <summary className="cursor-pointer font-semibold text-primary">作业安排与访谈伦理</summary>
      <dl className="mt-4 grid gap-4 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4">
        {sceneNotes.map(([term, detail]) => (
          <div key={term}><dt className="mb-1 font-semibold text-foreground">{term}</dt><dd className="leading-6">{detail}</dd></div>
        ))}
      </dl>
    </details>
  );
}
