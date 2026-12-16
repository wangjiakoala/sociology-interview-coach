'use client';

import { useEffect, useRef, useState } from 'react';
import { Bot, LoaderCircle, RotateCcw, Send, Sparkles, Square, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
  contextForCoach,
  makeId,
  MODEL_LABEL,
  STAGES,
  type CourseState,
} from '@/lib/course';
import { streamCoach } from '@/lib/stream';
import type { StateUpdater } from '@/lib/store';
import { cn } from '@/lib/utils';

const suggestions = [
  ['怎样把题目收窄？', '帮我检查研究问题是否适合访谈', '访谈伦理要注意什么？'],
  ['这道题是不是诱导提问？', '怎样从经历追问原因？', '帮我检查一题多问'],
  ['怎样安排提问顺序？', '访谈时如何自然追问？', '记录表要写多详细？'],
  ['怎样整理逐字原话？', '如何给材料去标识化？', '哪些内容可以作为引文？'],
  ['怎样从原话归纳主题？', '如何写调查边界？', '帮我检查引用是否可追溯'],
  ['这份学习评价依据了哪些材料？', '哪个维度最值得优先改进？', 'AI 评价和教师成绩有什么关系？'],
];

export function Assistant({ open, onOpenChange, state, update, step }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  state: CourseState;
  update: (updater: StateUpdater) => void;
  step: number;
}) {
  const stage = STAGES[step] ?? STAGES[0];
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [state.chat.length, streamingText, open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const userMessage = {
      id: makeId('chat'), role: 'user' as const, content, createdAt: new Date().toISOString(),
    };
    const history = [...state.chat, userMessage].slice(-12);
    update(previous => ({ ...previous, chat: [...previous.chat, userMessage].slice(-40) }));
    setInput('');
    setBusy(true);
    setStreamingText('');
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const answer = await streamCoach({
        mode: 'chat',
        messages: history.map(message => ({ role: message.role, content: message.content })),
        input: { step: stage.name, course: contextForCoach(state) },
      }, setStreamingText, controller.signal);
      update(previous => ({
        ...previous,
        chat: [...previous.chat, {
          id: makeId('chat'), role: 'assistant' as const, content: answer, createdAt: new Date().toISOString(),
        }].slice(-40),
      }));
      setStreamingText('');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        toast.info('已停止本次回答');
      } else {
        toast.error(error instanceof Error ? error.message : '回复失败，请重试。');
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function clearHistory() {
    update({ chat: [] });
    setStreamingText('');
    toast.success('对话已清空，作业材料不受影响');
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          showCloseButton={false}
          className="fixed inset-x-2 bottom-2 top-auto left-auto flex max-h-[calc(100dvh-1rem)] w-auto max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-3xl border-border bg-card p-0 shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[430px]"
        >
          <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-foreground/10 text-primary-foreground"><Bot className="size-5" /></span>
              <div>
                <DialogTitle className="font-serif text-lg">田野访谈助教</DialogTitle>
                <DialogDescription className="flex items-center gap-1.5 text-[11px] text-primary-foreground/65">
                  <Sparkles className="size-3" />{MODEL_LABEL} · 流式回复
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon-sm" onClick={clearHistory} className="text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground" aria-label="清空对话"><RotateCcw /></Button>
              <Button variant="ghost" size="icon-sm" onClick={() => onOpenChange(false)} className="text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground" aria-label="关闭助教"><X /></Button>
            </div>
          </div>
          <div ref={scrollRef} className="min-h-48 flex-1 space-y-4 overflow-y-auto overscroll-contain bg-paper-warm/45 p-4">
            {!state.chat.length && !streamingText && (
              <div className="py-5 text-center">
                <span className="mx-auto mb-4 grid size-12 place-items-center rounded-lg bg-primary/10 text-primary"><Bot /></span>
                <h3 className="font-serif text-xl font-bold">现在正做到「{stage.short}」</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-muted-foreground">我会结合你当前填写的内容回答。不会替你编造访谈、原话或文献。</p>
              </div>
            )}
            {state.chat.map(message => (
              <div key={message.id} className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}>
                <div className={cn(
                  'max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm leading-6 break-words whitespace-pre-wrap',
                  message.role === 'user' ? 'rounded-br-xs bg-primary text-primary-foreground' : 'rounded-bl-xs border border-border/70 bg-card text-card-foreground shadow-xs',
                )}>{message.content}</div>
              </div>
            ))}
            {streamingText && (
              <div className="flex justify-start"><div className="max-w-[92%] rounded-lg rounded-bl-xs border border-border/70 bg-card px-3.5 py-2.5 text-sm leading-6 break-words whitespace-pre-wrap shadow-xs">{streamingText}<span className="ml-1 inline-block h-4 w-1 animate-pulse bg-primary align-middle" /></div></div>
            )}
            {busy && !streamingText && <div className="flex items-center gap-2 text-xs text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />助教正在结合当前材料思考…</div>}
          </div>
          <div className="border-t border-border bg-card p-3">
            <div className="scrollbar-none mb-2 flex gap-2 overflow-x-auto">
              {(suggestions[step] ?? []).map(suggestion => (
                <button key={suggestion} type="button" disabled={busy} onClick={() => send(suggestion)} className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs whitespace-nowrap text-primary transition-colors hover:bg-primary/10 disabled:opacity-50">{suggestion}</button>
              ))}
            </div>
            <div className="flex items-end gap-2">
              <Textarea
                value={input}
                onChange={event => setInput(event.target.value)}
                onKeyDown={event => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                placeholder="写下你的疑问，Enter 发送…"
                className="min-h-11 max-h-28 flex-1 resize-none bg-paper-warm/45 text-sm"
                maxLength={1600}
              />
              {busy ? (
                <Button size="icon" variant="outline" onClick={() => abortRef.current?.abort()} aria-label="停止回答"><Square /></Button>
              ) : (
                <Button size="icon" onClick={() => void send(input)} disabled={!input.trim()} aria-label="发送消息"><Send /></Button>
              )}
            </div>
            <p className="mt-2 text-center text-[10px] text-muted-foreground">AI 建议仅供学习参考，审核与成绩由教师决定</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
