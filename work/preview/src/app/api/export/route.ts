import {current,denied} from '@/lib/accounts'
import { NextResponse } from 'next/server';
import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { restoreState, type CourseState } from '@/lib/course';
import { fillInterviewRecordTemplate } from '@/lib/interview-template';
import { fillSocialReportTemplate, getSocialReportTemplate } from '@/lib/social-report-template';

export const runtime = 'nodejs';
export const maxDuration = 120;

function cell(text: string, bold = false) {
  return new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: text || ' ', bold, font: 'SimSun', size: 21 })] })] });
}

function title(text: string) {
  return new Paragraph({ heading: HeadingLevel.TITLE, alignment: 'center', children: [new TextRun({ text, bold: true, font: 'SimHei', size: 36 })] });
}

function heading(text: string) {
  return new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 280, after: 140 }, children: [new TextRun({ text, bold: true, font: 'SimHei', size: 28 })] });
}

function body(text: string) {
  const lines = (text || '（待填写）').split(/\r?\n/);
  return lines.map(line => new Paragraph({ spacing: { after: 100, line: 360 }, children: [new TextRun({ text: line || ' ', font: 'SimSun', size: 22 })] }));
}

function evidenceDocument(state: CourseState) {
  const children: Array<Paragraph | Table> = [title(`${state.topic || '社会学访谈'}——已确认原话索引`)];
  const grouped = new Map<string, typeof state.records>();
  state.records.forEach(record => grouped.set(record.sourceKey, [...(grouped.get(record.sourceKey) ?? []), record]));
  grouped.forEach((records, key) => {
    const first = records[0];
    children.push(heading(`${first.respondent}（${first.sourceName}）`));
    children.push(...body(`访谈日期：${first.date}\n地点：${first.location}\n方式：${first.method}\n访谈者：${first.interviewer}`));
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
      new TableRow({ tableHeader: true, children: [cell('引文编号', true), cell('对应问题', true), cell('已确认原话', true), cell('追问与备注', true)] }),
      ...records.map(record => new TableRow({ children: [cell(record.citation), cell(record.question), cell(record.quote), cell(record.follow)] })),
    ] }));
    if (!key) return;
  });
  return new Document({ sections: [{ children }] });
}

export async function POST(request: Request) {
  if(!await current())return denied()
  try {
    const payload = await request.json() as { kind?: string; state?: unknown; sourceKey?: string };
    if (!['report', 'report-template', 'record', 'evidence'].includes(payload.kind ?? '')) {
      return NextResponse.json({ error: '不支持的导出类型。' }, { status: 400 });
    }
    const state = restoreState(payload.state);
    let buffer: Buffer;
    let filename: string;
    if (payload.kind === 'report') {
      buffer = await fillSocialReportTemplate(state);
      filename = 'fieldwork-report.docx';
    } else if (payload.kind === 'report-template') {
      buffer = getSocialReportTemplate();
      filename = 'social-report-template.docx';
    } else if (payload.kind === 'record') {
      buffer = fillInterviewRecordTemplate(state, payload.sourceKey);
      filename = 'interview-record.docx';
    } else {
      buffer = await Packer.toBuffer(evidenceDocument(state));
      filename = 'evidence-index.docx';
    }
    return new Response(new Uint8Array(buffer), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'Content-Disposition': `attachment; filename="${filename}"` } });
  } catch (error) {
    console.error('[export] document generation failed', error);
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Word 生成失败，请减少超大图片后重试。' }, { status: 500 });
  }
}
