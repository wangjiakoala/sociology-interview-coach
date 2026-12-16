'use client';

import { useState } from 'react';
import { Check, Download, FileText, LoaderCircle, MessageSquarePlus } from 'lucide-react';
import { toast } from 'sonner';
import { ReportAnnotationList } from '@/components/report-annotation-list';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/course-ui';
import { Field, inputClass } from '@/components/form-controls';
import { getReportDisplaySections, makeId, type CourseState } from '@/lib/course';
import type { StateUpdater } from '@/lib/store';
import { downloadPost } from '@/lib/stream';

export function TeacherReportPanel({ state, update, log }: {
  state: CourseState;
  update: (updater: StateUpdater) => void;
  log: (text: string) => void;
}) {
  const [annotationSection, setAnnotationSection] = useState<string | null>(null);
  const [excerpt, setExcerpt] = useState('');
  const [suggestion, setSuggestion] = useState('');
  const [exporting, setExporting] = useState(false);
  const reportSections = getReportDisplaySections(state);
  const hasReport = reportSections.some(section => section.text.trim());

  function openAnnotation(sectionId: string) {
    if (annotationSection === sectionId) {
      setAnnotationSection(null);
    } else {
      setAnnotationSection(sectionId);
    }
    setExcerpt('');
    setSuggestion('');
  }

  function saveAnnotation(sectionId: string, title: string) {
    if (!suggestion.trim()) {
      toast.error('请填写具体修改建议。');
      return;
    }
    const createdAt = new Date().toISOString();
    // 批注与使用记录一次提交，避免连续两次状态写入造成重复渲染。
    update(previous => ({
      ...previous,
      reportAnnotations: [...previous.reportAnnotations, {
        id: makeId('report-annotation'),
        sectionId,
        excerpt: excerpt.trim(),
        suggestion: suggestion.trim(),
        createdAt,
      }],
      logs: [...previous.logs, {
        id: makeId('log'),
        text: `教师标注报告小节：${title}`,
        createdAt,
      }].slice(-200),
    }));
    // 保留编辑区，避免保存时大块内容卸载导致页面高度和滚动位置跳变。
    setExcerpt('');
    setSuggestion('');
    toast.success('批注已保存并回传到学生端');
  }

  function deleteAnnotation(id: string) {
    update(previous => ({
      ...previous,
      reportAnnotations: previous.reportAnnotations.filter(annotation => annotation.id !== id),
    }));
    toast.success('批注已删除');
  }

  async function exportReport() {
    setExporting(true);
    try {
      await downloadPost('/api/export', { kind: 'report', state }, `${state.topic || '社会学访谈'}-调查报告.docx`);
      log('教师下载母版格式调查报告');
      toast.success('已按教师标准母版导出报告');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '报告下载失败');
    } finally {
      setExporting(false);
    }
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-6 shadow-xs [overflow-anchor:none] sm:p-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-bold">调查报告</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">共 {state.reportAnnotations.length} 条教师批注；批注不会直接改写学生原文。</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={state.reportStatus} />
          <Button type="button" variant="outline" size="sm" onClick={() => void exportReport()} disabled={exporting || !hasReport}>
            {exporting ? <LoaderCircle className="animate-spin" /> : <Download />}
            {exporting ? '正在生成…' : '下载母版 Word'}
          </Button>
        </div>
      </div>
      <p className="mb-5 rounded-md bg-muted/50 px-3 py-2 text-xs leading-5 text-muted-foreground">下载文件与学生端使用同一标准母版，保留封面、自动目录、章节、固定表格和图注格式；网页批注不挤入报告正文。</p>
      {hasReport ? (
        <div className="space-y-6">
          {reportSections.map((section, index) => {
            const notes = state.reportAnnotations.filter(annotation => annotation.sectionId === section.id);
            const editing = annotationSection === section.id;
            return (
              <section key={section.id} className="border-b border-border/60 pb-6 last:border-0">
                {(index === 0 || reportSections[index - 1].chapter !== section.chapter) && <h2 className="mb-3 font-sans text-2xl font-semibold text-primary">{section.chapter}</h2>}
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif text-lg font-bold">{section.title || '未命名自定义小节'}{section.custom && <span className="ml-2 align-middle text-xs font-normal text-muted-foreground">学生新增</span>}</h3>
                  <Button type="button" variant="ghost" size="sm" className="shrink-0" onClick={() => openAnnotation(section.id)} aria-expanded={editing}>
                    <MessageSquarePlus />标注修改{notes.length ? `（${notes.length}）` : ''}
                  </Button>
                </div>
                {section.key === 'implementation' && state.implementationDuration.trim() && <p className="mt-2 text-sm font-semibold leading-7">调查时长：{state.implementationDuration}</p>}
                <p className="mt-2 text-sm leading-7 whitespace-pre-wrap">{section.text || '（未填写）'}</p>
                {editing && (
                  <div className="mt-3 space-y-3 rounded-lg border border-clay/25 bg-clay/5 p-4">
                    <Field label="需要修改的原文（可选）">
                      <Textarea aria-label={`${section.title}需要修改的原文`} value={excerpt} onChange={event => setExcerpt(event.target.value)} rows={2} className={`${inputClass} bg-card`} placeholder="粘贴或摘录本小节中需要修改的原文…" />
                    </Field>
                    <Field label="修改建议">
                      <Textarea aria-label={`${section.title}修改建议`} value={suggestion} onChange={event => setSuggestion(event.target.value)} rows={4} className={`${inputClass} bg-card`} placeholder="具体说明需要补充、删减、核实或改写的内容…" autoFocus />
                    </Field>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="ghost" size="sm" onClick={() => openAnnotation(section.id)}>取消</Button>
                      <Button type="button" size="sm" onClick={() => saveAnnotation(section.id, section.title)}><Check />保存批注并回传</Button>
                    </div>
                  </div>
                )}
                <ReportAnnotationList annotations={notes} onDelete={deleteAnnotation} />
              </section>
            );
          })}
        </div>
      ) : <p className="py-10 text-center text-sm text-muted-foreground">学生尚未填写报告</p>}
      <div className="mt-7 border-t border-border pt-5">
        <h3 className="flex items-center gap-2 font-serif text-xl font-bold"><FileText />已确认原话抽查</h3>
        <div className="mt-3 space-y-3">{state.records.slice(0, 8).map(record => <blockquote key={record.citation} className="border-l-2 border-primary pl-3 text-sm leading-6">“{record.quote}”<footer className="mt-1 text-xs text-muted-foreground">[{record.citation}] {record.respondent}</footer></blockquote>)}</div>
      </div>
    </article>
  );
}
