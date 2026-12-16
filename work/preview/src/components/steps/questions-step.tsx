'use client';

import { useState } from 'react';
import { ArrowRight, LoaderCircle, Plus, Sparkles, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FieldNote, PageHeading } from '@/components/course-ui';
import { inputClass, StepFooter } from '@/components/form-controls';
import { filledQuestions, formatTime, type CourseState } from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { streamCoach } from '@/lib/stream';

function shiftAfterDelete<T>(items: Record<number, T>, removed: number): Record<number,T> {
  const result: Record<number,T> = {}
  for (const key of Object.keys(items).map(Number)) {
    if (key !== removed) result[key > removed ? key - 1 : key] = items[key]
  }
  return result
}

const titles = ['问题清单', '逐题反馈', '修改记录'];

export function QuestionsStep({ state, update, log, onNext, section }: {
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onNext: () => void;
  section: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const [controllers, setControllers] = useState<Record<number, AbortController>>({});

  function applyRevision(index: number) {
    const revised = state.questionDrafts?.[index]?.trim()
    if (!revised || revised === state.questions[index].trim()) return
    const revisedAt = new Date().toISOString()
    update(previous => {
      const questions = [...previous.questions]
      const text = questions[index].trim()
      const rounds = [...(previous.questionRounds[index] ?? [])]
      const last = rounds.at(-1)
      if (last && last.text === text && !last.revised) {
        rounds[rounds.length - 1] = { ...last, revised, revisedAt }
      } else {
        rounds.push({text, feedback:previous.feedback[index] || '', createdAt:revisedAt, revised, revisedAt})
      }
      questions[index] = revised
      const drafts = {...previous.questionDrafts}
      delete drafts[index]
      return {...previous, questions, questionDrafts:drafts,
        questionRounds:{...previous.questionRounds,[index]:rounds},
        feedback:{...previous.feedback,[index]:''}, outlineStatus:'草稿'}
    })
    log(`根据逐题反馈修改第 ${index+1} 题`)
    toast.success('已更新问题清单和提纲，可重新诊断')
  }

  function setQuestion(index: number, text: string) {
    update(previous => {
      const questions = [...previous.questions];
      questions[index] = text;
      const drafts = {...previous.questionDrafts}; delete drafts[index];
      return { ...previous, questions, questionDrafts:drafts, feedback: {...previous.feedback,[index]:''}, outlineStatus: previous.outlineStatus === '已通过' ? '草稿' : previous.outlineStatus };
    });
  }
  function setIntent(index: number, text: string) {
    update(previous => {
      const intents = [...previous.intents];
      intents[index] = text;
      return { ...previous, intents, outlineStatus: previous.outlineStatus === '已通过' ? '草稿' : previous.outlineStatus };
    });
  }
  function remove(index: number) {
    if (state.questions.length <= 1) return;
    update(previous => ({
      ...previous,
      questions: previous.questions.filter((_, itemIndex) => itemIndex !== index),
      intents: previous.intents.filter((_, itemIndex) => itemIndex !== index),
      questionDrafts: shiftAfterDelete(previous.questionDrafts ?? {}, index),
      feedback: shiftAfterDelete(previous.feedback, index), questionRounds: shiftAfterDelete(previous.questionRounds, index), outlineStatus: previous.outlineStatus === '已通过' ? '草稿' : previous.outlineStatus,
    }));
  }
  async function diagnose(index: number) {
    const text = state.questions[index]?.trim();
    if (!text) return toast.error('请先写下这道访谈问题。');
    const previousController = controllers[index];
    previousController?.abort();
    const controller = new AbortController();
    setControllers(previous => ({ ...previous, [index]: controller }));
    setActive(index);

    try {
      const answer = await streamCoach({
        mode: 'question',
        input: { topic: state.topic, aim: state.aim, questionNumber: index + 1, question: text, intent: state.intents[index], neighbors: [state.questions[index - 1], state.questions[index + 1]].filter(Boolean) },
      }, () => {}, controller.signal);
      update(previous => previous.questions[index]?.trim() !== text ? previous : ({
        ...previous,
        feedback:{...previous.feedback,[index]:answer},
        questionRounds: {
          ...previous.questionRounds,
          [index]: [...(previous.questionRounds[index] ?? []), { text, feedback: answer, createdAt: new Date().toISOString() }].slice(-8),
        },
      }));
      log(`完成第 ${index + 1} 题 AI 诊断`);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error(error instanceof Error ? error.message : '诊断失败');
    } finally {
      setActive(null);
      setControllers(previous => {
        const next = { ...previous };
        delete next[index];
        return next;
      });
    }
  }

  const count = filledQuestions(state);
  return (
    <>
      <PageHeading step={1} title={titles[section] ?? titles[0]} action={<span className="rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">已写 {count} 题 · 至少 10 题</span>} />

      {section === 0 && <>
        <FieldNote><strong>提问顺序：</strong>先建立信任，再问具体经历；从经历进入决策过程与原因，最后开放收口。每道题只问一件事。</FieldNote>
        <div className="space-y-4">
          {state.questions.map((question, index) => (
            <article key={index} className="rounded-2xl border border-border bg-paper-warm/25 p-4 shadow-xs">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="font-serif text-2xl font-bold text-clay">Q{String(index + 1).padStart(2, '0')}</span>
                <div className="flex items-center gap-2">
                  <Button size="icon-sm" variant="ghost" disabled={active !== null} onClick={() => remove(index)} aria-label={`删除第 ${index + 1} 题`}><Trash2 /></Button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
                <Textarea aria-label={`第 ${index + 1} 题`} value={question} onChange={event => setQuestion(index, event.target.value)} rows={2} className={inputClass} placeholder="写一个开放、中立的问题…" maxLength={1000} />
                <Textarea aria-label={`第 ${index + 1} 题提问意图`} value={state.intents[index] ?? ''} onChange={event => setIntent(index, event.target.value)} rows={2} className={inputClass} placeholder="提问意图（如：问具体经历）" maxLength={100} />
              </div>
            </article>
          ))}
        </div>
        <Button variant="outline" className="mt-4 w-full border-dashed" onClick={() => update(previous => ({ ...previous, questions: [...previous.questions, ''], intents: [...previous.intents, ''] }))}><Plus />增加一道问题</Button>
        <StepFooter note={count >= 10 ? '已达到课程最低题量。仍建议用整份提纲总评检查顺序与重复。' : `还需填写 ${Math.max(0, 10 - count)} 道题，才能进入提纲审核。`}>
          <Button onClick={onNext} disabled={count < 10}>下一步：整份提纲<ArrowRight /></Button>
        </StepFooter>
      </>}

      {section === 1 && <div className="space-y-4">
        {!count && <FieldNote>先在“问题清单”填写问题，再到这里逐题诊断。</FieldNote>}
        {state.questions.map((question, index) => question.trim() ? (
          <article key={index} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-semibold text-clay">第 {index + 1} 题</p><h3 className="mt-2 text-sm font-semibold leading-6">{question}</h3><p className="mt-1 text-xs text-muted-foreground">提问意图：{state.intents[index] || '未填写'}</p></div>
              <Button size="sm" variant="outline" onClick={() => active === index ? controllers[index]?.abort() : void diagnose(index)} disabled={active !== null && active !== index}>{active === index ? <><Square />停止诊断</> : <><Sparkles />{state.feedback[index] || state.questionRounds[index]?.length ? '重新诊断' : '开始诊断'}</>}</Button>
            </div>
            {active === index && <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />正在诊断当前问题…</p>}
            {state.feedback[index] ? <>
              <div className="mt-4 rounded-2xl border-l-2 border-primary bg-primary/5 p-4 text-sm leading-7 whitespace-pre-wrap">{state.feedback[index]}</div>
              <label className="mt-4 block text-sm font-semibold text-primary">
                修改后的问题
                <Textarea aria-label={`第 ${index+1} 题修改后的问题`} rows={2} maxLength={1000}
                  value={state.questionDrafts?.[index] ?? ''}
                  placeholder="对照上面的建议，用自己的话重新提问…"
                  className={inputClass+' mt-2 w-full bg-white font-normal'}
                  onChange={e=>{
                    const value=e.target.value
                    update(prev=>({...prev,questionDrafts:{...prev.questionDrafts,[index]:value}}))
                  }} />
              </label>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                {!state.questionDrafts?.[index] ?
                  <Button size="sm" variant="ghost" onClick={()=>update(prev=>({...prev,questionDrafts:{...prev.questionDrafts,[index]:question}}))}>从原题开始修改</Button>
                  : <span className="text-xs text-muted-foreground">草稿尚未替换原题</span>}
                <Button size="sm" disabled={active===index || !state.questionDrafts?.[index]?.trim() || state.questionDrafts[index].trim()===question.trim()} onClick={()=>applyRevision(index)}>保存修改</Button>
              </div>
            </> : active !== index && <p className="mt-3 text-sm text-muted-foreground">{state.questionRounds[index]?.at(-1)?.revised===question ? '已同步到问题清单和提纲，修改前后可在“修改记录”查看。' : '尚未生成本题反馈。'}</p>}
          </article>
        ) : null)}
      </div>}

      {section === 2 && <div className="space-y-4">
        {state.questions.map((_, index) => (state.questionRounds[index]?.length ?? 0) > 0 ? (
          <article key={index} className="rounded-2xl border border-border p-5">
            <h3 className="text-sm font-semibold text-primary">第 {index + 1} 题 · {state.questionRounds[index].length} 次诊断</h3>
            <div className="mt-3 space-y-3">{state.questionRounds[index].map(round => <div key={`${round.createdAt}-${round.text}`} className="rounded-2xl bg-muted/60 p-4 text-sm"><p className="leading-6">原问法：{round.text}</p>{round.revised && <p className="mt-2 leading-6 text-primary">修改后：{round.revised}</p>}{round.feedback && <details className="mt-2"><summary>查看当时的反馈</summary><p className="mt-2 whitespace-pre-wrap leading-6">{round.feedback}</p></details>}<time className="mt-2 block text-xs text-muted-foreground">{formatTime(round.revisedAt ?? round.createdAt)}</time></div>)}</div>
          </article>
        ) : null)}
        {!Object.values(state.questionRounds).some(rounds => rounds.length > 0) && <FieldNote>还没有修改记录。完成一次逐题诊断后，原问法和诊断时间会保存在这里。</FieldNote>}
      </div>}
    </>
  );
}
