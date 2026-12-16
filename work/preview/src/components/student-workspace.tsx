'use client';

import {useTeacherFeedback} from './class-submission'
import { useState } from 'react';
import { Download, RotateCcw, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Toaster } from '@/components/ui/sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Assistant } from '@/components/assistant';
import { CourseHeader, Notebook } from '@/components/course-ui';
import { TopicStep } from '@/components/steps/topic-step';
import { QuestionsStep } from '@/components/steps/questions-step';
import { OutlineStep } from '@/components/steps/outline-step';
import { InterviewStep } from '@/components/steps/interview-step';
import { ReportStep } from '@/components/steps/report-step';
import { LearningStep } from '@/components/steps/learning-step';
import { useCourseStore } from '@/lib/store';
import { contextForCoach, filledQuestions, formatTime, topicIssues } from '@/lib/course';
import { streamCoach } from '@/lib/stream';

export function StudentWorkspace() {
  const store = useCourseStore();
  const { state, hydrated, update, log, loadSample, reset } = store;
  useTeacherFeedback(state.cover.number,update)
  const [step, setStep] = useState(0);
  const [section, setSection] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [topicBusy, setTopicBusy] = useState(false);
  const [topicFeedback, setTopicFeedback] = useState('');
  const [topicController, setTopicController] = useState<AbortController | null>(null);

  function visit(target: number, confirmed = false) {
    const allowed = ((target === 4 || target === 5) && confirmed)
      || target === 0
      || (target === 1 && state.topicStatus === '已通过')
      || (target === 2 && state.topicStatus === '已通过' && filledQuestions(state) >= 10)
      || (target === 3 && state.outlineStatus === '已通过')
      || (target === 4 && state.records.length > 0)
      || (target === 5 && state.reportStatus === '已提交');
    if (!allowed) {
      const messages = ['请先完成当前步骤', '选题经教师通过后进入问题设计', '至少设计 10 道问题后进入提纲审核', '提纲经教师通过后进入访谈记录', '确认至少一条访谈原话后进入报告', '请在第五部分提交最终报告后进入个人学习评价'];
      toast.info(messages[target]);
      return;
    }
    setStep(target);
    setSection(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function selectSection(target: number) {
    if (step === 4) {
      const chapter = document.getElementById(`report-chapter-${target}`);
      if (!chapter) {
        toast.info('该章节已删除，可在报告顶部恢复。');
        return;
      }
      setSection(target);
      if (chapter.closest('.report-pages')) requestAnimationFrame(() => chapter.scrollIntoView({ block: 'start', behavior: 'instant' }));
      else chapter.scrollIntoView({ block: 'start', behavior: 'instant' });
      return;
    }
    setSection(target);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  async function precheck() {
    setSection(3);
    if (topicBusy) return;
    const issues = topicIssues(state);
    if (issues.length) {
      toast.error(issues[0]);
      return;
    }
    const abort = new AbortController();
    setTopicController(abort);
    setTopicBusy(true);
    setTopicFeedback('');
    try {
      const text = await streamCoach({ mode: 'topic', input: contextForCoach(state) }, setTopicFeedback, abort.signal);
      setTopicFeedback(text);
      log('完成选题 AI 六项判准审核');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error(error instanceof Error ? error.message : '预检失败');
    } finally {
      setTopicBusy(false);
      setTopicController(null);
    }
  }

  function sample() {
    if ((state.topic || state.records.length) && !window.confirm('载入教学示范会替换当前本机草稿，是否继续？')) return;
    loadSample();
    setStep(0);
    setSection(0);
    toast.success('已载入标注为“教学示范”的选题与问题，访谈和审核仍需真实完成');
  }

  function backup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `社会学访谈-过程备份-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function clearAll() {
    if (!window.confirm('清空当前浏览器中的全部作业、审核与对话记录？建议先下载过程备份。')) return;
    reset();
    setStep(0);
    setSection(0);
    toast.success('本机作业已清空');
  }

  if (!hydrated) {
    return <main className="mx-auto max-w-[1260px] p-6"><Skeleton className="mb-5 h-16 w-full" /><Skeleton className="h-[680px] w-full rounded-2xl" /></main>;
  }

  return (
    <div className="min-h-screen">
      <CourseHeader state={state} onRecords={() => setRecordsOpen(true)} activeStep={step} onStepChange={visit} />
      <main>
        <Notebook step={step} state={state} section={section} onSectionChange={selectSection}>
          {step === 0 && <TopicStep saving={store.saving} state={state} update={update} log={log} onNext={() => visit(1)} section={section} busy={topicBusy} feedback={topicFeedback} controller={topicController} onPrecheck={() => void precheck()} onSample={sample} onAssistant={() => setAssistantOpen(true)} onContinue={() => selectSection(1)} />}
          {step === 1 && <QuestionsStep state={state} update={update} log={log} onNext={() => visit(2)} section={section} />}
          {step === 2 && <OutlineStep onAssistant={() => setAssistantOpen(true)} state={state} update={update} log={log} onNext={() => visit(3)} section={section} />}
          {step === 3 && <InterviewStep go={selectSection} state={state} update={update} log={log} onNext={confirmed => visit(4, confirmed)} section={section} />}
          {step === 4 && <ReportStep activeChapter={section} state={state} update={update} log={log} onNext={() => visit(5, true)} />}
          {step === 5 && <LearningStep state={state} update={update} log={log} onBack={() => visit(4)} section={section} />}
        </Notebook>
      </main>
      {(step !== 0 || section !== 0) && <Button variant="outline" size="icon" onClick={() => setAssistantOpen(true)} className="workspace-assistant-fab" aria-label="访谈助教" title="访谈助教"><Sparkles /></Button>}
      <Assistant open={assistantOpen} onOpenChange={setAssistantOpen} state={state} update={update} step={step} />
      <Dialog open={recordsOpen} onOpenChange={setRecordsOpen}>
        <DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle className="font-serif text-2xl">学习与操作记录</DialogTitle><DialogDescription>记录保存在当前浏览器，包含提交、AI 使用、材料确认和导出等动作。</DialogDescription></DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 p-3">
            <p className="text-xs leading-5 text-muted-foreground">草稿仅保存在当前浏览器；更换设备前请导出 Word 或过程备份。</p>
            <div className="flex gap-2"><Button variant="outline" size="sm" onClick={backup}><Download />过程备份</Button><Button variant="ghost" size="sm" onClick={clearAll}><RotateCcw />清空重来</Button></div>
          </div>
          <div className="space-y-1">{state.logs.length ? state.logs.slice().reverse().map(item => <div key={item.id} className="grid grid-cols-[7rem_1fr] gap-3 border-b border-border/70 py-3 text-sm last:border-0"><time className="text-xs text-muted-foreground">{formatTime(item.createdAt)}</time><span>{item.text}</span></div>) : <p className="py-8 text-center text-sm text-muted-foreground">还没有过程记录</p>}</div>
        </DialogContent>
      </Dialog>
      {store.saving.startsWith("保存失败") && <p role="alert" className="fixed bottom-4 left-4 bg-white p-3 text-red-700">{store.saving}</p>}<Toaster position="top-center" richColors closeButton />
    </div>
  );
}
