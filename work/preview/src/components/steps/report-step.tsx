'use client';
import {submitWork} from '../class-submission'

import { useState } from 'react';
import { CheckCircle2, Download, FileText, LoaderCircle, Plus, RotateCcw, Send, Sparkles, Square, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldNote, PageHeading, StatusBadge } from '@/components/course-ui';
import { ReportAnnotationList } from '@/components/report-annotation-list';
import { ReportMediaSections } from '@/components/report-media-sections';
import { Field, inputClass, StepFooter } from '@/components/form-controls';
import {
  contextForCoach,
  extractReportThemes,
  formatReportOutline,
  formatTime,
  getReportDisplaySections,
  isReportChapterVisible,
  makeId,
  MODEL_LABEL,
  parseGeneratedReport,
  REPORT_CHAPTERS,
  REPORT_SECTIONS,
  reportIssues,
  selectedRecords,
  uniqueRespondents,
  type CourseChart,
  type CoursePhoto,
  type CourseState,
  type ReportPhotoSection,
} from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { cachePhoto, removeCachedPhoto } from '@/lib/photo-cache';
import { downloadPost, streamCoach } from '@/lib/stream';

export function ReportStep({ activeChapter, state, update, log, onNext }: {
  activeChapter: number;
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
  onNext: () => void;

}) {
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState('');
  const [controller, setController] = useState<AbortController | null>(null);
  const [compact, setCompact] = useState(false);
  const [uploading, setUploading] = useState<ReportPhotoSection | null>(null);
  const [uploadError, setUploadError] = useState<{ section: ReportPhotoSection; message: string } | null>(null);
  const [exporting, setExporting] = useState(false);
  const records = selectedRecords(state);
  const displaySections = getReportDisplaySections(state);
  const findings = extractReportThemes(state).map(theme => theme.title).filter(Boolean);
  const pendingSources = state.sources.filter(source => {
    const selected = !state.reportFileKeys.length || state.reportFileKeys.includes(source.key);
    const hasContent = Boolean(source.savedAt || source.rows.some(row => row.quote.trim()));
    return selected && hasContent && !state.records.some(record => record.sourceKey === source.key);
  });

  function toggleSource(key: string) {
    const current = state.reportFileKeys.length ? state.reportFileKeys : state.sources.map(source => source.key);
    update({ reportFileKeys: current.includes(key) ? current.filter(item => item !== key) : [...current, key] });
  }

  function removeTemplateSection(key: string, title: string) {
    const index = REPORT_SECTIONS.findIndex(section => section.key === key);
    if ((state.report[index] ?? '').trim() && !window.confirm(`“${title}”已有内容。删除后不再导出，但原文会保留，恢复小节时仍可找回。确认删除？`)) return;
    update(previous => ({ ...previous, reportRemovedSections: Array.from(new Set([...previous.reportRemovedSections, key])), reportStatus: '草稿' }));
    log(`移除报告模板小节：${title}`);
  }

  function restoreTemplateSection(key: string, title: string) {
    update(previous => ({ ...previous, reportRemovedSections: previous.reportRemovedSections.filter(item => item !== key), reportStatus: '草稿' }));
    log(`恢复报告模板小节：${title}`);
  }

  function removeReportChapter(chapter: string) {
    const hasContent = REPORT_SECTIONS.some((section, index) => section.chapter === chapter && (state.report[index] ?? '').trim())
      || state.reportCustomSections.some(section => section.chapter === chapter && (section.title.trim() || section.text.trim()));
    if (hasContent && !window.confirm(`“${chapter}”及其章内内容已有填写。删除大标题后，本章不再导出，但全部原文会保留，恢复时仍可找回。确认删除？`)) return;
    update(previous => ({
      ...previous,
      reportRemovedChapters: Array.from(new Set([...previous.reportRemovedChapters, chapter])),
      reportStatus: '草稿',
    }));
    log(`移除报告章级大标题：${chapter}`);
  }

  function restoreReportChapter(chapter: string) {
    update(previous => ({
      ...previous,
      reportRemovedChapters: previous.reportRemovedChapters.filter(item => item !== chapter),
      reportStatus: '草稿',
    }));
    log(`恢复报告章级大标题：${chapter}`);
  }

  function changeTemplateSectionTitle(key: string, title: string) {
    update(previous => ({
      ...previous,
      reportSectionTitles: { ...previous.reportSectionTitles, [key]: title },
      reportStatus: '草稿',
    }));
  }

  function addCustomSection(chapter: string) {
    const section = { id: makeId('report-custom'), chapter, title: '', text: '' };
    update(previous => ({ ...previous, reportCustomSections: [...previous.reportCustomSections, section], reportStatus: '草稿' }));
    log(`在${chapter}添加自定义小节`);
  }

  function changeCustomSection(id: string, field: 'title' | 'text', value: string) {
    update(previous => ({
      ...previous,
      reportCustomSections: previous.reportCustomSections.map(section => section.id === id ? { ...section, [field]: value } : section),
      reportStatus: '草稿',
    }));
  }

  function removeCustomSection(id: string) {
    const section = state.reportCustomSections.find(item => item.id === id);
    if (!section) return;
    if ((section.title.trim() || section.text.trim()) && !window.confirm('确认删除这个自定义小节及其内容？')) return;
    update(previous => ({ ...previous, reportCustomSections: previous.reportCustomSections.filter(item => item.id !== id), reportStatus: '草稿' }));
    log(`删除自定义小节：${section.title || '未命名小节'}`);
  }

  async function generate() {
    if (pendingSources.length) {
      return toast.error(`还有 ${pendingSources.length} 份已保存访谈未确认。请返回第四板块，使用“一键确认全部访谈内容”把全部表单纳入报告。`);
    }
    if (!records.length) return toast.error('请先在访谈记录中确认原话，并选择至少一份材料。');
    const abort = new AbortController();
    setController(abort);
    setBusy(true);
    setStreaming('');
    try {
      const answer = await streamCoach({ mode: 'report', input: {
        course: contextForCoach(state),
        selectedEvidence: records,
        respondentCount: uniqueRespondents(records),
        photos: state.photos.map(photo => ({ name: photo.name, date: photo.date, location: photo.location, section: photo.section, finding: photo.finding })),
        charts: state.charts,
        instruction: '只能依据 selectedEvidence 中的真实原话进行归纳。引用时保留已有编号，无需每个主题都附引文。',
      } }, setStreaming, abort.signal);
      const sections = parseGeneratedReport(answer);
      const missing = sections
        ? REPORT_SECTIONS.filter((section, index) => section.key !== 'outline' && sections[index] === null)
        : [];
      const recognizedCount = sections
        ? sections.filter((text, index) => text !== null || index === 5).length
        : 0;
      update(previous => {
        if (!sections) return { ...previous, reportDraft: answer };
        const report = [...previous.report];
        sections.forEach((text, index) => {
          if (text !== null) report[index] = text;
        });
        // 调查提纲始终来自学生第二、三板块，不依赖模型是否重复输出该标记。
        report[5] = formatReportOutline(previous);
        return { ...previous, reportDraft: answer, report };
      });
      if (!sections) {
        log('保存模型报告草稿，未识别到有效分节标记');
        toast.warning('未识别到有效分节标记，原始草稿已保留，现有报告内容未改动。');
      } else if (missing.length) {
        log(`模型报告已部分分节回填，待人工核对：${missing.map(section => section.marker).join('、')}`);
        toast.warning(`已整理 ${recognizedCount}/11 个小节；未识别：${missing.map(section => section.marker).join('、')}。这些小节原有内容已保留。`);
      } else {
        log('基于已确认原话生成标准模板草稿并填入十一小节');
        toast.success('报告草稿已填入，请逐段核对事实与引文');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) toast.error(error instanceof Error ? error.message : '报告生成失败');
    } finally {
      setBusy(false);
      setController(null);
    }
  }

  async function uploadPhoto(section: ReportPhotoSection, file: File) {
    if (section === 'results' && state.photos.filter(photo => photo.section === 'results').length >= 2) {
      toast.error('第四章最多上传 2 张补充照片。');
      return;
    }
    setUploading(section);
    setUploadError(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload', { method: 'POST', body: form });
      const result = await response.json() as { fileId?: string; name?: string; width?: number; height?: number; error?: string };
      if (!response.ok || !result.fileId) throw new Error(result.error || '上传失败');
      await cachePhoto(result.fileId, file).catch(() => undefined);
      const photo: CoursePhoto = {
        id: makeId('photo'),
        fileId: result.fileId,
        name: result.name || file.name,
        date: '',
        location: '',
        section,
        finding: '',
        width: result.width ?? 0,
        height: result.height ?? 0,
      };
      update(previous => ({ ...previous, photos: [...previous.photos, photo], reportStatus: '草稿' }));
      log(`上传${section === 'implementation' ? '第三章现场' : '第四章补充'}照片：${photo.name}`);
      toast.success('照片已保存，请核对图注信息');
    } catch (error) {
      const message = error instanceof Error ? error.message : '照片上传失败';
      setUploadError({ section, message: `${file.name}：${message}` });
      toast.error(message);
    } finally {
      setUploading(null);
    }
  }

  function changePhoto(id: string, patch: Partial<CoursePhoto>) {
    update(previous => ({
      ...previous,
      photos: previous.photos.map(photo => photo.id === id ? { ...photo, ...patch } : photo),
      reportStatus: '草稿',
    }));
  }

  function removePhoto(id: string) {
    const photo = state.photos.find(item => item.id === id);
    if (photo) void removeCachedPhoto(photo.fileId).catch(() => undefined);
    update(previous => ({ ...previous, photos: previous.photos.filter(photo => photo.id !== id), reportStatus: '草稿' }));
  }

  function changeCharts(charts: CourseChart[]) {
    update({ charts, reportStatus: '草稿' });
  }

  async function exportReport() {
    setExporting(true);
    try {
      await downloadPost('/api/export', { kind: 'report', state }, `${state.topic || '社会学访谈'}-调查报告.docx`);
      log('导出调查报告 Word');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '报告导出失败');
    } finally {
      setExporting(false);
    }
  }

  async function exportBlankTemplate() {
    try {
      await downloadPost('/api/export', { kind: 'report-template', state }, '09-社会调查报告模板.docx');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '标准模板下载失败');
    }
  }

  async function submit() {
    const issues = reportIssues(state);
    if (issues.length) {
      toast.error('还有内容需要核对', {description:issues.join('　'),duration:8000});
      return;
    }
    const submittedAt = new Date().toISOString();
    if(!await submitWork({...state,reportStatus:'已提交',localSubmittedAt:submittedAt}))return
    update({ reportStatus: '已提交', localSubmittedAt: submittedAt });
    log('提交调查报告，进入第六部分个人学习评价');
    toast.success('报告已提交，正在进入个人学习评价');
    onNext();
  }

  return (
    <>
      <PageHeading step={4} title="调查报告与评价" status={state.reportStatus} action={<div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" aria-pressed={compact} onClick={() => setCompact(!compact)}>{compact ? "展开全文" : "分章编辑"}</Button><Button variant="ghost" size="sm" onClick={() => void exportBlankTemplate()}><FileText />标准模板</Button><Button variant="outline" size="sm" onClick={() => void exportReport()} disabled={exporting}><Download />{exporting ? '正在生成…' : '按母版导出 Word'}</Button></div>} />
      {pendingSources.length > 0 && <FieldNote tone="warning"><strong>还有 {pendingSources.length} 份访谈未进入报告：</strong>{pendingSources.map(source => source.name || source.respondent || source.interviewNumber).join('、')}。请返回第四板块点击“一键确认全部访谈内容”，系统会一次纳入全部已保存表单，而不是只读取最后一份。</FieldNote>}
      <section className="mb-7 rounded-2xl border border-border/70 bg-paper-warm/35 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-serif text-xl font-bold">报告选材</h3><p className="mt-1 text-xs text-muted-foreground">已选择 {new Set(records.map(record => record.sourceKey)).size} 份访谈 / {records.length} 条原话 / {uniqueRespondents(records)} 位受访者</p></div><Button size="sm" onClick={() => void generate()} disabled={busy || !records.length}><Sparkles />{busy ? '正在起草…' : '依据原话起草报告'}</Button></div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">{state.sources.map(source => {
          const selected = state.reportFileKeys.length ? state.reportFileKeys.includes(source.key) : true;
          const count = state.records.filter(record => record.sourceKey === source.key).length;
          return <label key={source.key} className={`flex cursor-pointer items-center justify-between rounded-md border p-3 text-sm ${selected ? 'border-primary/30 bg-primary/5' : 'border-border opacity-60'}`}><span><input type="checkbox" checked={selected} onChange={() => toggleSource(source.key)} className="mr-2 accent-primary" />{source.name}</span><span className="text-xs text-muted-foreground">{count} 条原话</span></label>;
        })}</div>
      </section>
      {(busy || streaming) && <FieldNote tone="ai"><div className="mb-3 flex items-center justify-between text-xs"><span className="flex items-center gap-2"><LoaderCircle className={`size-4 ${busy ? 'animate-spin' : ''}`} />{MODEL_LABEL} 正在仅依据已确认材料写作</span>{busy && controller && <Button variant="ghost" size="sm" onClick={() => controller.abort()}><Square />停止</Button>}</div><div className="max-h-96 overflow-y-auto whitespace-pre-wrap">{streaming}</div></FieldNote>}
      {state.reportDraft && !busy && <details className="mb-5 rounded-2xl border border-primary/20 bg-primary/5 p-4"><summary className="cursor-pointer text-sm font-bold text-primary">查看最近一次模型原始草稿</summary><div className="mt-3 max-h-80 overflow-y-auto text-sm leading-7 whitespace-pre-wrap">{state.reportDraft}</div></details>}
      {state.mode === '小组' && <section className="mb-7 rounded-2xl border border-border/70 bg-paper-warm/35 p-4"><Field label="封面 · 组员及分工" hint="将写入老师标准模板封面下方。"><Textarea aria-label="组员及分工" value={state.groupWork} onChange={event => update({ groupWork: event.target.value, reportStatus: '草稿' })} rows={3} className={inputClass} placeholder="姓名：负责内容；姓名：负责内容…" /></Field></section>}
      <section className="mb-7 rounded-2xl border border-border/70 bg-paper-warm/35 p-4">
        <p className="text-sm leading-6 text-muted-foreground">草稿可随时保存。正式提交时，前五章各需至少一段正文，可使用自定义小节。照片、引文编号和附录选填。删除模板章节会保留原文，可在这里恢复。</p>
        {(state.reportRemovedChapters?.length ?? 0) > 0 && <div className="mt-4 border-t border-border/70 pt-4"><p className="mb-3 text-xs font-semibold text-muted-foreground">已移除的章级大标题</p><div className="flex flex-wrap gap-2">{REPORT_CHAPTERS.filter(chapter => (state.reportRemovedChapters ?? []).includes(chapter)).map(chapter => <Button key={chapter} type="button" variant="outline" size="sm" aria-label={`恢复大标题${chapter}`} onClick={() => restoreReportChapter(chapter)}><RotateCcw />恢复{chapter}</Button>)}</div></div>}
        {state.reportRemovedSections.length > 0 && <div className="mt-4 border-t border-border/70 pt-4"><p className="mb-3 text-xs font-semibold text-muted-foreground">已移除的模板小节</p><div className="flex flex-wrap gap-2">{REPORT_SECTIONS.filter(section => state.reportRemovedSections.includes(section.key)).map(section => { const title = state.reportSectionTitles[section.key] || section.title; return <Button key={section.key} type="button" variant="outline" size="sm" onClick={() => restoreTemplateSection(section.key, title)}><RotateCcw />恢复{title}</Button>; })}</div></div>}
      </section>
      <div className={compact ? "report-pages" : "space-y-9"}>{REPORT_CHAPTERS.map((chapter, chapterIndex) => isReportChapterVisible(state, chapter) ? <section hidden={compact && chapterIndex !== activeChapter && isReportChapterVisible(state, REPORT_CHAPTERS[activeChapter])} key={chapter} id={`report-chapter-${chapterIndex}`} className="scroll-mt-24">
        <div className="mb-4 flex items-center justify-between gap-3 border-l-2 border-clay/50 pl-3"><h3 className="font-serif text-2xl font-bold">{chapter}</h3><Button type="button" variant="ghost" size="sm" className="shrink-0 text-muted-foreground" aria-label={`删除大标题${chapter}`} onClick={() => removeReportChapter(chapter)}><Trash2 />删除大标题</Button></div>
        <div className="space-y-7">{REPORT_SECTIONS.map((section, index) => {
          const displaySection = displaySections.find(item => item.key === section.key);
          if (section.chapter !== chapter || !displaySection) return null;
          return <div key={section.key}>
            <div className="mb-2 flex items-center justify-between gap-3"><h4 className="min-w-0 flex-1"><Input aria-label={`修改${section.title}标题`} value={displaySection.title} onChange={event => changeTemplateSectionTitle(section.key, event.target.value)} maxLength={80} className={`${inputClass} h-9 font-serif font-semibold`} /></h4><Button type="button" variant="ghost" size="sm" className="shrink-0 text-muted-foreground" aria-label={`删除${displaySection.title}`} onClick={() => removeTemplateSection(section.key, displaySection.title)}><Trash2 />删除小节</Button></div>
            {section.key === 'implementation' && <div className="mb-4"><Field label="调查时长" hint="按真实情况填写总时长或每次时长，例如：3 次，共约 95 分钟。"><Input aria-label="调查时长" value={state.implementationDuration} onChange={event => update({ implementationDuration: event.target.value, reportStatus: '草稿' })} maxLength={120} className={inputClass} placeholder="例如：3 次，共约 95 分钟" /></Field></div>}
            <Field hint={section.hint}><Textarea aria-label={`${section.chapter}${displaySection.title}`} value={state.report[index] ?? ''} onChange={event => update(previous => { const report = [...previous.report]; report[index] = event.target.value; return { ...previous, report, reportStatus: '草稿' }; })} rows={section.rows} className={`${inputClass} leading-7`} placeholder={section.placeholder} /></Field>
            <ReportAnnotationList annotations={state.reportAnnotations.filter(annotation => annotation.sectionId === section.key)} />
            {section.key === 'outline' && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => update(previous => { const report = [...previous.report]; report[index] = formatReportOutline(previous); return { ...previous, report, reportStatus: '草稿' }; })}>按第二、三板块重新带入提纲</Button>}
          </div>;
        })}
        {state.reportCustomSections.filter(section => section.chapter === chapter).map(section => <div key={section.id} className="rounded-2xl border border-dashed border-primary/35 bg-primary/5 p-4">
          <div className="mb-3 flex items-center gap-2"><Input aria-label={`${chapter}自定义小节标题`} value={section.title} onChange={event => changeCustomSection(section.id, 'title', event.target.value)} className={inputClass} placeholder="自定义小节标题，如：（四）补充观察" /><Button type="button" variant="ghost" size="sm" className="shrink-0 text-muted-foreground" aria-label={`删除自定义小节${section.title}`} onClick={() => removeCustomSection(section.id)}><Trash2 />删除</Button></div>
          <Field hint="这是学生新增内容，导出时使用教师母版的标题与正文样式。"><Textarea aria-label={`${section.title || '自定义小节'}正文`} value={section.text} onChange={event => changeCustomSection(section.id, 'text', event.target.value)} rows={6} className={`${inputClass} leading-7`} placeholder="写下需要补充的分析、观察或反思…" /></Field>
          <ReportAnnotationList annotations={state.reportAnnotations.filter(annotation => annotation.sectionId === section.id)} />
        </div>)}</div>
        <Button type="button" variant="outline" size="sm" className="mt-4" onClick={() => addCustomSection(chapter)}><Plus />在此章添加小节</Button>
        {(chapter === '三、调查实施' || chapter === '四、调查结果') && <ReportMediaSections
          mediaSection={chapter === '三、调查实施' ? 'implementation' : 'results'}
          photos={state.photos}
          charts={state.charts}
          findings={findings}
          uploading={uploading}
          uploadError={uploadError?.section === (chapter === '三、调查实施' ? 'implementation' : 'results') ? uploadError.message : null}
          onUpload={uploadPhoto}
          onPhotoChange={changePhoto}
          onPhotoRemove={removePhoto}
          onChartsChange={changeCharts}
        />}
      </section> : null)}</div>
      {state.teacherGrade.grade && <section className="mt-7 rounded-2xl border border-clay/25 bg-clay/5 p-5"><div className="flex items-center justify-between"><h3 className="font-serif text-2xl font-bold">教师评价</h3><StatusBadge status="已评价" /></div><p className="mt-3 font-serif text-3xl font-black text-clay">{state.teacherGrade.grade}</p><p className="mt-3 text-sm leading-7 whitespace-pre-wrap">{state.teacherGrade.comment}</p>{Object.keys(state.teacherGrade.dimensions).length > 0 && <dl className="mt-4 grid gap-2 sm:grid-cols-2">{Object.entries(state.teacherGrade.dimensions).map(([name, value]) => <div key={name} className="flex justify-between border-b border-clay/15 pb-2 text-sm"><dt>{name}</dt><dd className="font-bold">{value}</dd></div>)}</dl>}</section>}
      {state.reportStatus === '已提交' && <FieldNote tone="ai"><span className="flex items-center gap-2"><CheckCircle2 className="size-4" />报告已于 {formatTime(state.localSubmittedAt)} 提交。继续修改会转为草稿，需要重新提交。</span></FieldNote>}
      <StepFooter note="AI 起草后由你核对、修改；提交最终报告后进入第六部分，按六维度生成个人学习总评价。"><Button variant="outline" onClick={() => void exportReport()} disabled={exporting}><FileText />保存 Word</Button><Button onClick={submit}><Send />{state.reportStatus === '已提交' ? '重新提交并进入学习评价' : '提交报告并进入学习评价'}</Button></StepFooter>
    </>
  );
}
