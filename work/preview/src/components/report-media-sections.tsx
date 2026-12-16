'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { BarChart3, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { inputClass } from '@/components/form-controls';
import {
  makeId,
  type CourseChart,
  type CoursePhoto,
  type ReportPhotoSection,
} from '@/lib/course';
import { readCachedPhoto } from '@/lib/photo-cache';

interface ReportMediaSectionsProps {
  mediaSection: ReportPhotoSection;
  photos: CoursePhoto[];
  charts: CourseChart[];
  findings: string[];
  uploading: ReportPhotoSection | null;
  uploadError: string | null;
  onUpload: (section: ReportPhotoSection, file: File) => Promise<void>;
  onPhotoChange: (id: string, patch: Partial<CoursePhoto>) => void;
  onPhotoRemove: (id: string) => void;
  onChartsChange: (charts: CourseChart[]) => void;
}

function StoredPhotoImage({ fileId, alt }: { fileId: string; alt: string }) {
  const [source, setSource] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setSource(null);
    setFailed(false);
    readCachedPhoto(fileId).then(blob => {
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      } else {
        setSource(`/api/storage/${fileId}`);
      }
    }).catch(() => {
      if (active) setSource(`/api/storage/${fileId}`);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  if (failed) {
    return <div className="grid h-full place-items-center p-4 text-center text-xs leading-5 text-muted-foreground">预览暂时不可用，照片已保存；请重新上传或继续核对图注。</div>;
  }
  if (!source) {
    return <div className="grid h-full place-items-center text-xs text-muted-foreground">正在读取照片预览…</div>;
  }
  return <Image src={source} alt={alt} fill unoptimized className="object-contain" sizes="(max-width: 768px) 100vw, 360px" onError={() => setFailed(true)} />;
}

function PhotoGallery({ section, photos, findings, onChange, onRemove }: {
  section: ReportPhotoSection;
  photos: CoursePhoto[];
  findings: string[];
  onChange: (id: string, patch: Partial<CoursePhoto>) => void;
  onRemove: (id: string) => void;
}) {
  const chapter = section === 'implementation' ? '第三章' : '第四章';
  if (!photos.length) {
    return <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {section === 'implementation' ? '没有现场照片也可以提交报告。' : '尚未上传补充照片，不影响本章图表使用。'}
    </div>;
  }
  return <div className="grid gap-4 sm:grid-cols-2">
    {photos.map((photo, index) => {
      const label = `${chapter}第${index + 1}张照片`;
      const findingOptions = Array.from(new Set([photo.finding, ...findings].filter(Boolean)));
      return <article key={photo.id} className="overflow-hidden rounded-lg border border-border bg-paper-warm/30">
        <div className="relative aspect-[16/9] bg-muted">
          <StoredPhotoImage fileId={photo.fileId} alt={`${label}预览`} />
        </div>
        <div className="space-y-3 p-3">
          <Input aria-label={`${label}名称`} value={photo.name} onChange={event => onChange(photo.id, { name: event.target.value })} className={inputClass} placeholder="照片名称（必填，单行）" maxLength={120} />
          <div className="grid gap-2 sm:grid-cols-2">
            <Input type="date" aria-label={`${label}日期`} value={photo.date} onChange={event => onChange(photo.id, { date: event.target.value })} className={inputClass} />
            <Input aria-label={`${label}地点`} value={photo.location} onChange={event => onChange(photo.id, { location: event.target.value })} className={inputClass} placeholder="拍摄地点（必填）" maxLength={120} />
          </div>
          {section === 'results' && <select aria-label={`${label}对应发现`} value={photo.finding} onChange={event => onChange(photo.id, { finding: event.target.value })} className={inputClass}>
            <option value="">请选择这张照片对应的发现</option>
            {findingOptions.map(finding => <option key={finding} value={finding}>{finding}</option>)}
          </select>}
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>{photo.width && photo.height ? `${photo.width} × ${photo.height} 像素` : '旧照片将在导出时读取尺寸'}</span>
            <Button type="button" variant="ghost" size="icon-sm" onClick={() => onRemove(photo.id)} aria-label={`移除${label}`}><Trash2 /></Button>
          </div>
        </div>
      </article>;
    })}
  </div>;
}

export function ReportMediaSections({ mediaSection, photos, charts, findings, uploading, uploadError, onUpload, onPhotoChange, onPhotoRemove, onChartsChange }: ReportMediaSectionsProps) {
  const implementationInput = useRef<HTMLInputElement>(null);
  const resultsInput = useRef<HTMLInputElement>(null);
  const implementationPhotos = photos.filter(photo => photo.section === 'implementation');
  const resultPhotos = photos.filter(photo => photo.section === 'results');

  function chooseFile(section: ReportPhotoSection, event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void onUpload(section, file);
  }

  function updateChart(id: string, patch: Partial<CourseChart>) {
    onChartsChange(charts.map(chart => chart.id === id ? { ...chart, ...patch } : chart));
  }

  function addChart() {
    if (charts.length >= 3) return;
    onChartsChange([...charts, {
      id: makeId('chart'),
      title: '',
      kind: 'bar',
      data: [{ label: '', value: '' }, { label: '', value: '' }],
    }]);
  }

  return <>
    {mediaSection === 'implementation' && <section className="mt-8 border-t border-border pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-bold">第三章 · 现场照片（选填）</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">可上传现场照片或访谈笔记。每张照片的名称、日期和地点均须填写。支持 JPG、PNG、WebP，单张不超过 20MB，短边至少 800 像素。全篇正文照片至多 6 张，超出自动进入附录。</p>
        </div>
        <Button type="button" variant="outline" onClick={() => implementationInput.current?.click()} disabled={uploading !== null}><ImagePlus />{uploading === 'implementation' ? '正在上传…' : '上传第三章照片'}</Button>
        <input ref={implementationInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={event => chooseFile('implementation', event)} />
      </div>
      <p className="mb-3 text-xs text-muted-foreground">已上传 {implementationPhotos.length} 张</p>
      {uploadError && <p role="alert" className="mb-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm leading-6 text-destructive">{uploadError}</p>}
      <PhotoGallery section="implementation" photos={implementationPhotos} findings={findings} onChange={onPhotoChange} onRemove={onPhotoRemove} />
    </section>}

    {mediaSection === 'results' && <section className="mt-8 border-t border-border pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-bold">第四章 · 补充照片与数据图表（可选）</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">最多 2 张补充照片和 3 个数据图表。照片支持 JPG、PNG、WebP，单张不超过 20MB，并需要关联对应发现；图表只填写数据，导出时由系统按统一样式绘制，不上传 Excel 图表截图。</p>
        </div>
        <Button type="button" variant="outline" onClick={() => resultsInput.current?.click()} disabled={uploading !== null || resultPhotos.length >= 2}><ImagePlus />{uploading === 'results' ? '正在上传…' : `上传第四章照片（${resultPhotos.length}/2）`}</Button>
        <input ref={resultsInput} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" className="hidden" onChange={event => chooseFile('results', event)} />
      </div>
      {uploadError && <p role="alert" className="mb-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm leading-6 text-destructive">{uploadError}</p>}
      <PhotoGallery section="results" photos={resultPhotos} findings={findings} onChange={onPhotoChange} onRemove={onPhotoRemove} />

      <div className="mt-6 border-t border-border/70 pt-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div><h4 className="flex items-center gap-2 font-serif text-xl font-bold"><BarChart3 />数据图表（{charts.length}/3）</h4><p className="mt-1 text-xs text-muted-foreground">支持柱状图和饼图；数据标签与数值将出现在系统生成的图片中。</p></div>
          <Button type="button" variant="outline" size="sm" onClick={addChart} disabled={charts.length >= 3}><Plus />添加图表</Button>
        </div>
        <div className="space-y-4">{charts.map((chart, chartIndex) => <article key={chart.id} className="rounded-lg border border-primary/25 bg-primary/5 p-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_160px_auto]">
            <Input aria-label={`第${chartIndex + 1}个图表标题`} value={chart.title} onChange={event => updateChart(chart.id, { title: event.target.value })} className={inputClass} placeholder="图表标题（必填）" maxLength={120} />
            <select aria-label={`第${chartIndex + 1}个图表类型`} value={chart.kind} onChange={event => updateChart(chart.id, { kind: event.target.value === 'pie' ? 'pie' : 'bar' })} className={inputClass}><option value="bar">柱状图</option><option value="pie">饼图</option></select>
            <Button type="button" variant="ghost" size="icon" aria-label={`删除第${chartIndex + 1}个图表`} onClick={() => onChartsChange(charts.filter(item => item.id !== chart.id))}><Trash2 /></Button>
          </div>
          <div className="mt-3 space-y-2">{chart.data.map((datum, datumIndex) => <div key={datumIndex} className="grid grid-cols-[minmax(0,1fr)_130px_auto] gap-2">
            <Input aria-label={`第${chartIndex + 1}个图表第${datumIndex + 1}行标签`} value={datum.label} onChange={event => updateChart(chart.id, { data: chart.data.map((item, index) => index === datumIndex ? { ...item, label: event.target.value } : item) })} className={inputClass} placeholder="数据标签，如：校内食堂" maxLength={60} />
            <Input type="number" min="0" step="any" aria-label={`第${chartIndex + 1}个图表第${datumIndex + 1}行数值`} value={datum.value} onChange={event => updateChart(chart.id, { data: chart.data.map((item, index) => index === datumIndex ? { ...item, value: event.target.value } : item) })} className={inputClass} placeholder="数值" />
            <Button type="button" variant="ghost" size="icon" aria-label={`删除第${chartIndex + 1}个图表第${datumIndex + 1}行数据`} onClick={() => updateChart(chart.id, { data: chart.data.filter((_, index) => index !== datumIndex) })}><Trash2 /></Button>
          </div>)}</div>
          <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => updateChart(chart.id, { data: [...chart.data, { label: '', value: '' }] })} disabled={chart.data.length >= 30}><Plus />添加数据行</Button>
        </article>)}</div>
      </div>
    </section>}
  </>;
}
