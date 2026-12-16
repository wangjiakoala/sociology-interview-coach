'use client';
import {levelGuide} from '@/lib/rubric'
import {submitWork} from '../class-submission'

import { useState } from 'react';
import { ArrowLeft, LoaderCircle, RotateCcw, Sparkles, Square } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FieldNote, PageHeading, StatusBadge } from '@/components/course-ui';
import { StepFooter } from '@/components/form-controls';
import {
  contextForLearningEvaluation,
  formatTime,
  getReportDisplaySections,
  LEARNING_EVALUATION_DIMENSIONS,
  MODEL_LABEL,
  parseLearningEvaluationGrade,
  selectedRecords,
  type CourseState,
} from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { streamCoach } from '@/lib/stream';

const titles = ['评价概览', '评价依据与建议', '学习反思', '拓展学习'];

export function LearningStep({ state, update, log, onBack, section }: {
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onBack: () => void;
  section: number;
}) {
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState('');
  const [controller, setController] = useState<AbortController | null>(null);
  const records = selectedRecords(state);
  const reportSections = getReportDisplaySections(state);
  const revisionCount = Object.values(state.questionRounds).reduce((total, rounds) => total + rounds.length, 0);
  const evaluation = state.learningEvaluation;
  const stale = Boolean(evaluation.text && evaluation.reportSubmittedAt !== state.localSubmittedAt);

  async function generate() {
    if (state.reportStatus !== '已提交') {
      toast.error('请先返回第五部分，修改并提交最终报告。');
      return;
    }
    if (!records.length) {
      toast.error('缺少已确认的真实访谈原话，不能生成学习评价。');
      return;
    }
    const abort = new AbortController();
    setController(abort);
    setBusy(true);
    setStreaming('');
    try {
      const text = await streamCoach({
        mode: 'evaluation',
        input: contextForLearningEvaluation(state),
      }, setStreaming, abort.signal);
      const grade = parseLearningEvaluationGrade(text);
      const evaluation = {
          text,
          grade,
          createdAt: new Date().toISOString(),
          reportSubmittedAt: state.localSubmittedAt,
        };
      update({learningEvaluation:evaluation});
      if(!await submitWork({...state,learningEvaluation:evaluation})){
        toast.info('评价已在当前作业中保留，未同步至教师端。')
        return
      }
      log(`生成第六部分个人学习评价${grade ? `：${grade}` : ''}`);
      if (grade) toast.success(`个人学习评价已生成：${grade}`);
      else toast.warning('部分依据需核查，已保留各维度反馈，请交教师复核。');
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        toast.error(error instanceof Error ? error.message : '学习评价生成失败');
      }
    } finally {
      setBusy(false);
      setController(null);
    }
  }

  const evaluationResult = evaluation.text && !busy ? (
    <section aria-label="个人学习总评价结果" className="rounded-2xl border border-primary/25 bg-primary/5 p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-primary/15 pb-4">
        <div><p className="text-xs font-semibold text-muted-foreground">AI 个人学习总评价</p>{evaluation.grade && <p className="mt-1 font-serif text-3xl font-semibold text-primary">{evaluation.grade}</p>}</div>
        <div className="text-right text-xs leading-5 text-muted-foreground"><p>生成于 {formatTime(evaluation.createdAt)}</p><p>对应报告提交 {formatTime(evaluation.reportSubmittedAt)}</p></div>
      </div>
      <div className="text-sm leading-7 whitespace-pre-wrap">{evaluation.text}</div>
    </section>
  ) : null;

  return (
    <>
      <PageHeading
        step={5}
        title={titles[section] ?? titles[0]}
        status={state.reportStatus}
        action={<Button size="sm" onClick={() => void generate()} disabled={busy}><Sparkles />{busy ? '正在分析…' : evaluation.text ? '重新生成评价' : '生成我的学习总评价'}</Button>}
      />

      {section === 0 && <>
        <FieldNote tone="ai">AI 将综合前五部分的真实过程材料与学生修改后的最终报告，按六个维度给出学习反馈。权重待定，不计算分值；本评价用于自我反思，不替代教师正式成绩。</FieldNote>
        <section aria-labelledby="learning-material-summary" className="mb-7 rounded-2xl border border-border bg-paper-warm/35 p-5">
          <h3 id="learning-material-summary" className="font-serif text-xl font-semibold text-primary">本次评价材料</h3>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><dt className="text-xs text-muted-foreground">已确认原话</dt><dd className="mt-1 font-serif text-2xl font-semibold">{records.length} 条</dd></div>
            <div><dt className="text-xs text-muted-foreground">纳入访谈</dt><dd className="mt-1 font-serif text-2xl font-semibold">{new Set(records.map(record => record.sourceKey)).size} 份</dd></div>
            <div><dt className="text-xs text-muted-foreground">逐题诊断</dt><dd className="mt-1 font-serif text-2xl font-semibold">{revisionCount} 次</dd></div>
            <div><dt className="text-xs text-muted-foreground">报告已填小节</dt><dd className="mt-1 font-serif text-2xl font-semibold">{reportSections.filter(section => section.text.trim()).length} 节</dd></div>
          </dl>
        </section>
        {evaluationResult}
        {!evaluation.text && !busy && !streaming && <FieldNote>尚未生成个人学习评价。确认第五部分报告已经修改并提交后，点击右上角“生成我的学习总评价”。</FieldNote>}
        {state.teacherGrade.grade && (
          <section className="mt-7 rounded-2xl border border-clay/25 bg-clay/5 p-5">
            <div className="flex items-center justify-between gap-3"><h3 className="font-serif text-2xl font-semibold">教师正式评价</h3><StatusBadge status={state.teacherGrade.grade === '优秀' || state.teacherGrade.grade === '良好' ? '已通过' : '草稿'} /></div>
            <p className="mt-3 font-serif text-3xl font-semibold text-clay">{state.teacherGrade.grade}</p>
            <p className="mt-3 text-sm leading-7 whitespace-pre-wrap">{state.teacherGrade.comment}</p>
          </section>
        )}
      </>}

      {section === 1 && <section aria-labelledby="learning-rubric">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div><h3 id="learning-rubric" className="font-serif text-2xl font-semibold text-primary">六维评价依据</h3><p className="mt-1 text-xs text-muted-foreground">综合判断，不做简单平均；真实性和材料对应关系优先。</p></div>
          <span className="text-xs font-semibold text-muted-foreground">权重均为待定</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {LEARNING_EVALUATION_DIMENSIONS.map((dimension, index) => (
            <article key={dimension.key} className="rounded-2xl border border-border bg-paper-warm/25 p-4">
              <div className="flex items-start gap-3">
                <span className="font-serif text-xl font-semibold text-clay">0{index + 1}</span>
                <div><h4 className="font-semibold">{dimension.name}<span className="ml-2 text-xs font-normal text-muted-foreground">{dimension.stage}</span></h4><p className="mt-2 text-xs leading-6 text-muted-foreground">{dimension.criteria}</p><details className="mt-2 text-sm"><summary>查看四档判据</summary><p className="mt-2 whitespace-pre-line leading-6">{levelGuide(index)}</p></details></div>
              </div>
            </article>
          ))}
        </div>
      </section>}

      {section === 2 && <>
        <label className="mb-6 block font-semibold">我的反思（选填）
          <textarea className="course-input mt-2 block w-full font-normal" rows={4} value={state.reflection ?? ''} disabled={busy} maxLength={2000}
            placeholder="哪一次追问改变了你的理解？你修改或保留了哪道问题，为什么？"
            onChange={e=>update({reflection:e.target.value})}/>
          <span className="text-xs font-normal text-muted-foreground">生成评价时会一并参考反思，并随评价提交给教师。</span>
        </label>
        {stale && <FieldNote tone="warning"><strong>报告已有新的提交版本。</strong>下方保留的是上一次评价原文，请点击“重新生成评价”分析最新报告。</FieldNote>}
        {(busy || streaming) && (
          <FieldNote tone="ai">
            <div className="mb-3 flex items-center justify-between gap-3 text-xs">
              <span className="flex items-center gap-2"><LoaderCircle className={`size-4 ${busy ? 'animate-spin' : ''}`} />{MODEL_LABEL} 正在核对六维材料</span>
              {busy && controller && <Button variant="ghost" size="sm" onClick={() => controller.abort()}><Square />停止</Button>}
            </div>
            <div className="max-h-[32rem] overflow-y-auto whitespace-pre-wrap">{streaming || '正在整理选题、提纲、访谈、报告与过程记录…'}</div>
          </FieldNote>
        )}
        {evaluationResult}
        {!evaluation.text && !busy && !streaming && <FieldNote>生成评价后，可在这里对照原文进行学习反思；重新生成后会更新当前评价。</FieldNote>}
      </>}

      {section === 3 && <FieldNote tone="ai">需要继续理解评价依据或改进方法时，可使用右下角“访谈助教”，围绕选题、提问、访谈实施、材料整理、报告写作和过程投入继续提问。AI 建议仅供学习参考，教师决定正式成绩。</FieldNote>}

      <StepFooter note="AI 评价用于学习反思；教师正式评价单独产生，二者不会互相覆盖。">
        <Button variant="outline" onClick={onBack}><ArrowLeft />返回修改报告</Button>
        {evaluation.text && <Button onClick={() => void generate()} disabled={busy}><RotateCcw />按最新材料重新生成</Button>}
      </StepFooter>
    </>
  );
}
