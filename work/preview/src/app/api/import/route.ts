import {current,denied} from '@/lib/accounts'
import { NextResponse } from 'next/server';
import mammoth from 'mammoth';
import { parseInterviewTemplate } from '@/lib/interview-import';

export const runtime = 'nodejs';
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

export async function POST(request: Request) {
  if(!await current())return denied()
  try {
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: '请选择 Word 访谈记录。' }, { status: 400 });
    }
    if (file.size > MAX_DOCUMENT_SIZE) {
      return NextResponse.json({ error: 'Word 文件不能超过 10MB。' }, { status: 413 });
    }
    if (!file.name.toLowerCase().endsWith('.docx')) {
      return NextResponse.json({ error: '请上传 .docx 格式文件；旧版 .doc 请先另存为 .docx。' }, { status: 415 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const interview = parseInterviewTemplate(buffer);
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value.trim();
    if (!text) return NextResponse.json({ error: '没有从文档中读到文字，请检查文件内容。' }, { status: 422 });
    return NextResponse.json({ text: text.slice(0, 120_000), name: file.name, interview });
  } catch (error) {
    console.error('[import] docx parsing failed', error);
    return NextResponse.json({ error: 'Word 读取失败，请确认文件未加密且格式完整。' }, { status: 422 });
  }
}
