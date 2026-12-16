'use client';
import {submitWork} from '../class-submission'

import { useState } from 'react';
import { ArrowRight, Download, LoaderCircle, Send, Sparkles, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FieldNote, PageHeading, StatusBadge } from '@/components/course-ui';
import { StepFooter } from '@/components/form-controls';
import { filledQuestions, formatTime, makeId, type CourseState } from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { downloadPost, streamCoach } from '@/lib/stream';

const titles = ['提纲清单', '提纲自查', '审核记录', '访谈表准备'];

export function OutlineStep({ state, update, log, onNext, onAssistant, section }: {
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onAssistant: () => void;
  onNext: () => void;
  section: number;
}) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [controller, setController] = useState<AbortController | null>(null);
  const [exporting, setExporting] = useState(false);

  async function review() {
    const abort = new AbortController();
    setController(abort);
    setBusy(true);
    setFeedback('');
    try {
      const text = await streamCoach({ mode: 'outline', input: {
        topic: state.topic, aim: state.aim, audience: state.audience, method: state.method,
        questions: state.questions.map((question, index) => ({ number: index + 1, question, intent: state.intents[index] })),
      } }, setFeedback, abort.signal);
      setFeedback(text);
      log('完成调查提纲逐题自查与整份总评');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error(error instanceof Error ? error.message : '总评失败');
    } finally {
      setBusy(false);
      setController(null);
    }
  }

  async function submit() {
    if (filledQuestions(state)<10) return toast.error('提纲至少需要 10 道非空问题。');
    if(!await submitWork({...state,outlineStatus:'待审核'}))return
    update({ outlineStatus: '待审核' });
    log('提交访谈提纲，等待教师审核');
    toast.success('提纲已提交审核');
  }

  async function exportRecord() {
    setExporting(true);
    try {
      await downloadPost('/api/export', { kind: 'record', state }, `${state.topic || '访谈'}-访谈记录表.docx`);
      log('导出访谈记录表 Word');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '导出失败');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <PageHeading step={2} title={titles[section] ?? titles[0]} status={state.outlineStatus} action={section === 0 ? <Button className="mobile-coach" variant="secondary" onClick={onAssistant}><Sparkles />问问助教</Button> : section === 1 ? <Button variant="outline" size="sm" onClick={() => void review()} disabled={busy}><Sparkles />逐题自查与总评</Button> : undefined} />

      {section === 0 && <>
        <FieldNote><strong>现场使用：</strong>提纲是追问的地图，不是必须逐字念完的问卷。允许受访者回到对自己重要的经历。</FieldNote>
        <section className="outline-matrix overflow-hidden rounded-2xl border border-border">
          <div className="grid grid-cols-[3rem_minmax(0,1fr)_9rem] gap-3 border-b border-border bg-muted/60 px-4 py-3 text-xs font-semibold text-muted-foreground sm:grid-cols-[3rem_minmax(0,1fr)_13rem]"><span>题号</span><span>问题</span><span>提问意图</span></div>
          {state.questions.map((question, index) => question.trim() && <div key={`${index}-${question}`} className="grid grid-cols-[3rem_minmax(0,1fr)_9rem] gap-3 border-b border-border/60 px-4 py-3 text-sm last:border-0 sm:grid-cols-[3rem_minmax(0,1fr)_13rem]"><span className="font-serif text-base font-bold text-clay">{String(index + 1).padStart(2, '0')}</span><span className="leading-6">{question}</span><span className="text-xs leading-5 text-muted-foreground">{state.intents[index] || '待补充'}</span></div>)}
        </section>
      </>}

      {section === 1 && <>
        {busy && !feedback && <FieldNote tone="ai"><span className="flex items-center gap-2 text-xs"><LoaderCircle className="size-4 animate-spin" />正在按原题号逐题检查并汇总整份提纲…</span></FieldNote>}
        {feedback && <FieldNote tone="ai"><div className="whitespace-pre-wrap">{feedback}</div>{busy && controller && <Button size="sm" variant="ghost" className="mt-3" onClick={() => controller.abort()}><Square />停止</Button>}</FieldNote>}
        {!feedback && !busy && <FieldNote>点击右上角“逐题自查与总评”，系统会按原题号检查所有非空问题，并给出整份提纲总评。</FieldNote>}
      </>}

      {section === 2 && <>
        {state.outlineReviews.length > 0 ? <div className="space-y-3">{state.outlineReviews.map(review => <article key={review.id} className="rounded-2xl border border-clay/25 bg-clay/5 p-4 text-sm"><div className="mb-2 flex items-center justify-between"><StatusBadge status={review.result} /><time className="text-xs text-muted-foreground">{formatTime(review.createdAt)}</time></div><p className="leading-6">{review.summary}</p>{review.items.length > 0 && <ul className="mt-3 space-y-2 border-t border-clay/15 pt-3">{review.items.map((item, itemIndex) => <li key={`${item.index}-${itemIndex}`}><strong>第 {item.index + 1} 题：</strong>{item.comment}<span className="mt-1 block text-muted-foreground">建议：{item.text}</span></li>)}</ul>}</article>)}</div> : <FieldNote>暂无教师审核记录。提交提纲后，教师意见会显示在本页。</FieldNote>}
        <StepFooter note={state.outlineStatus === '已通过' ? '教师已通过提纲，可以进入实地访谈与记录。' : '提交后仍保留 AI 建议与教师意见的区分；教师通过后才进入访谈。'}>
          {state.outlineStatus !== '已通过' && state.outlineStatus !== '待审核' && <Button variant="outline" onClick={submit}><Send />提交教师审核</Button>}
          <Button onClick={onNext} disabled={state.outlineStatus !== '已通过'}>下一步：访谈记录<ArrowRight /></Button>
        </StepFooter>
      </>}

      {section === 3 && <div className="grid gap-4 rounded-2xl border border-border bg-paper-warm/40 p-5 sm:grid-cols-2">
        <div><h3 className="font-sans text-xl font-semibold text-primary">访谈记录表</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">导出包含受访者代号、访谈日期地点、方式、录音授权、三项知情同意、逐题原话和访谈小结的 Word 表格。</p></div>
        <div className="flex items-center sm:justify-end"><Button variant="outline" onClick={() => void exportRecord()} disabled={exporting}><Download />{exporting ? '正在生成…' : '下载空白记录表'}</Button></div>
      </div>}
    </>
  );
}
