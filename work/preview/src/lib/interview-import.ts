import {
  DOMParser,
  type Element as XMLElement,
  type Node as XMLNode,
} from '@xmldom/xmldom';
import PizZip from 'pizzip';

const WORD_NAMESPACE = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

export interface ImportedInterviewRow {
  number: string;
  question: string;
  quote: string;
  follow: string;
}

export interface ImportedInterviewRecord {
  respondent: string;
  interviewNumber: string;
  identity: string;
  age: string;
  date: string;
  location: string;
  method: string;
  recording: '是' | '否';
  recordingConsent: '是' | '否';
  interviewer: string;
  purposeConsent: boolean;
  anonymousConsent: boolean;
  withdrawConsent: boolean;
  consent: boolean;
  observation: string;
  verify: string;
  recontact: string;
  rows: ImportedInterviewRow[];
}

function directChildren(parent: XMLNode, localName: string): XMLElement[] {
  return Array.from(parent.childNodes).filter(
    (node): node is XMLElement => node.nodeType === 1 && (node as XMLElement).localName === localName,
  );
}

function cellText(table: XMLElement, rowIndex: number, cellIndex: number): string {
  const row = directChildren(table, 'tr')[rowIndex];
  const cell = row ? directChildren(row, 'tc')[cellIndex] : undefined;
  if (!cell) return '';
  const paragraphs = directChildren(cell, 'p');
  const sources = paragraphs.length ? paragraphs : [cell];
  return sources
    .map(paragraph => Array.from(paragraph.getElementsByTagNameNS(WORD_NAMESPACE, 't'))
      .map(node => node.textContent ?? '')
      .join(''))
    .join('\n')
    .trim();
}

function isChecked(text: string, option: string): boolean {
  const escaped = option.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`[■☑▣✓√]\\s*${escaped}`).test(text);
}

function parseIdentity(value: string): { identity: string; age: string } {
  const ageMatch = value.match(/(?:^|；)\s*年龄段：([^；]+)/);
  return {
    identity: value.replace(/(?:^|；)\s*年龄段：[^；]+/, '').replace(/^；|；$/g, '').trim(),
    age: ageMatch?.[1]?.trim() ?? '',
  };
}

/**
 * 仅当 DOCX 与客户访谈母版的四表结构一致时返回结构化内容。
 * 其他普通 Word 仍由调用方走纯文本问答导入，不影响旧流程。
 */
export function parseInterviewTemplate(buffer: Buffer): ImportedInterviewRecord | null {
  const archive = new PizZip(buffer);
  const entry = archive.file('word/document.xml');
  if (!entry) return null;
  const document = new DOMParser().parseFromString(entry.asText(), 'application/xml');
  const tables = Array.from(document.getElementsByTagNameNS(WORD_NAMESPACE, 'tbl'));
  if (
    tables.length !== 4
    || directChildren(tables[0], 'tr').length !== 9
    || ![5, 6].includes(directChildren(tables[1], 'tr').length)
    || directChildren(tables[2], 'tr').length < 2
    || directChildren(tables[3], 'tr').length !== 4
  ) return null;

  const methodText = cellText(tables[0], 6, 1);
  const recording = isChecked(cellText(tables[0], 7, 1), '是') ? '是' : '否';
  const recordingConsent = isChecked(cellText(tables[1], 3, 1), '是') ? '是' : '否';
  const purposeConsent = isChecked(cellText(tables[1], 1, 1), '是');
  const anonymousConsent = isChecked(cellText(tables[1], 2, 1), '是');
  const withdrawConsent = isChecked(cellText(tables[1], 4, 1), '是');
  const { identity, age } = parseIdentity(cellText(tables[0], 3, 1));

  return {
    respondent: cellText(tables[0], 1, 1),
    interviewNumber: cellText(tables[0], 2, 1),
    identity,
    age,
    date: cellText(tables[0], 4, 1),
    location: cellText(tables[0], 5, 1),
    method: isChecked(methodText, '电话') ? '电话' : isChecked(methodText, '线上') ? '视频' : '面对面',
    recording,
    recordingConsent,
    interviewer: cellText(tables[0], 8, 1),
    purposeConsent,
    anonymousConsent,
    withdrawConsent,
    consent: directChildren(tables[1], 'tr').length === 6 && isChecked(cellText(tables[1], 5, 1), '是') && purposeConsent && anonymousConsent && withdrawConsent && (recording === '否' || recordingConsent === '是'),
    observation: cellText(tables[3], 1, 1),
    verify: cellText(tables[3], 2, 1),
    recontact: cellText(tables[3], 3, 1),
    rows: Array.from({ length: directChildren(tables[2], 'tr').length - 1 }, (_, index) => ({
      number: String(index + 1),
      question: cellText(tables[2], index + 1, 1),
      quote: cellText(tables[2], index + 1, 2),
      follow: cellText(tables[2], index + 1, 3),
    })),
  };
}
