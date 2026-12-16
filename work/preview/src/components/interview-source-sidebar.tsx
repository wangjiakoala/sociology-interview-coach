'use client';

import { FilePlus2, Files, Plus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { InterviewSource } from '@/lib/course';

export function InterviewSourceSidebar({ sources, activeKey, importing, onSelect, onNew, onUpload }: {
  sources: InterviewSource[];
  activeKey: string;
  importing: boolean;
  onSelect: (key: string) => void;
  onNew: () => void;
  onUpload: () => void;
}) {
  const savedCount = sources.filter(item => Boolean(item.savedAt)).length;

  return (
    <aside className="h-fit overflow-hidden rounded-lg border border-border/80 bg-paper-warm/25 lg:sticky lg:top-4" aria-label="已保存访谈表单">
      <div className="border-b border-border/70 bg-paper-warm/45 px-4 py-3">
        <div className="flex items-center gap-2">
          <Files className="size-4 text-primary" aria-hidden="true" />
          <h3 className="font-serif text-lg font-bold">访谈表单</h3>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">已保存 {savedCount} 份 · 共 {sources.length} 份</p>
      </div>

      <div className="max-h-[520px] space-y-2 overflow-y-auto p-3">
        {sources.map((item, index) => {
          const active = item.key === activeKey;
          return (
            <button
              type="button"
              key={item.key}
              onClick={() => onSelect(item.key)}
              aria-current={active ? 'page' : undefined}
              className={`w-full rounded-md border p-3 text-left transition-colors ${active ? 'border-primary bg-primary/10' : 'border-border/70 bg-card hover:border-primary/45'}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-muted-foreground">记录 {index + 1}</span>
                <span className={`text-xs font-semibold ${item.savedAt ? 'text-primary' : 'text-accent'}`}>{item.savedAt ? '已保存' : '编辑中'}</span>
              </span>
              <span className="mt-2 block font-serif text-base font-bold">{item.respondent || '未填受访者代号'}</span>
              <span className="mt-1 block truncate text-xs text-muted-foreground">{item.interviewNumber || '未填访谈编号'}</span>
              {item.date && <span className="mt-1 block truncate text-xs text-muted-foreground">{item.date}</span>}
            </button>
          );
        })}
      </div>

      <div className="space-y-2 border-t border-border/70 p-3">
        <Button className="w-full" size="sm" onClick={onUpload} disabled={importing}>
          <Upload />{importing ? '正在读取…' : '上传新访谈表单'}
        </Button>
        <Button className="w-full" variant="outline" size="sm" onClick={onNew} disabled={importing}>
          <Plus />新建空白表单
        </Button>
        <p className="flex gap-2 pt-1 text-xs leading-5 text-muted-foreground">
          <FilePlus2 className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          上传新表单会创建独立记录，不覆盖当前内容。
        </p>
      </div>
    </aside>
  );
}
