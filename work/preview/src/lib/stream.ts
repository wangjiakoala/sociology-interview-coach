export interface CoachRequest {
  mode: 'chat' | 'question' | 'outline' | 'topic' | 'report' | 'evaluation';
  input?: Record<string, unknown>;
  messages?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

interface StreamEvent {
  type?: string;
  content?: string;
  error?: string;
}

export async function streamCoach(
  payload: CoachRequest,
  onDelta: (fullText: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch('/api/coach', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(result?.error || '模型服务暂时不可用，请稍后重试。');
  }
  if (!response.body) throw new Error('当前浏览器无法读取流式回复。');

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';
  let streamError = '';

  const processBlock = (block: string) => {
    const data = block.split('\n')
      .filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).trim())
      .join('');
    if (!data) return;
    const event = JSON.parse(data) as StreamEvent;
    if (event.type === 'delta' && event.content) {
      fullText += event.content;
      onDelta(fullText);
    }
    if (event.type === 'error') streamError = event.error || '模型回复中断，请重试。';
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value ?? new Uint8Array(), { stream: !done });
    const blocks = buffer.split('\n\n');
    buffer = blocks.pop() ?? '';
    blocks.forEach(processBlock);
    if (done) break;
  }
  if (buffer.trim()) processBlock(buffer);
  if (streamError) throw new Error(streamError);
  if (!fullText.trim()) throw new Error('模型没有返回文字，请调整材料后重试。');
  return fullText;
}

export async function downloadPost(url: string, body: unknown, filename: string): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(result?.error || '文件生成失败，请稍后重试。');
  }
  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
