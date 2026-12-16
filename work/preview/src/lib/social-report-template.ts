import {
  DOMParser,
  XMLSerializer,
  type Document as XMLDocument,
  type Element as XMLElement,
  type Node as XMLNode,
} from '@xmldom/xmldom';
import PizZip from 'pizzip';
import sharp from 'sharp';
import {
  AlignmentType,
  Bookmark,
  FileChild,
  HeadingLevel,
  ImageRun,
  InternalHyperlink,
  LeaderType,
  PageReference,
  PatchType,
  Paragraph,
  Tab,
  TableOfContents,
  TabStopType,
  TextRun,
  patchDocument,
  type IPatch,
  type TableRowsPatch,
} from 'docx';
import { readPhoto } from '@/lib/local-photos';
import { detectImageType, readImageSize } from '@/lib/image-metadata';
import {
  extractReportThemes,
  formatReportOutline,
  getReportDisplaySections,
  isReportChapterVisible,
  isReportSectionVisible,
  REPORT_SECTIONS,
  selectedRecords,
  type CourseChart,
  type CoursePhoto,
  type CourseState,
  type Evidence,
} from '@/lib/course';
import { SOCIAL_REPORT_TEMPLATE_BASE64 } from '@/lib/social-report-template-binary';

const WORD_NAMESPACE = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const THEME_HEADING = /^（[一二三四五六七八九十]+）\s*.+/;
const REPORT_SEMESTER = process.env.REPORT_SEMESTER?.trim() || '2027/春';

function hasAppendixContent(state: CourseState): boolean {
  return Boolean(
    state.report[10]?.trim()
    || state.photos.length > 6
    || state.reportCustomSections.some(section => section.chapter === '附录' && (section.title.trim() || section.text.trim())),
  );
}

function shouldExportSection(state: CourseState, key: string): boolean {
  if (!isReportSectionVisible(state, key)) return false;
  return key !== 'appendix' || hasAppendixContent(state);
}

function directChildren(parent: XMLNode, localName?: string): XMLElement[] {
  return Array.from(parent.childNodes).filter(
    (node): node is XMLElement => node.nodeType === 1 && (!localName || (node as XMLElement).tagName === `w:${localName}`),
  );
}

function nodeText(node: XMLNode): string {
  return Array.from(node.childNodes).map(child => {
    if (child.nodeType === 3) return child.nodeValue ?? '';
    return child.nodeType === 1 ? nodeText(child) : '';
  }).join('');
}

function setParagraphText(document: XMLDocument, paragraph: XMLElement, value: string): void {
  for (const child of Array.from(paragraph.childNodes)) {
    if (child.nodeType === 1 && (child as XMLElement).localName === 'pPr') continue;
    paragraph.removeChild(child);
  }
  const run = document.createElementNS(WORD_NAMESPACE, 'w:r');
  const text = document.createElementNS(WORD_NAMESPACE, 'w:t');
  text.appendChild(document.createTextNode(value));
  run.appendChild(text);
  paragraph.appendChild(run);
}

function createWordElement(document: XMLDocument, localName: string, attributes: Record<string, string> = {}, text?: string): XMLElement {
  const element = document.createElementNS(WORD_NAMESPACE, `w:${localName}`);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  if (text !== undefined) element.appendChild(document.createTextNode(text));
  return element;
}

function appendTextRun(document: XMLDocument, paragraph: XMLElement, value: string): void {
  const run = createWordElement(document, 'r');
  run.appendChild(createWordElement(document, 't', {}, value));
  paragraph.appendChild(run);
}

function configureHeaderAndFooter(archive: PizZip): void {
  const headerEntry = archive.file('word/header1.xml');
  const footerEntry = archive.file('word/footer1.xml');
  if (!headerEntry || !footerEntry) throw new Error('报告母版缺少页眉或页脚文件');

  const header = new DOMParser().parseFromString(headerEntry.asText(), 'application/xml');
  const headerParagraph = header.getElementsByTagName('w:p')[0];
  if (!headerParagraph) throw new Error('报告母版页眉缺少段落');
  for (const child of Array.from(headerParagraph.childNodes)) {
    if ((child as XMLElement).localName !== 'pPr') headerParagraph.removeChild(child);
  }
  appendTextRun(header, headerParagraph, '成都大学文学与新闻传播学院新闻与传播系');
  const tabRun = createWordElement(header, 'r');
  tabRun.appendChild(createWordElement(header, 'tab'));
  headerParagraph.appendChild(tabRun);
  appendTextRun(header, headerParagraph, `《社会学概论》课程作业（${REPORT_SEMESTER}）`);
  archive.file('word/header1.xml', new XMLSerializer().serializeToString(header));

  const footer = new DOMParser().parseFromString(footerEntry.asText(), 'application/xml');
  const footerParagraph = footer.getElementsByTagName('w:p')[0];
  if (!footerParagraph) throw new Error('报告母版页脚缺少段落');
  for (const child of Array.from(footerParagraph.childNodes)) {
    if ((child as XMLElement).localName !== 'pPr') footerParagraph.removeChild(child);
  }
  const beginRun = createWordElement(footer, 'r');
  beginRun.appendChild(createWordElement(footer, 'fldChar', { 'w:fldCharType': 'begin' }));
  footerParagraph.appendChild(beginRun);
  const instructionRun = createWordElement(footer, 'r');
  const instruction = createWordElement(footer, 'instrText', { 'xml:space': 'preserve' }, ' PAGE ');
  instructionRun.appendChild(instruction);
  footerParagraph.appendChild(instructionRun);
  const separateRun = createWordElement(footer, 'r');
  separateRun.appendChild(createWordElement(footer, 'fldChar', { 'w:fldCharType': 'separate' }));
  footerParagraph.appendChild(separateRun);
  appendTextRun(footer, footerParagraph, '1');
  const endRun = createWordElement(footer, 'r');
  endRun.appendChild(createWordElement(footer, 'fldChar', { 'w:fldCharType': 'end' }));
  footerParagraph.appendChild(endRun);
  archive.file('word/footer1.xml', new XMLSerializer().serializeToString(footer));
}

function addParagraphBookmark(document: XMLDocument, paragraph: XMLElement, name: string, numericId: number): void {
  const start = document.createElementNS(WORD_NAMESPACE, 'w:bookmarkStart');
  start.setAttribute('w:id', String(numericId));
  start.setAttribute('w:name', name);
  const end = document.createElementNS(WORD_NAMESPACE, 'w:bookmarkEnd');
  end.setAttribute('w:id', String(numericId));
  paragraph.appendChild(start);
  paragraph.appendChild(end);
}

function enableAutomaticFieldUpdates(archive: PizZip): void {
  const entry = archive.file('word/settings.xml');
  if (!entry) throw new Error('报告母版缺少 settings.xml');
  const settings = new DOMParser().parseFromString(entry.asText(), 'application/xml');
  const root = settings.documentElement;
  if (!root) throw new Error('报告母版 settings.xml 缺少根节点');
  let update = settings.getElementsByTagName('w:updateFields')[0];
  if (!update) {
    update = settings.createElementNS(WORD_NAMESPACE, 'w:updateFields');
    root.appendChild(update);
  }
  update.setAttribute('w:val', 'true');
  archive.file('word/settings.xml', new XMLSerializer().serializeToString(settings));
}

function configureReportStyles(archive: PizZip): void {
  const entry = archive.file('word/styles.xml');
  if (!entry) throw new Error('报告母版缺少 styles.xml');
  const document = new DOMParser().parseFromString(entry.asText(), 'application/xml');
  const root = document.documentElement;
  if (!root) throw new Error('报告母版 styles.xml 缺少根节点');
  const definitions: Array<{ id: string; name: string; size: string; spacing: Record<string, string>; indent: Record<string, string>; centered?: boolean }> = [
    { id: 'ReportBody', name: '调查报告正文', size: '24', spacing: { 'w:before': '156', 'w:after': '156', 'w:line': '360', 'w:lineRule': 'auto' }, indent: { 'w:firstLine': '480' } },
    { id: 'ReportReference', name: '调查报告参考文献', size: '21', spacing: { 'w:before': '0', 'w:after': '0', 'w:line': '240', 'w:lineRule': 'auto' }, indent: { 'w:left': '420', 'w:hanging': '420' } },
    { id: 'ReportCaption', name: '调查报告图注', size: '21', spacing: { 'w:before': '0', 'w:after': '160', 'w:line': '240', 'w:lineRule': 'auto' }, indent: {}, centered: true },
  ];
  for (const definition of definitions) {
    const exists = Array.from(document.getElementsByTagName('w:style')).some(style => style.getAttribute('w:styleId') === definition.id);
    if (exists) continue;
    const style = createWordElement(document, 'style', { 'w:type': 'paragraph', 'w:customStyle': '1', 'w:styleId': definition.id });
    style.appendChild(createWordElement(document, 'name', { 'w:val': definition.name }));
    style.appendChild(createWordElement(document, 'basedOn', { 'w:val': 'Normal' }));
    style.appendChild(createWordElement(document, 'next', { 'w:val': 'Normal' }));
    style.appendChild(createWordElement(document, 'qFormat'));
    const paragraphProperties = createWordElement(document, 'pPr');
    paragraphProperties.appendChild(createWordElement(document, 'spacing', definition.spacing));
    if (Object.keys(definition.indent).length) paragraphProperties.appendChild(createWordElement(document, 'ind', definition.indent));
    if (definition.centered) paragraphProperties.appendChild(createWordElement(document, 'jc', { 'w:val': 'center' }));
    style.appendChild(paragraphProperties);
    const runProperties = createWordElement(document, 'rPr');
    runProperties.appendChild(createWordElement(document, 'rFonts', { 'w:ascii': 'Times New Roman', 'w:hAnsi': 'Times New Roman', 'w:eastAsia': '宋体' }));
    runProperties.appendChild(createWordElement(document, 'sz', { 'w:val': definition.size }));
    runProperties.appendChild(createWordElement(document, 'szCs', { 'w:val': definition.size }));
    style.appendChild(runProperties);
    root.appendChild(style);
  }
  archive.file('word/styles.xml', new XMLSerializer().serializeToString(document));
}

function setBorder(document: XMLDocument, parent: XMLElement, localName: string, value: string, size: string): void {
  let border = directChildren(parent, localName)[0];
  if (!border) {
    border = createWordElement(document, localName);
    parent.appendChild(border);
  }
  border.setAttribute('w:val', value);
  border.setAttribute('w:sz', size);
  border.setAttribute('w:space', '0');
  border.setAttribute('w:color', value === 'none' ? 'auto' : '000000');
}

function configureThreeLineTable(document: XMLDocument, table: XMLElement): void {
  const tableProperties = directChildren(table, 'tblPr')[0];
  if (!tableProperties) throw new Error('报告母版表格缺少 tblPr');
  let borders = directChildren(tableProperties, 'tblBorders')[0];
  if (!borders) {
    borders = createWordElement(document, 'tblBorders');
    tableProperties.appendChild(borders);
  }
  setBorder(document, borders, 'top', 'single', '12');
  setBorder(document, borders, 'bottom', 'single', '12');
  setBorder(document, borders, 'insideH', 'none', '0');
  setBorder(document, borders, 'insideV', 'none', '0');
  const headerRow = directChildren(table, 'tr')[0];
  for (const cell of directChildren(headerRow, 'tc')) {
    let cellProperties = directChildren(cell, 'tcPr')[0];
    if (!cellProperties) {
      cellProperties = createWordElement(document, 'tcPr');
      cell.insertBefore(cellProperties, cell.firstChild);
    }
    let cellBorders = directChildren(cellProperties, 'tcBorders')[0];
    if (!cellBorders) {
      cellBorders = createWordElement(document, 'tcBorders');
      cellProperties.appendChild(cellBorders);
    }
    setBorder(document, cellBorders, 'bottom', 'single', '6');
  }
}

function setCellPlaceholder(document: XMLDocument, table: XMLElement, rowIndex: number, cellIndex: number, key: string): void {
  const row = directChildren(table, 'tr')[rowIndex];
  const cell = row ? directChildren(row, 'tc')[cellIndex] : undefined;
  const paragraph = cell ? directChildren(cell, 'p')[0] : undefined;
  if (!paragraph) throw new Error(`报告母版缺少表格单元格：${rowIndex + 1}/${cellIndex + 1}`);
  setParagraphText(document, paragraph, `{{${key}}}`);
}

function keepOnlyTemplateRow(table: XMLElement): void {
  const rows = directChildren(table, 'tr');
  if (rows.length < 2) throw new Error('报告母版表格缺少数据行');
  for (const row of rows.slice(2)) table.removeChild(row);
}

const SECTION_LAYOUT = [
  { key: 'phenomenon', patch: 'phenomenon', heading: 16 },
  { key: 'research', patch: 'research', heading: 19 },
  { key: 'question', patch: 'question', heading: 22 },
  { key: 'method', patch: 'method', heading: 28 },
  { key: 'respondents', patch: 'respondentsText', heading: 31 },
  { key: 'outline', patch: 'outline', heading: 37 },
  { key: 'implementation', patch: 'implementation', heading: 40, chapterLevel: true },
  { key: 'results', patch: 'results', heading: 50, chapterLevel: true },
  { key: 'conclusion', patch: 'conclusion', heading: 61, chapterLevel: true },
  { key: 'references', patch: 'references', heading: 64, chapterLevel: true },
  { key: 'appendix', patch: 'appendix', heading: 68, chapterLevel: true },
] as const;

const CHAPTER_HEADING_BLOCKS: Record<string, number> = {
  '一、选题背景': 13,
  '二、调查设计': 25,
  '三、调查实施': 40,
  '四、调查结果': 50,
  '五、结论与讨论': 61,
};

const CUSTOM_INSERT_BEFORE: Record<string, number> = {
  '一、选题背景': 25,
  '二、调查设计': 40,
  '三、调查实施': 50,
  '四、调查结果': 61,
  '五、结论与讨论': 64,
  '参考文献': 68,
};

interface ReportTocEntry {
  id: string;
  title: string;
  level: 1 | 2;
  block?: number;
}

function reportThemeTitles(text: string): string[] {
  return text.split(/\r?\n/).map(line => line.trim()).filter(line => THEME_HEADING.test(line));
}

function getReportTocEntries(state: CourseState): ReportTocEntry[] {
  const entries: ReportTocEntry[] = [];
  const displaySections = getReportDisplaySections(state);
  const chapterBlocks = CHAPTER_HEADING_BLOCKS;
  const addCustom = (chapter: string) => {
    if (!isReportChapterVisible(state, chapter)) return;
    state.reportCustomSections.forEach((section, index) => {
      if (section.chapter !== chapter) return;
      entries.push({
        id: `report_custom_${index + 1}`,
        title: section.title.trim() || '未命名自定义小节',
        level: chapter === '参考文献' || chapter === '附录' ? 1 : 2,
      });
    });
  };

  for (const chapter of Object.keys(chapterBlocks)) {
    if (!isReportChapterVisible(state, chapter)) continue;
    entries.push({ id: `report_chapter_${chapterBlocks[chapter]}`, title: chapter, level: 1, block: chapterBlocks[chapter] });
    for (const layout of SECTION_LAYOUT) {
      if ('chapterLevel' in layout && layout.chapterLevel) continue;
      const definition = REPORT_SECTIONS.find(section => section.key === layout.key);
      const display = displaySections.find(section => section.key === layout.key);
      if (definition?.chapter !== chapter || !display) continue;
      entries.push({ id: `report_section_${layout.key}`, title: display.title, level: 2, block: layout.heading });
    }
    if (chapter === '四、调查结果' && isReportSectionVisible(state, 'results')) {
      reportThemeTitles(state.report[7] ?? '').forEach((title, index) => {
        entries.push({ id: `report_theme_${index + 1}`, title, level: 2 });
      });
    }
    addCustom(chapter);
  }

  if (isReportChapterVisible(state, '参考文献') && (isReportSectionVisible(state, 'references') || state.reportCustomSections.some(section => section.chapter === '参考文献'))) {
    entries.push({ id: 'report_section_references', title: '参考文献', level: 1, block: 64 });
    addCustom('参考文献');
  }
  if (shouldExportSection(state, 'appendix')) {
    entries.push({ id: 'report_section_appendix', title: '附录', level: 1, block: 68 });
    addCustom('附录');
  }
  return entries;
}

function reportTableOfContents(entries: ReportTocEntry[]): TableOfContents {
  const contentChildren = entries.map(entry => new Paragraph({
    style: `TOC${entry.level}`,
    tabStops: [{ type: TabStopType.RIGHT, position: 9000, leader: LeaderType.DOT }],
    children: [
      new InternalHyperlink({
        anchor: entry.id,
        children: [
          new TextRun({ text: entry.title, font: 'SimSun', size: 21 }),
          new TextRun({ children: [new Tab()] }),
        ],
      }),
      new PageReference(entry.id),
    ],
  }));
  return new TableOfContents('目录', {
    hyperlink: true,
    headingStyleRange: '1-2',
    beginDirty: true,
    contentChildren,
  });
}

function createPatchableTemplate(state: CourseState): Buffer {
  const archive = new PizZip(Buffer.from(SOCIAL_REPORT_TEMPLATE_BASE64, 'base64'));
  const entry = archive.file('word/document.xml');
  if (!entry) throw new Error('报告母版缺少 document.xml');
  const document = new DOMParser().parseFromString(entry.asText(), 'application/xml');
  const body = document.getElementsByTagName('w:body')[0];
  const blocks = body ? directChildren(body).filter(node => node.tagName === 'w:p' || node.tagName === 'w:tbl') : [];
  const tables = Array.from(document.getElementsByTagName('w:tbl'));
  if (!body || blocks.length !== 72 || tables.length !== 3 || !blocks[6] || nodeText(blocks[6]) !== '关于〔调查对象〕的调查报告') {
    throw new Error(`报告母版结构与老师提供文件不一致（块 ${blocks.length}，表格 ${tables.length}）`);
  }

  const placeholders = new Map<number, string>([
    [6, 'reportTitle'], [8, 'groupWork'], [11, 'tableOfContents'], [18, 'phenomenon'], [21, 'research'], [24, 'question'],
    [30, 'method'], [33, 'respondentsText'], [34, 'respondentCount'], [39, 'outline'], [43, 'implementation'],
    [44, 'photos'], [52, 'results'], [63, 'conclusion'], [65, 'references'], [71, 'appendix'],
  ]);
  const removals = [14, 15, 17, 20, 23, 26, 27, 29, 32, 38, 41, 42, 45, 46, 47, 48, 49, 51, 53, 54, 55, 58, 59, 60, 62, 66, 67, 69, 70];
  removals.forEach((blockIndex, index) => placeholders.set(blockIndex, `remove${index + 1}`));
  // 第四章图片与系统图表插入母版预留位置，不重绘原始模板。
  placeholders.set(59, 'resultFigures');
  const displaySections = getReportDisplaySections(state);
  for (const layout of SECTION_LAYOUT) {
    const definition = REPORT_SECTIONS.find(section => section.key === layout.key);
    const chapterHasCustom = definition && isReportChapterVisible(state, definition.chapter)
      && state.reportCustomSections.some(section => section.chapter === definition.chapter);
    const chapterLevel = 'chapterLevel' in layout && layout.chapterLevel;
    if (!shouldExportSection(state, layout.key) && !(chapterLevel && chapterHasCustom)) {
      placeholders.set(layout.heading, `hiddenHeading_${layout.key}`);
    }
    const displaySection = displaySections.find(section => section.key === layout.key);
    const heading = blocks[layout.heading];
    if (!chapterLevel && displaySection && nodeText(heading) !== displaySection.title) {
      setParagraphText(document, heading, displaySection.title);
    }
  }
  Object.entries(CHAPTER_HEADING_BLOCKS).forEach(([chapter, blockIndex]) => {
    if (!isReportChapterVisible(state, chapter)) placeholders.set(blockIndex, `hiddenChapter_${blockIndex}`);
  });
  const tocEntries = getReportTocEntries(state);
  tocEntries.forEach((entry, index) => {
    if (entry.block !== undefined && blocks[entry.block]) {
      addParagraphBookmark(document, blocks[entry.block], entry.id, 100 + index);
    }
  });
  placeholders.forEach((key, blockIndex) => {
    const block = blocks[blockIndex];
    if (!block || block.localName !== 'p') throw new Error(`报告母版第 ${blockIndex + 1} 个块不是段落`);
    setParagraphText(document, block, `{{${key}}}`);
  });

  // 删除带固定表格的小节时，同时移除其表题和表格，避免留下空表。
  if (!isReportSectionVisible(state, 'respondents')) {
    body.removeChild(blocks[35]);
    body.removeChild(blocks[36]);
  }
  if (!isReportSectionVisible(state, 'results')) {
    body.removeChild(blocks[56]);
    body.removeChild(blocks[57]);
  }

  // 新小节复用原母版的段落属性，只替换文字；原文件本身不被修改。
  state.reportCustomSections.forEach((section, index) => {
    if (!isReportChapterVisible(state, section.chapter)) return;
    const topLevel = section.chapter === '参考文献' || section.chapter === '附录';
    const style = topLevel
      ? { heading: section.chapter === '参考文献' ? 64 : 68, body: section.chapter === '参考文献' ? 65 : 71 }
      : { heading: 16, body: 18 };
    const heading = blocks[style.heading].cloneNode(true) as XMLElement;
    const content = blocks[style.body].cloneNode(true) as XMLElement;
    setParagraphText(document, heading, section.title.trim() || '未命名自定义小节');
    setParagraphText(document, content, `{{customSection${index + 1}}}`);
    addParagraphBookmark(document, heading, `report_custom_${index + 1}`, 300 + index);
    const reference = section.chapter === '附录'
      ? directChildren(body, 'sectPr')[0]
      : blocks[CUSTOM_INSERT_BEFORE[section.chapter]];
    if (!reference) throw new Error(`报告母版无法定位自定义章节：${section.chapter}`);
    body.insertBefore(heading, reference);
    body.insertBefore(content, reference);
  });

  const coverFields = ['major', 'name', 'className', 'number', 'date'];
  // 封面第二列保留母版冒号，学生信息写入右侧第三列。
  coverFields.forEach((key, index) => setCellPlaceholder(document, tables[0], index + 1, 2, key));

  keepOnlyTemplateRow(tables[1]);
  ['code', 'identity', 'age', 'method', 'date'].forEach((key, index) => {
    setCellPlaceholder(document, tables[1], 1, index, `respondents.${key}`);
  });
  keepOnlyTemplateRow(tables[2]);
  ['title', 'quote', 'respondent'].forEach((key, index) => {
    setCellPlaceholder(document, tables[2], 1, index, `themes.${key}`);
  });

  configureThreeLineTable(document, tables[1]);
  configureThreeLineTable(document, tables[2]);
  archive.file('word/document.xml', new XMLSerializer().serializeToString(document));
  configureReportStyles(archive);
  configureHeaderAndFooter(archive);
  enableAutomaticFieldUpdates(archive);
  return archive.generate({ type: 'nodebuffer', compression: 'DEFLATE' });
}

function textPatch(value: string): IPatch {
  return { type: PatchType.PARAGRAPH, children: [new TextRun(value || ' ')] };
}

function filePatch(children: readonly FileChild[]): IPatch {
  return { type: PatchType.DOCUMENT, children };
}

function bodyParagraphs(text: string): Paragraph[] {
  const lines = (text || '（待填写）').split(/\r?\n/);
  return lines.map(line => new Paragraph({
    style: 'ReportBody',
    children: [new TextRun({ text: line || ' ' })],
  }));
}

function resultParagraphs(text: string): Paragraph[] {
  let themeIndex = 0;
  return (text || '（待填写）').split(/\r?\n/).map(line => {
    if (THEME_HEADING.test(line.trim())) {
      themeIndex += 1;
      return new Paragraph({
        heading: HeadingLevel.HEADING_2,
        children: [new Bookmark({ id: `report_theme_${themeIndex}`, children: [new TextRun(line.trim())] })],
      });
    }
    return new Paragraph({
      style: 'ReportBody',
      children: [new TextRun({ text: line || ' ' })],
    });
  });
}

function referenceParagraphs(text: string): Paragraph[] {
  return (text || '（待填写）').split(/\r?\n/).filter(line => line.trim())
    .sort((left, right) => left.localeCompare(right, 'zh-CN', { sensitivity: 'base', numeric: true }))
    .map(line => new Paragraph({
      style: 'ReportReference',
      children: [new TextRun({ text: line.trim() })],
    }));
}

function uniqueRespondents(records: Evidence[]): Evidence[] {
  const respondents = new Map<string, Evidence>();
  for (const record of records) {
    if (!respondents.has(record.respondent)) respondents.set(record.respondent, record);
  }
  return Array.from(respondents.values());
}

function figureParagraphs(data: Buffer, type: 'png' | 'jpg', width: number, height: number, caption: string): Paragraph[] {
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 80 },
      children: [new ImageRun({ data, type, transformation: { width, height } })],
    }),
    new Paragraph({ style: 'ReportCaption', children: [new TextRun(caption)] }),
  ];
}

async function photoParagraphs(photos: CoursePhoto[], startIndex: number): Promise<Paragraph[]> {
  const paragraphs: Paragraph[] = [];
  for (const [localIndex, photo] of photos.entries()) {
    const data = await readPhoto(photo.fileId);
    const type = detectImageType(data);
    if (!type) throw new Error(`照片“${photo.name}”不是有效的 PNG 或 JPG 文件。`);
    const original = readImageSize(data, type);
    if (!original) throw new Error(`无法读取照片“${photo.name}”的尺寸。`);
    if (Math.min(original.width, original.height) < 800) throw new Error(`照片“${photo.name}”短边低于 800 像素，请重新上传清晰原图。`);
    if (!photo.name.trim() || !photo.date || !photo.location.trim()) throw new Error(`照片“${photo.name || '未命名'}”需完整填写名称、日期和地点。`);
    // 固定 380px 约 10 厘米，宽高只按比例计算，不裁切、不拉伸。
    const width = 380;
    const height = Math.max(1, Math.round(original.height * width / original.width));
    const figureIndex = startIndex + localIndex + 1;
    paragraphs.push(...figureParagraphs(data, type, width, height, `图${figureIndex}　${photo.name}（${photo.date}，${photo.location}）`));
  }
  return paragraphs;
}

const CHART_COLORS = ['#315c50', '#a3623a', '#7b8c65', '#c08a4c', '#647a86', '#936c76', '#81956f', '#b47b62'];

function escapeXml(value: string): string {
  return value.replace(/[<>&"']/g, character => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[character] ?? character);
}

function numericChartData(chart: CourseChart): Array<{ label: string; value: number }> {
  if (!chart.title.trim()) throw new Error('每个数据图表都需要填写标题。');
  const data = chart.data.map(datum => ({ label: datum.label.trim(), value: Number(datum.value) }));
  if (!data.length || data.some(datum => !datum.label || !Number.isFinite(datum.value) || datum.value < 0)) {
    throw new Error(`图表“${chart.title}”需要完整的数据标签和不小于 0 的数值。`);
  }
  if (data.every(datum => datum.value === 0)) throw new Error(`图表“${chart.title}”至少需要一行大于 0 的数值。`);
  return data;
}

function barChartSvg(chart: CourseChart): { svg: string; width: number; height: number } {
  const data = numericChartData(chart);
  const width = 1000;
  const height = Math.max(360, data.length * 82 + 100);
  const maximum = Math.max(...data.map(datum => datum.value), 1);
  const rows = data.map((datum, index) => {
    const y = 48 + index * 82;
    const barWidth = Math.max(1, Math.round(datum.value / maximum * 650));
    return `<text x="205" y="${y + 30}" text-anchor="end" font-size="27" fill="#26352f">${escapeXml(datum.label)}</text><rect x="235" y="${y}" width="${barWidth}" height="42" rx="3" fill="${CHART_COLORS[index % CHART_COLORS.length]}"/><text x="${245 + barWidth}" y="${y + 30}" font-size="25" fill="#26352f">${datum.value}</text>`;
  }).join('');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#ffffff"/>${rows}</svg>`, width, height };
}

function pieChartSvg(chart: CourseChart): { svg: string; width: number; height: number } {
  const data = numericChartData(chart);
  const total = data.reduce((sum, datum) => sum + datum.value, 0);
  let angle = -Math.PI / 2;
  const paths = data.map((datum, index) => {
    const slice = datum.value / total * Math.PI * 2;
    const start = angle;
    angle += slice;
    const end = angle;
    const x1 = 300 + Math.cos(start) * 210;
    const y1 = 290 + Math.sin(start) * 210;
    const x2 = 300 + Math.cos(end) * 210;
    const y2 = 290 + Math.sin(end) * 210;
    const largeArc = slice > Math.PI ? 1 : 0;
    const path = slice >= Math.PI * 2 - 0.0001
      ? `<circle cx="300" cy="290" r="210" fill="${CHART_COLORS[index % CHART_COLORS.length]}"/>`
      : `<path d="M300 290 L${x1} ${y1} A210 210 0 ${largeArc} 1 ${x2} ${y2} Z" fill="${CHART_COLORS[index % CHART_COLORS.length]}"/>`;
    const legendY = 90 + index * 62;
    return `${path}<rect x="590" y="${legendY - 24}" width="28" height="28" fill="${CHART_COLORS[index % CHART_COLORS.length]}"/><text x="635" y="${legendY}" font-size="25" fill="#26352f">${escapeXml(datum.label)}：${datum.value}</text>`;
  }).join('');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="590" viewBox="0 0 1000 590"><rect width="100%" height="100%" fill="#ffffff"/>${paths}</svg>`, width: 1000, height: 590 };
}

async function chartParagraphs(charts: CourseChart[], startIndex: number): Promise<Paragraph[]> {
  const paragraphs: Paragraph[] = [];
  for (const [index, chart] of charts.entries()) {
    const { svg, width: originalWidth, height: originalHeight } = chart.kind === 'pie' ? pieChartSvg(chart) : barChartSvg(chart);
    const data = await sharp(Buffer.from(svg), { density: 144 }).png().toBuffer();
    const width = 380;
    const height = Math.max(1, Math.round(originalHeight * width / originalWidth));
    paragraphs.push(...figureParagraphs(data, 'png', width, height, `图${startIndex + index + 1}　${chart.title.trim()}`));
  }
  return paragraphs;
}

export function getSocialReportTemplate(): Buffer {
  const archive = new PizZip(Buffer.from(SOCIAL_REPORT_TEMPLATE_BASE64, 'base64'));
  const document = new DOMParser().parseFromString(archive.file('word/document.xml')!.asText(), 'application/xml');
  for (const paragraph of Array.from(document.getElementsByTagName('w:p'))) {
    const texts = Array.from(paragraph.getElementsByTagName('w:t'));
    const text = texts.map(t => t.textContent).join('');
    let replacement = '';
    if (text.startsWith('本章至少附三张')) replacement = '现场照片选填，无照片可直接描述访谈过程。如提供，请填写实际拍摄日期、地点代号和名称。正文最多六张，其余放入附录。';
    if (text.startsWith('按主题分节，一个主题')) replacement = '按主题写出发现、过程和分析。可依据访谈过程归纳，直接引用须核对原话，编号和日期选填。';
    if (text.startsWith('有一条要守住')) replacement = '请确保直接引语能回查到访谈记录，附录选填。';
    if (text.startsWith('〔现场照片')) replacement = text.replace('〔现场照片','〔选填：现场照片');
    if (replacement) texts.forEach((t,i)=>{t.textContent=i===0?replacement:''});
  }
  archive.file('word/document.xml', new XMLSerializer().serializeToString(document));
  configureHeaderAndFooter(archive);
  enableAutomaticFieldUpdates(archive);
  return archive.generate({ type:'nodebuffer', compression:'DEFLATE' });
}

/** 使用老师提供的标准 DOCX 母版生成报告，不重新绘制封面、目录和固定表格。 */
export async function fillSocialReportTemplate(state: CourseState): Promise<Buffer> {
  const records = selectedRecords(state);
  const respondents = uniqueRespondents(records);
  const themes = extractReportThemes(state);
  const orderedPhotos = [
    ...state.photos.filter(photo => photo.section === 'implementation' && isReportChapterVisible(state, '三、调查实施')),
    ...state.photos.filter(photo => photo.section === 'results' && isReportChapterVisible(state, '四、调查结果')),
  ];
  const mainPhotos = orderedPhotos.slice(0, 6);
  const appendixPhotos = orderedPhotos.slice(6);
  const includeImplementation = shouldExportSection(state, 'implementation');
  const includeResults = shouldExportSection(state, 'results');
  const implementationPhotos = includeImplementation ? mainPhotos.filter(photo => photo.section === 'implementation') : [];
  const resultPhotos = includeResults ? mainPhotos.filter(photo => photo.section === 'results') : [];
  const charts = includeResults ? state.charts.slice(0, 3) : [];
  const photoBlocks = await photoParagraphs(implementationPhotos, 0);
  const resultPhotoBlocks = await photoParagraphs(resultPhotos, implementationPhotos.length);
  const chartBlocks = await chartParagraphs(charts, implementationPhotos.length + resultPhotos.length);
  const mainFigureCount = implementationPhotos.length + resultPhotos.length + charts.length;
  const extraPhotoBlocks = shouldExportSection(state, 'appendix') && appendixPhotos.length
    ? await photoParagraphs(appendixPhotos, mainFigureCount)
    : [];

  const patches: Record<string, IPatch | TableRowsPatch> = {
    reportTitle: textPatch(`关于${state.topic || '〔调查对象〕'}的调查报告`),
    major: textPatch(state.cover.major),
    name: textPatch(state.cover.name),
    className: textPatch(state.cover.className),
    number: textPatch(state.cover.number),
    date: textPatch(state.cover.date),
    groupWork: textPatch(state.mode === '小组' ? state.groupWork || '请补充组员及分工' : '个人作业'),
    tableOfContents: filePatch([reportTableOfContents(getReportTocEntries(state))]),
    phenomenon: filePatch(bodyParagraphs(state.report[0])),
    research: filePatch(bodyParagraphs(state.report[1])),
    question: filePatch(bodyParagraphs(state.report[2])),
    method: filePatch(bodyParagraphs(state.report[3])),
    respondentsText: filePatch(bodyParagraphs(state.report[4])),
    respondentCount: textPatch(`本次调查共覆盖${respondents.length}位受访者，基本情况见表1。`),
    outline: filePatch(bodyParagraphs(state.report[5] || formatReportOutline(state))),
    implementation: filePatch(bodyParagraphs([
      state.implementationDuration.trim() ? `调查时长：${state.implementationDuration.trim()}` : '',
      state.report[6],
    ].filter(Boolean).join('\n'))),
    photos: filePatch(photoBlocks),
    results: filePatch(resultParagraphs(state.report[7])),
    resultFigures: filePatch([...resultPhotoBlocks, ...chartBlocks]),
    conclusion: filePatch(bodyParagraphs(state.report[8])),
    references: filePatch(referenceParagraphs(state.report[9])),
    appendix: filePatch([...(state.report[10]?.trim() ? bodyParagraphs(state.report[10]) : []), ...extraPhotoBlocks]),
    respondents: {
      type: PatchType.TABLE_ROWS,
      rows: (respondents.length ? respondents : [null]).map(record => ({
        code: textPatch(record?.respondent ?? ''),
        identity: textPatch(record?.identity ?? ''),
        age: textPatch(record?.age ?? ''),
        method: textPatch(record?.method ?? ''),
        date: textPatch(record?.date ?? ''),
      })),
    },
    themes: {
      type: PatchType.TABLE_ROWS,
      rows: (themes.length ? themes : [{ title: '', quote: '', respondent: '', citation: '' }]).map(theme => ({
        title: textPatch(theme.title),
        quote: textPatch(theme.quote),
        respondent: textPatch(theme.respondent),
      })),
    },
  };
  for (const layout of SECTION_LAYOUT) {
    const definition = REPORT_SECTIONS.find(section => section.key === layout.key);
    const visible = shouldExportSection(state, layout.key);
    const chapterHasCustom = definition && isReportChapterVisible(state, definition.chapter)
      && state.reportCustomSections.some(section => section.chapter === definition.chapter);
    if (!visible) patches[layout.patch] = filePatch([]);
    if (!visible && !('chapterLevel' in layout && layout.chapterLevel && chapterHasCustom)) patches[`hiddenHeading_${layout.key}`] = filePatch([]);
  }
  Object.entries(CHAPTER_HEADING_BLOCKS).forEach(([chapter, blockIndex]) => {
    if (!isReportChapterVisible(state, chapter)) patches[`hiddenChapter_${blockIndex}`] = filePatch([]);
  });
  if (!shouldExportSection(state, 'implementation')) patches.photos = filePatch([]);
  if (!shouldExportSection(state, 'results')) patches.resultFigures = filePatch([]);
  if (!isReportSectionVisible(state, 'respondents')) patches.respondentCount = textPatch('');
  state.reportCustomSections.forEach((section, index) => {
    patches[`customSection${index + 1}`] = filePatch(bodyParagraphs(section.text));
  });
  for (let index = 1; index <= 29; index += 1) patches[`remove${index}`] = filePatch([]);

  return patchDocument({
    outputType: 'nodebuffer',
    data: createPatchableTemplate(state),
    patches,
    keepOriginalStyles: true,
    properties: {
      title: `关于${state.topic || '调查对象'}的调查报告`,
      subject: '《社会学概论》课程作业',
      creator: state.cover.name || '学生',
      description: '基于老师提供的标准社会调查报告模板生成',
    },
  });
}
