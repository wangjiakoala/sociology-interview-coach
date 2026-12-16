import {
  DOMParser,
  XMLSerializer,
  type Document as XMLDocument,
  type Element as XMLElement,
  type Node as XMLNode,
} from '@xmldom/xmldom';
import PizZip from 'pizzip';
import type { CourseState, InterviewSource } from '@/lib/course';
import { INTERVIEW_TEMPLATE_BASE64 } from '@/lib/interview-template-binary';

const WORD_NAMESPACE = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

function directChildren(parent: XMLNode, localName: string): XMLElement[] {
  return Array.from(parent.childNodes).filter(
    (node): node is XMLElement => node.nodeType === 1 && (node as XMLElement).localName === localName,
  );
}

function tableCell(table: XMLElement, rowIndex: number, cellIndex: number): XMLElement {
  const row = directChildren(table, 'tr')[rowIndex];
  const cell = row ? directChildren(row, 'tc')[cellIndex] : undefined;
  if (!cell) throw new Error(`访谈母版缺少单元格：${rowIndex + 1}/${cellIndex + 1}`);
  return cell;
}

function writeCell(document: XMLDocument, cell: XMLElement, value: string): void {
  const text = value.trim();
  if (!text) return;

  const paragraphs = directChildren(cell, 'p');
  const paragraph = paragraphs[0] ?? document.createElementNS(WORD_NAMESPACE, 'w:p');
  if (!paragraphs.length) cell.appendChild(paragraph);

  for (const child of Array.from(paragraph.childNodes)) {
    if (child.nodeType === 1 && (child as XMLElement).localName === 'pPr') continue;
    paragraph.removeChild(child);
  }
  for (const extraParagraph of paragraphs.slice(1)) cell.removeChild(extraParagraph);

  const run = document.createElementNS(WORD_NAMESPACE, 'w:r');
  const textNode = document.createElementNS(WORD_NAMESPACE, 'w:t');
  textNode.appendChild(document.createTextNode(text.replace(/\r?\n/g, ' ')));
  run.appendChild(textNode);
  paragraph.appendChild(run);
}

function choiceText(options: readonly string[], selected: string): string {
  return options.map(option => `${option === selected ? '■' : '□'} ${option}`).join('　　');
}

function fillSourceCells(document: XMLDocument, tables: XMLElement[], source: InterviewSource): void {
  const identity = [source.identity, source.age ? `年龄段：${source.age}` : '']
    .filter(Boolean)
    .join('；');
  const method = source.method === '面对面' ? '面谈' : source.method === '电话' ? '电话' : '线上';
  const basicFields = [
    source.respondent,
    source.interviewNumber,
    identity,
    source.date,
    source.location,
    choiceText(['面谈', '线上', '电话'], method),
    choiceText(['是', '否'], source.recording),
    source.interviewer,
  ];
  basicFields.forEach((value, index) => {
    writeCell(document, tableCell(tables[0], index + 1, 1), value);
  });

  const consentFields = [
    source.purposeConsent ? '■ 是' : '□ 是',
    source.anonymousConsent ? '■ 是' : '□ 是',
    choiceText(['是', '否'], source.recordingConsent),
    source.withdrawConsent ? '■ 是' : '□ 是',
  ];
  consentFields.forEach((value, index) => {
    writeCell(document, tableCell(tables[1], index + 1, 1), value);
  });

  source.rows.forEach((row, index) => {
    writeCell(document, tableCell(tables[2], index + 1, 1), row.question);
    writeCell(document, tableCell(tables[2], index + 1, 2), row.quote);
    writeCell(document, tableCell(tables[2], index + 1, 3), row.follow);
  });

  writeCell(document, tableCell(tables[3], 1, 1), source.observation);
  writeCell(document, tableCell(tables[3], 2, 1), source.verify);
  writeCell(document, tableCell(tables[3], 3, 1), source.recontact);
}

/**
 * 以客户提供的 DOCX 为母版，仅填充指定单元格。
 * 传入 sourceKey 时导出该份实际访谈；未传时保留提纲阶段的空白记录表导出。
 */
export function fillInterviewRecordTemplate(state: CourseState, sourceKey?: string): Buffer {
  const template = Buffer.from(INTERVIEW_TEMPLATE_BASE64, 'base64');
  const archive = new PizZip(template);
  const documentEntry = archive.file('word/document.xml');
  if (!documentEntry) throw new Error('访谈母版缺少 document.xml');

  const document = new DOMParser().parseFromString(documentEntry.asText(), 'application/xml');
  const tables = Array.from(document.getElementsByTagNameNS(WORD_NAMESPACE, 'tbl'));
  if (tables.length !== 4 || directChildren(tables[2], 'tr').length !== 11) {
    throw new Error('访谈母版结构与客户提供文件不一致');
  }

  const source = sourceKey ? state.sources.find(item => item.key === sourceKey) : undefined;
  if (sourceKey && !source) throw new Error('找不到要导出的访谈记录，请刷新后重试。');

  // Clone the blank row before filling any responses. Word paginates the table.
  const grid = directChildren(tables[2], 'tr');
  const count = source?.rows.length ?? state.questions.length;
  for (let i = grid.length - 1; i < count; i++) {
    const row = grid[grid.length - 1].cloneNode(true) as XMLElement;
    tables[2].appendChild(row);
    writeCell(document, directChildren(row, 'tc')[0], String(i + 1));
  }
  tables[1].appendChild(directChildren(tables[1], 'tr')[4].cloneNode(true));
  writeCell(document, tableCell(tables[1], 5, 0), '受访者自愿同意参加访谈');
  writeCell(document, tableCell(tables[1], 5, 1), source?.consent ? '■ 是' : '□ 是');
  writeCell(document, tableCell(tables[0], 8, 0), '访谈人代号*');
  if (source) {
    const code = source.interviewer.trim();
    fillSourceCells(document, tables, { ...source, interviewer: [state.cover.name.trim(), state.cover.number.trim()].includes(code) ? '' : code });
  } else {
    writeCell(document, tableCell(tables[0], 5, 1), state.venue);
    const questions = state.questions;
    questions.forEach((question, index) => {
      writeCell(document, tableCell(tables[2], index + 1, 1), question);
    });
  }

  archive.file('word/document.xml', new XMLSerializer().serializeToString(document));
  return archive.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}
