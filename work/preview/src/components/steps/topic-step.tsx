'use client';
import {submitWork} from '../class-submission'

import Image from 'next/image';
import { ArrowRight, Check, CheckCircle2, Cloud, LoaderCircle, Pencil, Send, Sparkles, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldNote, PageHeading, StatusBadge } from '@/components/course-ui';
import { Field, inputClass, selectClass, StepFooter } from '@/components/form-controls';
import {
  formatTime,
  TOPIC_CRITERIA,
  topicIssues,
  type CourseState,
} from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { cn } from '@/lib/utils';

const titles = ['基本信息', '选题与问题', '访谈计划', '六项预检', '审核记录'];
const underlineInputClass = 'topic-underline-input h-[52px] rounded-none border-0 border-b bg-transparent px-0 py-[5px] font-serif text-[30px] font-medium text-primary shadow-none focus-visible:border-primary focus-visible:ring-0 md:text-[30px]';

export function TopicStep({ saving, state, update, log, onNext, section, busy, feedback, controller, onPrecheck, onSample, onAssistant, onContinue }: {
  saving: string; state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onNext: () => void;
  section: number;
  busy: boolean;
  feedback: string;
  controller: AbortController | null;
  onPrecheck: () => void;
  onSample: () => void;
  onAssistant: () => void;
  onContinue: () => void;
}) {
  const patch = (value: Partial<CourseState>) => update(value);

  async function submit() {
    const issues = topicIssues(state);
    if (issues.length) {
      issues.forEach(issue => toast.error(issue));
      return;
    }
    const submittedAt=new Date().toISOString()
    if(!await submitWork({...state,topicStatus:'待审核',localSubmittedAt:submittedAt}))return
    update({ topicStatus: '待审核', localSubmittedAt: submittedAt });
    log('提交选题申报，等待教师审核');
    toast.success('选题已提交审核');
  }

  return (
    <>
      {section === 0 ? (
        <div className="topic-basic-heading">
          <div className="flex items-center gap-4"><h2 className="topic-basic-title">基本信息</h2><StatusBadge status={state.topicStatus} /></div>
          <span className="topic-autosave"><span className="topic-autosave-icon"><Cloud /><Check /></span>{saving}</span>
        </div>
      ) : <PageHeading step={0} title={titles[section] ?? titles[0]} status={state.topicStatus} action={section === 1 || section === 2 ? <Button className="mobile-coach" variant="secondary" onClick={onAssistant}><Sparkles />问问助教</Button> : section === 3 ? <Button variant="outline" size="sm" onClick={onPrecheck} disabled={busy}><Sparkles />AI 六项预检</Button> : undefined} />}

      {section === 0 && <div className="topic-basic">
        <div className="topic-identity-grid">
          <label className="topic-identity-field"><span className="topic-field-label">姓名</span><span className="relative block"><Input aria-label="姓名" placeholder="请输入姓名" value={state.cover.name} onChange={event => update(previous => ({ ...previous, cover: { ...previous.cover, name: event.target.value } }))} className={cn(underlineInputClass, 'pr-8')} /><Pencil className="topic-pencil" /></span></label>
          <label className="topic-identity-field"><span className="topic-field-label">学号</span><Input readOnly aria-label="学号" placeholder="请输入学号" value={state.cover.number} onChange={event => update(previous => ({ ...previous, cover: { ...previous.cover, number: event.target.value } }))} className={underlineInputClass} /></label>
          <label className="topic-identity-field"><span className="topic-field-label">专业</span><Input aria-label="专业" placeholder="请输入专业" value={state.cover.major} onChange={event => update(previous => ({ ...previous, cover: { ...previous.cover, major: event.target.value } }))} className={underlineInputClass} /></label>
          <label className="topic-identity-field"><span className="topic-field-label">班级</span><Input aria-label="班级" placeholder="请输入班级" value={state.cover.className} onChange={event => update(previous => ({ ...previous, cover: { ...previous.cover, className: event.target.value } }))} className={underlineInputClass} /></label>
        </div>

        <fieldset className="topic-mode-fieldset">
          <legend className="topic-mode-legend">这次，你想怎样开展访谈？</legend>
          <div className="topic-mode-grid" role="radiogroup" aria-label="作业组织方式">
            {([
              { value: '个人', title: '个人访谈', detail: '独立访谈 2–3 人', image: '/interview-personal-reference.webp', label: '个人访谈' },
              { value: '小组', title: '小组访谈', detail: '全组访谈 3–5 人，需填写分工', image: '/interview-group-reference.webp', label: '小组访谈' },
            ] as const).map(option => {
              const selected = state.mode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={option.label}
                  onClick={() => patch({ mode: option.value })}
                  className={cn('topic-mode-card', selected && 'is-selected')}
                >
                  <Image src={option.image} alt="" width={145} height={145} unoptimized loading="eager" className="topic-mode-image" />
                  <span className="min-w-0"><span className="topic-mode-title">{option.title}</span><span className="topic-mode-detail">{option.detail}</span></span>
                  <span className={cn('topic-radio-mark', selected && 'is-selected')} aria-hidden="true">{selected && <Check />}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="topic-basic-actions">
          <button type="button" onClick={onAssistant} className="topic-assistant-button" aria-haspopup="dialog" aria-label="访谈助教">
            <Image src="/assistant-reference.webp" alt="" width={105} height={105} unoptimized loading="eager" className="topic-assistant-avatar" />
            <span>问问助教</span>
          </button>
          <div className="topic-basic-buttons">
            <Button variant="outline" size="lg" onClick={onSample} className="topic-sample-button">载入示例</Button>
            <Button size="lg" onClick={onContinue} className="topic-continue-button">继续填写选题<ArrowRight /></Button>
          </div>
        </div>
      </div>}

      {section === 1 && <div className="proposal-matrix"><div className="matrix-heading"><span>项目</span><span>填写内容</span></div>
        <Field label="选题题目" hint="尽量包含研究对象、具体行为或现象，不要只写一个宽泛主题。">
          <Input aria-label="选题题目" value={state.topic} onChange={event => patch({ topic: event.target.value, topicStatus: state.topicStatus === '已通过' ? '草稿' : state.topicStatus })} placeholder="例如：大学生就餐地点选择的影响因素" className={inputClass} maxLength={100} />
        </Field>
        <Field label="选题来源" hint="从一个你亲眼见到、亲身经历或持续好奇的具体现象写起。">
          <Textarea placeholder="写下引起你注意的现象或经历" aria-label="选题来源" value={state.origin} onChange={event => patch({ origin: event.target.value })} rows={4} className={inputClass} maxLength={1600} />
        </Field>
        <Field label="研究问题" hint="优先使用“怎样发生”“如何理解”“为什么在某些情境下不同”。">
          <Textarea placeholder="想通过访谈回答什么问题？" aria-label="研究问题" value={state.aim} onChange={event => patch({ aim: event.target.value })} rows={4} className={inputClass} maxLength={1600} />
        </Field>
      </div>}

      {section === 2 && <div className="space-y-5">
        <Field label="调查场所">
          <select aria-label="调查场所" value={state.venue} onChange={event => patch({ venue: event.target.value })} className={selectClass}><option value="">请选择</option><option>菜市场</option><option>养老院</option><option>党群服务中心</option><option>其他场所</option></select>
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="受访者与人数" hint="个人 2–3 人；小组全组 3–5 人。"><Textarea aria-label="受访者与人数" placeholder="例如：3 位在校大学生" value={state.audience} onChange={event => patch({ audience: event.target.value })} rows={3} className={inputClass} maxLength={1000} /></Field>
          <Field label="联系与进入途径" hint="写清你现实中怎样接触到他们，以及如何处理匿名。"><Textarea aria-label="联系与进入途径" placeholder="如何联系受访者并征得同意？" value={state.access} onChange={event => patch({ access: event.target.value })} rows={3} className={inputClass} maxLength={1000} /></Field>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="访谈方式"><select aria-label="访谈方式" value={state.method} onChange={event => patch({ method: event.target.value })} className={selectClass}><option>半结构访谈</option><option>深度访谈</option><option>焦点小组</option></select></Field>
          <Field label="预期材料"><Textarea aria-label="预期材料" rows={2} value={state.outcome} onChange={event => patch({ outcome: event.target.value })} placeholder="访谈记录、原话索引与调查报告" className={inputClass} maxLength={500} /></Field>
        </div>
      </div>}

      {section === 3 && <>
        <details open className="rounded-xl border border-border p-5">
          <summary className="cursor-pointer text-sm font-semibold text-primary">AI 预检与教师审核的六项判准</summary>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">六项依次审核，任一项不满足或缺少判断所需的关键信息，AI 预检即为“退回”，并给出具体理由和修改建议。</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{TOPIC_CRITERIA.map(([title, detail], index) => <div key={title} className="flex gap-3 rounded-xl bg-paper-warm/60 p-4 text-sm"><span className="font-sans text-lg font-semibold text-clay">0{index + 1}</span><p><strong>{title}</strong><span className="mt-1 block text-xs leading-5 text-muted-foreground">{detail}</span></p></div>)}</div>
        </details>
        {busy && <FieldNote tone="ai"><span className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />正在逐项检查选题…</span></FieldNote>}
        {feedback && <FieldNote tone="ai"><div className="whitespace-pre-wrap">{feedback}</div>{busy && controller && <Button variant="ghost" size="sm" className="mt-3" onClick={() => controller.abort()}><Square />停止</Button>}</FieldNote>}
        {!feedback && !busy && <FieldNote>填写完整基本信息、选题与访谈计划后，点击上方“AI 六项预检”开始预检。</FieldNote>}
      </>}

      {section === 4 && <>
        {state.topicReviews.length > 0 ? (
          <div className="space-y-3">{state.topicReviews.map(review => <article key={review.id} className="rounded-xl border border-clay/25 bg-clay/5 p-4 text-sm"><div className="mb-2 flex items-center justify-between"><StatusBadge status={review.result} /><time className="text-xs text-muted-foreground">{formatTime(review.createdAt)}</time></div><p className="leading-6">{review.reason}</p>{review.suggestion && <p className="mt-2 border-t border-clay/15 pt-2 text-muted-foreground">修改建议：{review.suggestion}</p>}</article>)}</div>
        ) : <FieldNote>暂无教师审核记录。填写完整申报书后，可在本页提交教师审核。</FieldNote>}
        <StepFooter note={state.topicStatus === '已通过' ? '教师已通过选题，可以进入问题设计；修改题目会重新转为草稿。' : 'AI 预检不等于教师审核。通过课堂链接提交后，教师可查看作业与过程记录。'}>
          {state.topicStatus !== '待审核' && state.topicStatus !== '已通过' && <Button variant="outline" onClick={submit}><Send />提交教师审核</Button>}
          <Button onClick={onNext} disabled={state.topicStatus !== '已通过'}>下一步：设计问题<ArrowRight /></Button>
        </StepFooter>
        {state.topicStatus === '已通过' && <p className="mt-3 flex items-center gap-2 text-xs text-primary"><CheckCircle2 className="size-4" />选题审核已通过</p>}
      </>}
    </>
  );
}
