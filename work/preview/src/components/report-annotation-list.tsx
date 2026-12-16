import { MessageSquareText, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatTime, type TeacherReportAnnotation } from '@/lib/course';

export function ReportAnnotationList({ annotations, onDelete }: {
  annotations: TeacherReportAnnotation[];
  onDelete?: (id: string) => void;
}) {
  if (!annotations.length) return null;
  return (
    <div className="mt-3 space-y-2" aria-label="教师标注修改">
      {annotations.map(annotation => (
        <aside key={annotation.id} className="rounded-md border-l-2 border-clay/60 bg-clay/5 p-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold text-clay"><MessageSquareText className="size-4" />教师标注修改</p>
            <div className="flex items-center gap-2">
              {annotation.createdAt && <time className="text-xs text-muted-foreground">{formatTime(annotation.createdAt)}</time>}
              {onDelete && <Button type="button" variant="ghost" size="icon-sm" aria-label="删除这条教师批注" onClick={() => onDelete(annotation.id)}><Trash2 /></Button>}
            </div>
          </div>
          {annotation.excerpt && <blockquote className="mt-2 border-l border-clay/30 pl-3 text-xs leading-6 whitespace-pre-wrap text-muted-foreground">原文：{annotation.excerpt}</blockquote>}
          <p className="mt-2 leading-6 whitespace-pre-wrap">{annotation.suggestion}</p>
        </aside>
      ))}
    </div>
  );
}
