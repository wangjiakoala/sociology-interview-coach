export const STORAGE_KEY = 'fieldwork-coach-v1';
export const STATE_SCHEMA = 7 as const;
export const MODEL_LABEL = '本地千问 Qwen3 1.7B';
export const CAMPUS_IMAGE_ID = '4eefb1f19e110a6564ad0fc151b27ff0';
export const ASSISTANT_IMAGE_ID = '9368dd637f2b9ed6b456868b749d1190';

export const STAGES = [
  { name: '选题申报与审核', short: '选题申报', eyebrow: '从身边开始', description: '把一个模糊的兴趣，收成可以真实回答的问题。' },
  { name: '问题设计与反馈', short: '问题设计', eyebrow: '学会怎样提问', description: '用开放、中立的问法，请受访者讲出经历与原因。' },
  { name: '调查提纲审核与记录表', short: '提纲审核', eyebrow: '准备走进现场', description: '确认整份提纲，生成可带去现场的访谈记录表。' },
  { name: '实地访谈与记录', short: '访谈记录', eyebrow: '保留真实声音', description: '逐字整理受访者原话，让每条材料都可核对、可追溯。' },
  { name: '报告与评价', short: '报告评价', eyebrow: '让材料成为发现', description: '只依据已确认的材料写作，让每个判断都能回到原话。' },
  { name: '个人学习评价', short: '学习评价', eyebrow: '回看完整学习过程', description: '依据真实过程材料与最终报告，形成六维度个人学习总评价。' },
] as const;

export interface ReportSectionDefinition {
  key: string;
  marker: string;
  chapter: string;
  title: string;
  hint: string;
  placeholder: string;
  rows: number;
}

export const REPORT_SECTIONS = [
  {
    key: 'phenomenon', marker: '01 现象与问题', chapter: '一、选题背景', title: '（一）现象与问题',
    hint: '从具体现象写起，交代时间、地点、人物和已知情况，不使用空泛的宏观开场。',
    placeholder: '写清你调查的具体现象，以及它为什么值得追问…', rows: 6,
  },
  {
    key: 'research', marker: '02 已有研究', chapter: '一、选题背景', title: '（二）已有研究',
    hint: '正式作业选择 2–4 篇直接相关的真实文献，说明已有发现、未回答问题及与本研究的关系。',
    placeholder: '仅填写真实阅读过的研究；尚未阅读时明确写“待补充”，不要编造文献…', rows: 7,
  },
  {
    key: 'question', marker: '03 研究问题', chapter: '一、选题背景', title: '（三）研究问题',
    hint: '用一两句话写清能够通过本次访谈回答的问题。',
    placeholder: '本研究希望回答…', rows: 4,
  },
  {
    key: 'method', marker: '04 调查方式与理由', chapter: '二、调查设计', title: '（一）调查方式与理由',
    hint: '说明访谈、观察或其他方法，以及它为什么适合回答研究问题。',
    placeholder: '说明调查方式、选择理由和实际调整…', rows: 5,
  },
  {
    key: 'respondents', marker: '05 调查对象与选取', chapter: '二、调查设计', title: '（二）调查对象与选取',
    hint: '说明对象、选取标准、联系途径和匿名处理；基本情况表会在导出时自动回填。',
    placeholder: '说明为什么选取这些受访者，以及怎样联系到他们…', rows: 5,
  },
  {
    key: 'outline', marker: '06 调查提纲', chapter: '二、调查设计', title: '（三）调查提纲',
    hint: '不少于十题，每题后注明想了解什么；可保留系统按第二、三板块自动带入的提纲。',
    placeholder: '列出调查问题及每题的调查意图…', rows: 9,
  },
  {
    key: 'implementation', marker: '07 调查实施', chapter: '三、调查实施', title: '调查实施过程',
    hint: '按时间顺序写约访、地点、方式、拒访与调整、伦理和转写过程；不补写材料中没有的时长或经历。',
    placeholder: '根据真实访谈记录说明实施过程…', rows: 7,
  },
  {
    key: 'results', marker: '08 调查结果', chapter: '四、调查结果', title: '主题分析与代表引语',
    hint: '至少两个主题，每个主题单独一行写“（一）主题名”；可据实描述访谈过程和发现，引文编号选填。',
    placeholder: '（一）第一个主题\n描述访谈中了解到的情况和你的分析。\n（二）第二个主题\n描述访谈中了解到的情况和你的分析。', rows: 12,
  },
  {
    key: 'conclusion', marker: '09 结论与讨论', chapter: '五、结论与讨论', title: '结论、讨论、建议与边界',
    hint: '回答研究问题，联系课程概念或已有研究，提出有材料依据的建议，并说明样本与结论边界。',
    placeholder: '写清主要结论、讨论、建议和研究局限…', rows: 8,
  },
  {
    key: 'references', marker: '10 参考文献', chapter: '参考文献', title: 'APA 参考文献',
    hint: '只列正文实际引用并真实阅读过的文献，按 APA 格式排列。',
    placeholder: '没有外部文献时如实说明；不要用教学示范或模型生成的条目冒充阅读记录…', rows: 6,
  },
  {
    key: 'appendix', marker: '11 附录', chapter: '附录', title: '附录材料说明',
    hint: '可列调查提纲原件、访谈记录节选、观察笔记、照片说明与知情同意材料；正文引话应可追溯。',
    placeholder: '列出实际附带或可回查的材料；没有可写“无”…', rows: 5,
  },
] as const satisfies readonly ReportSectionDefinition[];

export const REPORT_CHAPTERS = Array.from(new Set(REPORT_SECTIONS.map(section => section.chapter)));

export interface CustomReportSection {
  id: string;
  chapter: string;
  title: string;
  text: string;
}

export interface TeacherReportAnnotation {
  id: string;
  sectionId: string;
  excerpt: string;
  suggestion: string;
  createdAt: string;
}

export const TOPIC_CRITERIA = [
  ['题目具体', '题目收得住，能在课程周期内完成。'],
  ['问题清楚', '能明确想回答什么、怎样或为什么。'],
  ['受访者可接触', '说明对象、人数和现实联系途径。'],
  ['适合访谈', '能问出过程、经历和原因，而非只问是非或数字。'],
  ['伦理可控', '能匿名处理并落实知情同意。'],
  ['联系课程', '能联系社会学概念并形成分析视角。'],
] as const;

export const SAMPLE_QUESTIONS = [
  '先简单了解一下，你平时一天的作息大概是什么样？',
  '能不能回想一下昨天和今天，你这几顿饭分别在哪里吃的？',
  '最近一次决定去哪吃饭，当时是怎么定下来的，考虑了哪些事？',
  '你平时主要在哪些地方吃，各自大概占多少？',
  '有没有本来打算去一个地方，后来又改了主意的时候，当时发生了什么？',
  '选择食堂的时候，你最看重什么；什么情况下会不想去食堂？',
  '点外卖或者出去吃的时候，通常是什么情况，会考虑什么？',
  '价格、口味、距离、时间、健康这几项，你会怎么权衡，能举个例子吗？',
  '和刚入学时比，你吃饭的习惯有没有变化，为什么会变？',
  '如果让你给学校或者同学提一句关于吃饭的建议，你会说什么？',
];

export const SAMPLE_INTENTS = [
  '背景问题，让对方放松', '先问具体经历', '问决策过程', '问整体模式', '问情境变化',
  '分渠道问因素', '分渠道问因素', '问因素权衡', '问时间变化', '收口，开放表达',
];

export type ReviewStatus = '草稿' | '待审核' | '已通过' | '已退回';
export type ReportStatus = '草稿' | '已提交';
export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
}

export interface TopicReview {
  id: string;
  result: Exclude<ReviewStatus, '草稿' | '待审核'>;
  reason: string;
  suggestion: string;
  createdAt: string;
}

export interface OutlineReviewItem {
  index: number;
  text: string;
  comment: string;
}

export interface OutlineReview {
  id: string;
  result: Exclude<ReviewStatus, '草稿' | '待审核'>;
  summary: string;
  items: OutlineReviewItem[];
  createdAt: string;
}

export interface QuestionRound {
  revised?: string;
  revisedAt?: string;
  text: string;
  feedback: string;
  createdAt: string;
}

export interface InterviewRow {
  id: string;
  number: string;
  question: string;
  quote: string;
  follow: string;
  verified: boolean;
  savedCitation?: string;
}

export interface InterviewSource {
  key: string;
  name: string;
  type: 'online' | 'upload';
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
  rows: InterviewRow[];
  raw: string;
  /** 学生点击“保存当前表单”的时间；空值表示仍在连续录入草稿。 */
  savedAt?: string;
}

export interface Evidence {
  citation: string;
  sourceKey: string;
  sourceName: string;
  respondent: string;
  identity: string;
  age: string;
  method: string;
  interviewer: string;
  location: string;
  date: string;
  question: string;
  quote: string;
  follow: string;
  consent: true;
}

export type ReportPhotoSection = 'implementation' | 'results';

export interface CoursePhoto {
  id: string;
  fileId: string;
  name: string;
  date: string;
  location: string;
  section: ReportPhotoSection;
  /** 第四章照片需要关联的调查发现；第三章为空。 */
  finding: string;
  width: number;
  height: number;
}

export interface ReportChartDatum {
  label: string;
  value: string;
}

export interface CourseChart {
  id: string;
  title: string;
  kind: 'bar' | 'pie';
  data: ReportChartDatum[];
}

export interface ActivityLog {
  id: string;
  text: string;
  createdAt: string;
}

export interface TeacherGrade {
  grade: '' | '优秀' | '良好' | '合格' | '待改进';
  comment: string;
  dimensions: Record<string, string>;
}

export const LEARNING_EVALUATION_DIMENSIONS = [
  { key: 'topic', name: '选题', stage: '选题申报与审核', criteria: '题目具体可做，研究问题清楚，有社会学视角，受访者可接触' },
  { key: 'questions', name: '问题设计', stage: '问题设计与反馈', criteria: '问题开放、无预设、一题一义，能问出经历和原因，按反馈修改' },
  { key: 'implementation', name: '访谈实施', stage: '实地访谈与记录', criteria: '完成真实采访，履行知情同意，记录完整，现场有追问' },
  { key: 'materials', name: '材料整理', stage: '材料提交', criteria: '逐字记录真实，保留原话，去标识化到位，编号一致' },
  { key: 'report', name: '调查报告', stage: '报告生成', criteria: '结构完整，发现有材料支撑，引用规范，讨论联系课程概念' },
  { key: 'process', name: '过程投入', stage: '贯穿各环节', criteria: '认真修改，材料之间能对应，反思具体' },
] as const;

export type LearningGrade = '' | '优秀' | '良好' | '合格' | '待改进';

export interface LearningEvaluation {
  text: string;
  grade: LearningGrade;
  createdAt: string;
  /** 生成评价时对应的报告提交时间，用于识别报告是否又经过修改。 */
  reportSubmittedAt: string;
}

export interface CourseState {
  schema: typeof STATE_SCHEMA;
  topic: string;
  origin: string;
  aim: string;
  audience: string;
  venue: string;
  access: string;
  method: string;
  outcome: string;
  mode: '个人' | '小组';
  cover: {
    name: string;
    number: string;
    className: string;
    major: string;
    date: string;
  };
  /** 小组作业封面所需；个人作业保持空字符串。 */
  groupWork: string;
  topicStatus: ReviewStatus;
  outlineStatus: ReviewStatus;
  topicReviews: TopicReview[];
  outlineReviews: OutlineReview[];
  questions: string[];
  intents: string[];
  feedback: Record<string, string>;
  questionDrafts?: Record<string, string>;
  questionRounds: Record<string, QuestionRound[]>;
  sources: InterviewSource[];
  records: Evidence[];
  reportFileKeys: string[];
  report: string[];
  /** 学生移除的原始模板小节；内容保留，便于随时恢复。 */
  reportRemovedSections: string[];
  /** 学生移除的章级大标题；该章内容保留，恢复时一并找回。 */
  reportRemovedChapters: string[];
  /** 模板小节的标题覆盖值；中文序号由可见小节顺序自动生成。 */
  reportSectionTitles: Record<string, string>;
  reportCustomSections: CustomReportSection[];
  /** 教师按小节保存的原文标注与修改建议，不直接改写学生正文。 */
  reportAnnotations: TeacherReportAnnotation[];
  reportStatus: ReportStatus;
  reportDraft: string;
  /** 第三章调查实施的实际时长，独立于过程叙述，便于导出与核对。 */
  implementationDuration: string;
  photos: CoursePhoto[];
  /** 第四章可选数据图表，最多三个，由系统统一绘制。 */
  charts: CourseChart[];
  logs: ActivityLog[];
  chat: ChatMessage[];
  teacherGrade: TeacherGrade;
  /** 第六部分的 AI 学习评价，与教师正式成绩分开保存。 */
  learningEvaluation: LearningEvaluation;
  reflection?: string;
  localSubmittedAt: string;
}

export function createEmptyState(): CourseState {
  return {
    schema: STATE_SCHEMA,
    topic: '', origin: '', aim: '', audience: '', venue: '', access: '',
    method: '半结构访谈', outcome: '', mode: '个人',
    cover: { name: '', number: '', className: '', major: '', date: '' }, groupWork: '',
    topicStatus: '草稿', outlineStatus: '草稿', topicReviews: [], outlineReviews: [],
    questions: Array.from({ length: 10 }, () => ''), intents: Array.from({ length: 10 }, () => ''),
    feedback: {}, questionRounds: {}, sources: [], records: [], reportFileKeys: [],
    report: Array.from({ length: REPORT_SECTIONS.length }, () => ''),
    reportRemovedSections: [], reportRemovedChapters: [], reportSectionTitles: {}, reportCustomSections: [], reportAnnotations: [], reportStatus: '草稿', reportDraft: '',
    implementationDuration: '', photos: [], charts: [], logs: [], chat: [],
    teacherGrade: { grade: '', comment: '', dimensions: {} },
    learningEvaluation: { text: '', grade: '', createdAt: '', reportSubmittedAt: '' },
    localSubmittedAt: '',
  };
}

export function createSampleState(): CourseState {
  return {
    ...createEmptyState(),
    topic: '大学生就餐地点选择的影响因素',
    origin: '教学示范：观察到下课后同学们选择不同的午餐地点，希望了解这些选择怎样发生。',
    aim: '大学生选择就餐地点时实际考虑哪些因素？这些因素在不同情境下怎样变化？',
    audience: '3 名在校同学，选择就餐方式各有特点的学生。',
    venue: '其他场所', access: '教学示范：通过就近联系和熟人介绍接触在校学生；采访时说明匿名与知情同意。',
    outcome: '教学示范：三份访谈记录和一份调查报告，材料全部去标识化。',
    questions: [...SAMPLE_QUESTIONS], intents: [...SAMPLE_INTENTS],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function restoreState(value: unknown): CourseState {
  if (!isRecord(value)) return createEmptyState();
  const empty = createEmptyState();
  const restored: CourseState = {
    ...empty,
    ...value,
    schema: STATE_SCHEMA,
    cover: { ...empty.cover, ...(isRecord(value.cover) ? value.cover : {}) },
    teacherGrade: { ...empty.teacherGrade, ...(isRecord(value.teacherGrade) ? value.teacherGrade : {}) },
    learningEvaluation: { ...empty.learningEvaluation, ...(isRecord(value.learningEvaluation) ? value.learningEvaluation : {}) },
  } as CourseState;
  restored.questions = Array.isArray(value.questions) && value.questions.length
    ? value.questions.map(item => String(item ?? ''))
    : empty.questions;
  restored.intents = Array.isArray(value.intents)
    ? value.intents.map(item => String(item ?? '')).slice(0, restored.questions.length)
    : empty.intents;
  while (restored.intents.length < restored.questions.length) restored.intents.push('');
  for (const key of ['topicReviews', 'outlineReviews', 'sources', 'records', 'reportFileKeys', 'photos', 'charts', 'logs', 'chat'] as const) {
    if (!Array.isArray(restored[key])) restored[key] = [];
  }
  restored.photos = restored.photos.slice(0, 200).flatMap((item, index) => {
    if (!isRecord(item)) return [];
    const fileId = String(item.fileId ?? '');
    if (!fileId) return [];
    const width = Number(item.width);
    const height = Number(item.height);
    return [{
      id: String(item.id || `restored-photo-${index + 1}`),
      fileId,
      name: String(item.name ?? ''),
      date: String(item.date ?? ''),
      location: String(item.location ?? ''),
      section: item.section === 'results' ? 'results' as const : 'implementation' as const,
      finding: String(item.finding ?? ''),
      width: Number.isFinite(width) ? width : 0,
      height: Number.isFinite(height) ? height : 0,
    }];
  });
  restored.charts = restored.charts.slice(0, 20).flatMap((item, index) => {
    if (!isRecord(item)) return [];
    const data = Array.isArray(item.data) ? item.data.slice(0, 30).flatMap(datum => {
      if (!isRecord(datum)) return [];
      return [{ label: String(datum.label ?? ''), value: String(datum.value ?? '') }];
    }) : [];
    return [{
      id: String(item.id || `restored-chart-${index + 1}`),
      title: String(item.title ?? ''),
      kind: item.kind === 'pie' ? 'pie' as const : 'bar' as const,
      data,
    }];
  });
  restored.reflection = typeof value.reflection === 'string' ? value.reflection : '';
  restored.groupWork = typeof value.groupWork === 'string' ? value.groupWork : '';
  restored.implementationDuration = typeof value.implementationDuration === 'string' ? value.implementationDuration.slice(0, 120) : '';
  const savedEvaluation = isRecord(value.learningEvaluation) ? value.learningEvaluation : {};
  const evaluationGrade = typeof savedEvaluation.grade === 'string' && ['优秀', '良好', '合格', '待改进'].includes(savedEvaluation.grade)
    ? savedEvaluation.grade as LearningEvaluation['grade']
    : '';
  restored.learningEvaluation = {
    text: typeof savedEvaluation.text === 'string' ? savedEvaluation.text : '',
    grade: evaluationGrade,
    createdAt: typeof savedEvaluation.createdAt === 'string' ? savedEvaluation.createdAt : '',
    reportSubmittedAt: typeof savedEvaluation.reportSubmittedAt === 'string' ? savedEvaluation.reportSubmittedAt : '',
  };
  restored.reportRemovedSections = Array.isArray(value.reportRemovedSections)
    ? Array.from(new Set(value.reportRemovedSections.filter((key): key is string => typeof key === 'string' && REPORT_SECTIONS.some(section => section.key === key))))
    : [];
  restored.reportRemovedChapters = Array.isArray(value.reportRemovedChapters)
    ? Array.from(new Set(value.reportRemovedChapters.filter((chapter): chapter is string => typeof chapter === 'string' && (REPORT_CHAPTERS as readonly string[]).includes(chapter))))
    : [];
  const savedTitles = value.reportSectionTitles;
  restored.reportSectionTitles = isRecord(savedTitles)
    ? Object.fromEntries(REPORT_SECTIONS.flatMap(section => {
      const title = savedTitles[section.key];
      return typeof title === 'string' && title.trim() ? [[section.key, title.trim().slice(0, 80)] as const] : [];
    }))
    : {};
  restored.reportCustomSections = Array.isArray(value.reportCustomSections)
    ? value.reportCustomSections.slice(0, 50).flatMap((item, index) => {
      if (!isRecord(item)) return [];
      const chapter = typeof item.chapter === 'string' && (REPORT_CHAPTERS as readonly string[]).includes(item.chapter) ? item.chapter : '附录';
      return [{
        id: String(item.id || `restored-custom-${index + 1}`),
        chapter,
        title: String(item.title ?? ''),
        text: String(item.text ?? ''),
      }];
    })
    : [];
  restored.reportAnnotations = Array.isArray(value.reportAnnotations)
    ? value.reportAnnotations.slice(0, 200).flatMap((item, index) => {
      if (!isRecord(item)) return [];
      const suggestion = String(item.suggestion ?? '').trim().slice(0, 4000);
      if (!suggestion) return [];
      return [{
        id: String(item.id || `restored-report-annotation-${index + 1}`),
        sectionId: String(item.sectionId ?? ''),
        excerpt: String(item.excerpt ?? '').trim().slice(0, 2000),
        suggestion,
        createdAt: String(item.createdAt ?? ''),
      }];
    })
    : [];
  const savedReport = Array.isArray(value.report) ? value.report.map(item => String(item ?? '')) : [];
  if (savedReport.length > 7) {
    restored.report = Array.from({ length: REPORT_SECTIONS.length }, (_, index) => savedReport[index] ?? '');
  } else {
    // 兼容原七段式草稿：保留全部原文，新拆分的小节留待学生补充。
    const legacy = Array.from({ length: 7 }, (_, index) => savedReport[index] ?? '');
    restored.report = [
      legacy[0], '', restored.aim,
      legacy[1], '', formatReportOutline(restored),
      legacy[2], legacy[3], legacy[4], legacy[5], legacy[6],
    ];
  }
  return restored;
}

export function isReportChapterVisible(state: CourseState, chapter: string): boolean {
  return !(state.reportRemovedChapters ?? []).includes(chapter);
}

export function isReportSectionVisible(state: CourseState, key: string): boolean {
  const section = REPORT_SECTIONS.find(item => item.key === key);
  if (section && !isReportChapterVisible(state, section.chapter)) return false;
  return !state.reportRemovedSections.includes(key);
}

export interface ReportDisplaySection {
  id: string;
  key: string;
  chapter: string;
  title: string;
  text: string;
  index: number;
  custom: boolean;
}

const NUMBERED_SECTION_PREFIX = /^（[一二三四五六七八九十]+）\s*/;
const CHINESE_ORDINALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

export function getReportDisplaySections(state: CourseState): ReportDisplaySection[] {
  return REPORT_CHAPTERS.flatMap(chapter => {
    if (!isReportChapterVisible(state, chapter)) return [];
    let numberedIndex = 0;
    const defaults = REPORT_SECTIONS.flatMap((section, index) => {
      if (section.chapter !== chapter || !isReportSectionVisible(state, section.key)) return [];
      const override = state.reportSectionTitles[section.key]?.trim();
      const numbered = NUMBERED_SECTION_PREFIX.test(section.title);
      if (numbered) numberedIndex += 1;
      const titleText = (override || section.title).replace(NUMBERED_SECTION_PREFIX, '').trim() || section.title.replace(NUMBERED_SECTION_PREFIX, '');
      const title = numbered ? `（${CHINESE_ORDINALS[numberedIndex - 1] ?? numberedIndex}）${titleText}` : titleText;
      return [{ id: section.key, key: section.key, chapter, title, text: state.report[index] ?? '', index, custom: false }];
    });
    const custom = state.reportCustomSections.filter(section => section.chapter === chapter).map(section => ({
      id: section.id, key: section.id, chapter, title: section.title, text: section.text, index: -1, custom: true,
    }));
    return [...defaults, ...custom];
  });
}

export function topicIssues(state: CourseState): string[] {
  const issues: string[] = [];
  if (!state.cover.name.trim() || !state.cover.number.trim() || !state.cover.className.trim()) issues.push('请填写姓名、学号和班级。');
  if (state.topic.trim().length < 6) issues.push('请把选题题目写具体。');
  if (state.origin.trim().length < 10) issues.push('请补充选题来源。');
  if (state.aim.trim().length < 10) issues.push('请写清想通过访谈回答的问题。');
  if (state.audience.trim().length < 6 || state.access.trim().length < 6) issues.push('请说明采访对象、人数和联系途径。');
  if (!state.venue) issues.push('请选择调查场所。');
  return issues;
}

export function filledQuestions(state: CourseState): number {
  return state.questions.filter(question => question.trim()).length;
}

export function selectedRecords(state: CourseState): Evidence[] {
  const selected = new Set(state.reportFileKeys);
  if (!state.reportFileKeys.length) return state.records;
  return state.records.filter(record => selected.has(record.sourceKey));
}

export function formatReportOutline(state: CourseState): string {
  const questions = state.questions
    .map((text, index) => ({ text: text.trim(), intent: (state.intents[index] ?? '').trim() }))
    .filter(item => item.text);
  if (!questions.length) return '';
  return questions.map((item, index) => `${index + 1}. ${item.text}\n调查意图：${item.intent || '待补充'}`).join('\n');
}

export interface ReportThemeRow {
  title: string;
  quote: string;
  respondent: string;
  citation: string;
}

export function extractReportThemes(state: CourseState): ReportThemeRow[] {
  if (!isReportSectionVisible(state, 'results')) return [];
  const text = state.report[7] ?? '';
  const headings = Array.from(text.matchAll(/^（[一二三四五六七八九十]+）\s*(.+)$/gm));
  const records = selectedRecords(state);
  return headings.map((heading, index) => {
    const start = (heading.index ?? 0) + heading[0].length;
    const end = index + 1 < headings.length ? headings[index + 1].index ?? text.length : text.length;
    const segment = text.slice(start, end);
    const evidence = records.find(record => segment.includes(record.citation))
      ?? records.find(record => segment.includes(`${record.respondent}，${record.date}`) || segment.includes(`${record.respondent},${record.date}`));
    return {
      title: heading[1].trim(),
      quote: evidence?.quote ?? '',
      respondent: evidence ? `${evidence.respondent}（${evidence.date}）` : '',
      citation: evidence?.citation ?? '',
    };
  });
}

export function uniqueRespondents(records: Evidence[]): number {
  return new Set(records.map(record => record.respondent)).size;
}

export function reportIssues(state: CourseState): string[] {
  const records = selectedRecords(state);
  const issues: string[] = [];
  const respondents = uniqueRespondents(records);
  const [minimum, maximum] = state.mode === '小组' ? [3, 5] : [2, 3];
  if (respondents < minimum || respondents > maximum) issues.push(`当前选材包含 ${respondents} 位受访者，${state.mode}作业要求 ${minimum}–${maximum} 位。`);
  if (!records.length) issues.push('请至少确认一份可用于报告的访谈原话。');
  if (state.mode === '小组' && !state.groupWork.trim()) issues.push('小组作业请在报告封面信息中填写组员及分工。');
  const displaySections = getReportDisplaySections(state);
  if (!displaySections.length) issues.push('请至少保留一个模板小节，或添加一个自定义小节。');
  for (const chapter of REPORT_CHAPTERS.slice(0, 5)) {
    if (!displaySections.some(section => section.chapter === chapter && section.text.trim())) {
      issues.push('请补充“' + chapter + '”的正文，可用自己的小节描述。');
    }
  }
  if (records.some(record => !record.consent || !record.quote.trim())) issues.push('请核对已选原话和知情同意。');
  for (const source of state.sources.filter(s => records.some(r => r.sourceKey === s.key))) {
    if (!source.consent || !source.purposeConsent || !source.anonymousConsent || !source.withdrawConsent ||
        (source.recording === '是' && source.recordingConsent !== '是')) {
      issues.push('请先核对访谈授权，或移除未经同意的材料。');
      break;
    }
  }
  if (!state.implementationDuration.trim()) issues.push('请填写第三章实际调查时长，例如“3 次，共约 95 分钟”。');
  const resultPhotos = state.photos.filter(photo => photo.section === 'results');
  if (resultPhotos.length > 2) issues.push('第四章最多保留 2 张补充照片。');
  state.photos.forEach((photo, index) => {
    const chapter = photo.section === 'implementation' ? '第三章' : '第四章';
    if (!photo.name.trim() || !photo.date || !photo.location.trim()) issues.push(`${chapter}第 ${index + 1} 张照片需完整填写名称、日期和地点。`);
    if (photo.section === 'results' && !photo.finding.trim()) issues.push(`第四章第 ${index + 1} 张照片还需选择对应发现。`);
    if (photo.width > 0 && photo.height > 0 && Math.min(photo.width, photo.height) < 800) issues.push(`照片“${photo.name || `第 ${index + 1} 张`}”短边低于 800 像素，请重新上传清晰图片。`);
  });
  if (state.charts.length > 3) issues.push('第四章最多保留 3 个数据图表。');
  state.charts.forEach((chart, index) => {
    if (!chart.title.trim()) issues.push(`第 ${index + 1} 个图表还没有填写标题。`);
    if (!chart.data.length) issues.push(`图表“${chart.title || `第 ${index + 1} 个`}”至少需要一行数据。`);
    chart.data.forEach((datum, datumIndex) => {
      const value = Number(datum.value);
      if (!datum.label.trim() || !datum.value.trim() || !Number.isFinite(value) || value < 0) {
        issues.push(`图表“${chart.title || `第 ${index + 1} 个`}”第 ${datumIndex + 1} 行需填写标签和不小于 0 的数值。`);
      }
    });
  });
  return issues;
}

export function courseProgress(state: CourseState): number {
  const checkpoints = [
    state.topicStatus === '已通过',
    filledQuestions(state) >= 10,
    state.outlineStatus === '已通过',
    state.records.length > 0,
    state.reportStatus === '已提交',
    Boolean(state.learningEvaluation.text.trim()),
  ];
  return Math.round((checkpoints.filter(Boolean).length / checkpoints.length) * 100);
}

export function contextForCoach(state: CourseState): Record<string, unknown> {
  return {
    topic: state.topic, origin: state.origin, aim: state.aim, audience: state.audience,
    venue: state.venue, access: state.access, method: state.method, outcome: state.outcome,
    mode: state.mode, groupWork: state.groupWork, implementationDuration: state.implementationDuration, topicStatus: state.topicStatus, outlineStatus: state.outlineStatus,
    questions: state.questions.map((text, index) => ({ index: index + 1, text, intent: state.intents[index] ?? '' })),
    confirmedRecords: state.records.map(record => ({
      citation: record.citation, respondent: record.respondent, date: record.date,
      question: record.question, quote: record.quote, follow: record.follow,
    })),
    reportSections: getReportDisplaySections(state),
    removedTemplateSections: REPORT_SECTIONS.filter(section => !isReportSectionVisible(state, section.key)).map(section => section.title),
  };
}

export function parseLearningEvaluationGrade(text: string): LearningGrade {
  return text.match(/【综合等级】\s*(?:\*\*)?(优秀|良好|合格|待改进)/)?.[1] as LearningGrade ?? '';
}

export function contextForLearningEvaluation(state: CourseState): Record<string, unknown> {
  return {
    topic: state.topic,
    origin: state.origin,
    aim: state.aim,
    audience: state.audience,
    venue: state.venue,
    access: state.access,
    method: state.method,
    mode: state.mode,
    groupWork: state.groupWork,
    topicStatus: state.topicStatus,
    outlineStatus: state.outlineStatus,
    topicReviews: state.topicReviews,
    outlineReviews: state.outlineReviews,
    questions: state.questions.map((text, index) => ({ number: index + 1, text, intent: state.intents[index] ?? '' })).filter(item => item.text.trim()),
    reflection: state.reflection,
    questionRevisionRounds: Object.entries(state.questionRounds).map(([index, rounds]) => ({ number: Number(index) + 1, rounds })),
    interviewSources: state.sources.filter(source => source.savedAt || source.rows.some(row => row.quote.trim())).map(source => ({
      respondent: source.respondent,
      interviewNumber: source.interviewNumber,
      date: source.date,
      location: source.location,
      method: source.method,
      savedAt: source.savedAt ?? '',
      recording: source.recording,
      consents: {
        purpose: source.purposeConsent,
        anonymous: source.anonymousConsent,
        withdraw: source.withdrawConsent,
        recording: source.recordingConsent,
        overall: source.consent,
      },
      observation: source.observation,
      verification: source.verify,
      recontact: source.recontact,
      rows: source.rows.filter(row => row.question.trim() || row.quote.trim()).map(row => ({
        number: row.number,
        question: row.question,
        quote: row.quote,
        follow: row.follow,
        verified: row.verified,
        citation: row.savedCitation ?? '',
      })),
    })),
    selectedEvidence: selectedRecords(state),
    implementationDuration: state.implementationDuration,
    reportSubmittedAt: state.localSubmittedAt,
    reportSections: getReportDisplaySections(state),
    reportAnnotations: state.reportAnnotations,
    photos: state.photos.map(photo => ({ name: photo.name, date: photo.date, location: photo.location, section: photo.section, finding: photo.finding })),
    charts: state.charts,
    logs: state.logs.slice(-50).map(item => ({ text: item.text, createdAt: item.createdAt })),
  };
}

function normalizeReportHeading(line: string): string {
  return line
    .replace(/^\s{0,3}(?:#{1,6}\s*|[-*+]\s+)/, '')
    .replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - '０'.charCodeAt(0)))
    .replace(/[\s*`_~[\]【】［］{}（）()<>《》:：、.．·\-—–_]/g, '')
    .trim();
}

const REPORT_HEADING_ALIASES = REPORT_SECTIONS.map((section, index) => {
  const title = section.marker.replace(/^\d+\s*/, '');
  return new Set([section.marker, `${index + 1} ${title}`, title, section.title].map(normalizeReportHeading));
});

/**
 * 将模型草稿拆为十一小节。未识别的位置返回 null，由调用方保留学生原有内容。
 * 只识别独立标题行，避免正文提到某个小节名称时被误切分。
 */
export function parseGeneratedReport(markdown: string): Array<string | null> | null {
  const headings: Array<{ sectionIndex: number; lineStart: number; contentStart: number }> = [];
  for (const match of markdown.matchAll(/^.*$/gm)) {
    const normalized = normalizeReportHeading(match[0].replace(/\r$/, ''));
    if (!normalized) continue;
    const sectionIndex = REPORT_HEADING_ALIASES.findIndex(aliases => aliases.has(normalized));
    if (sectionIndex < 0 || headings.some(heading => heading.sectionIndex === sectionIndex)) continue;
    const lineStart = match.index ?? 0;
    headings.push({ sectionIndex, lineStart, contentStart: lineStart + match[0].length });
  }
  if (!headings.length) return null;
  const sections: Array<string | null> = Array.from({ length: REPORT_SECTIONS.length }, () => null);
  headings.forEach((heading, index) => {
    const end = index + 1 < headings.length ? headings[index + 1].lineStart : markdown.length;
    sections[heading.sectionIndex] = markdown.slice(heading.contentStart, end).trim();
  });
  return sections;
}

export function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function formatTime(iso: string): string {
  if (!iso) return '尚未提交';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
}
