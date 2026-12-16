import {
  createSampleState,
  type CourseState,
  type Evidence,
  type InterviewSource,
  type ReportStatus,
  type ReviewStatus,
} from '@/lib/course';

export const DEMO_CLASS_SIZE = 20;
export const DEMO_CLASS_NOTICE = '20 人班级演示 · 全部姓名、学号、作业与评价均为虚拟数据，仅用于界面预览，不会保存或影响本机学生作业。';

export interface DemoStudent {
  id: string;
  state: CourseState;
}

const names = [
  '林晓岚', '周予安', '陈思远', '沈佳宁', '赵启明',
  '苏晚晴', '何俊熙', '许知夏', '陆嘉禾', '唐雨桐',
  '方以宁', '蒋文博', '宋可欣', '韩志远', '叶清妍',
  '顾星辰', '魏书瑶', '郑浩然', '梁静怡', '杜明轩',
];

const topics = [
  '大学生就餐地点选择的影响因素',
  '社区居民参与公共活动的日常经验',
  '大学生使用共享学习空间的方式',
  '校园通勤方式选择及其情境差异',
  '邻里互助行为的形成与维持',
];

function phaseFor(index: number): 0 | 1 | 2 | 3 | 4 {
  if (index < 4) return 0;
  if (index < 8) return 1;
  if (index < 12) return 2;
  if (index < 16) return 3;
  return 4;
}

function source(key: string, respondent: string, createdAt: string): InterviewSource {
  return {
    key,
    name: `${respondent}-演示访谈表`,
    type: 'online',
    respondent,
    interviewNumber: key,
    identity: '演示受访者',
    age: '20岁',
    date: createdAt.slice(0, 10),
    location: '演示访谈地点',
    method: '面对面',
    recording: '否',
    recordingConsent: '否',
    interviewer: '演示学生',
    purposeConsent: true,
    anonymousConsent: true,
    withdrawConsent: true,
    consent: true,
    observation: '演示观察记录',
    verify: '演示核对方式',
    recontact: '演示回访说明',
    rows: [],
    raw: '',
    savedAt: createdAt,
  };
}

function evidence(sourceKey: string, respondent: string, index: number, studentName: string, createdAt: string): Evidence {
  return {
    citation: `C${index + 1}`,
    sourceKey,
    sourceName: `${respondent}-演示访谈表`,
    respondent,
    identity: '演示受访者',
    age: '20岁',
    method: '面对面',
    interviewer: studentName,
    location: '演示访谈地点',
    date: createdAt.slice(0, 10),
    question: '请回忆一次具体经历，当时发生了什么？',
    quote: `这是${studentName}的第 ${index + 1} 条演示访谈原话，仅用于班级界面预览。`,
    follow: '演示追问：当时还考虑了哪些因素？',
    consent: true,
  };
}

export function createDemoClassStudents(): DemoStudent[] {
  return names.map((name, index): DemoStudent => {
    const phase = phaseFor(index);
    const phaseIndex = index % 4;
    const state = createSampleState();
    const topic = topics[index % topics.length];
    const createdAt = `2026-12-${String(15 - (index % 8)).padStart(2, '0')}T${String(8 + (index % 10)).padStart(2, '0')}:20:00.000Z`;
    const questionCount = phase === 0
      ? [2, 5, 7, 4][phaseIndex]
      : phase === 1
        ? [10, 8, 10, 9][phaseIndex]
        : 10;
    const topicStatus: ReviewStatus = phase === 0
      ? (['草稿', '待审核', '已退回', '草稿'] as ReviewStatus[])[phaseIndex]
      : phase === 1
        ? (['待审核', '已退回', '待审核', '已退回'] as ReviewStatus[])[phaseIndex]
        : '已通过';
    const outlineStatus: ReviewStatus = phase === 2
      ? (['待审核', '待审核', '已退回', '草稿'] as ReviewStatus[])[phaseIndex]
      : phase > 2
        ? '已通过'
        : '草稿';
    const reportStatus: ReportStatus = phase === 4 ? '已提交' : '草稿';
    const grade: CourseState['teacherGrade']['grade'] = phase === 4
      ? (['', '良好', '优秀', '合格'] as Array<CourseState['teacherGrade']['grade']>)[phaseIndex]
      : '';
    const evidenceCount = phase === 3 ? [3, 4, 5, 6][phaseIndex] : phase === 4 ? [6, 7, 8, 9][phaseIndex] : 0;
    const baseSourceCount = phase === 3 ? [2, 2, 3, 3][phaseIndex] : phase === 4 ? [3, 3, 4, 4][phaseIndex] : 0;
    const savedSourceCount = baseSourceCount + (evidenceCount > 0 && phaseIndex === 0 ? 1 : 0);
    const respondentCount = evidenceCount ? Math.min(savedSourceCount, Math.max(2, Math.ceil(evidenceCount / 3))) : 0;
    const filledSections = phase === 3 ? [2, 4, 6, 8][phaseIndex] : phase === 4 ? 11 : 0;
    const implementationPhotoCount = phase === 3 ? [1, 2, 3, 3][phaseIndex] : phase === 4 ? 3 : 0;
    const resultPhotoCount = phase >= 3 && phaseIndex >= 2 ? 1 : phase === 4 ? 1 : 0;
    const chartCount = phase === 3 ? [0, 1, 1, 2][phaseIndex] : phase === 4 ? [1, 2, 1, 2][phaseIndex] : 0;
    const feedbackCount = Math.min(questionCount, phase === 0 ? phaseIndex : 4 + (index % 5));
    const roundCount = questionCount ? Math.min(8, phase + 1 + (index % 4)) : 0;

    state.cover = {
      name,
      number: `202410${String(index + 1).padStart(2, '0')}`,
      className: index < 10 ? '社会学 1 班' : '社会学 2 班',
      major: '社会学',
      date: '2026-12-01',
    };
    state.topic = topic;
    state.origin = `演示选题来源：围绕“${topic}”记录的日常观察。`;
    state.aim = `演示研究问题：${topic}在具体情境中如何发生？`;
    state.audience = '演示访谈对象，仅用于界面预览';
    state.venue = '演示调查场所';
    state.method = '面对面访谈';
    state.access = '演示进入途径与知情同意说明';
    state.outcome = '演示访谈记录与调查报告';
    state.topicStatus = topicStatus;
    state.outlineStatus = outlineStatus;
    state.reportStatus = reportStatus;
    state.localSubmittedAt = reportStatus === '已提交' ? createdAt : '';
    state.questions = state.questions.map((question, questionIndex) => questionIndex < questionCount ? question : '');
    state.intents = state.intents.map((intent, questionIndex) => questionIndex < questionCount ? intent : '');
    state.report = state.report.map((_, sectionIndex) => sectionIndex < filledSections ? `演示报告第 ${sectionIndex + 1} 节正文，内容仅用于界面预览。` : '');
    state.reportDraft = filledSections ? '演示 AI 报告草稿，不代表真实学生调用记录。' : '';
    state.implementationDuration = evidenceCount ? `演示：2 次，共约 ${60 + index} 分钟` : '';
    state.teacherGrade = {
      grade,
      comment: grade ? `演示教师评语：${name}的材料结构与分析过程用于展示评价结果。` : '',
      dimensions: grade ? { 选题: grade, 问题设计: grade, 访谈实施: '良好', 材料整理: '良好', 调查报告: grade, 过程投入: '良好' } : {},
    };
    state.learningEvaluation = phase === 4 ? {
      text: `演示 AI 学习评价：${name}已完成报告提交，此内容只用于展示多人界面。`,
      grade: grade || '合格',
      createdAt,
      reportSubmittedAt: createdAt,
    } : { text: '', grade: '', createdAt: '', reportSubmittedAt: '' };
    state.topicReviews = topicStatus === '已通过' || topicStatus === '已退回' ? [{
      id: `demo-topic-review-${index}`,
      result: topicStatus,
      reason: `演示选题${topicStatus}记录`,
      suggestion: '演示修改建议',
      createdAt,
    }] : [];
    state.outlineReviews = outlineStatus === '已通过' || outlineStatus === '已退回' ? [{
      id: `demo-outline-review-${index}`,
      result: outlineStatus,
      summary: `演示提纲${outlineStatus}记录`,
      items: [],
      createdAt,
    }] : [];
    state.feedback = Object.fromEntries(Array.from({ length: feedbackCount }, (_, feedbackIndex) => [String(feedbackIndex), `第 ${feedbackIndex + 1} 题演示 AI 反馈`]));
    state.questionRounds = {};
    for (let round = 0; round < roundCount; round += 1) {
      const key = String(round % questionCount);
      state.questionRounds[key] = [...(state.questionRounds[key] ?? []), {
        text: `第 ${round + 1} 轮演示问题修改稿`,
        feedback: `第 ${round + 1} 轮演示反馈`,
        createdAt,
      }];
    }
    state.sources = Array.from({ length: savedSourceCount }, (_, sourceIndex) => {
      const respondent = sourceIndex < respondentCount ? `A${String(sourceIndex + 1).padStart(2, '0')}` : `B${String(sourceIndex + 1).padStart(2, '0')}`;
      return source(`${index + 1}-${respondent}`, respondent, createdAt);
    });
    state.records = Array.from({ length: evidenceCount }, (_, evidenceIndex) => {
      const respondentIndex = evidenceIndex % respondentCount;
      const respondent = `A${String(respondentIndex + 1).padStart(2, '0')}`;
      return evidence(`${index + 1}-${respondent}`, respondent, evidenceIndex, name, createdAt);
    });
    state.photos = [
      ...Array.from({ length: implementationPhotoCount }, (_, photoIndex) => ({
        id: `demo-implementation-${index}-${photoIndex}`,
        fileId: String(index * 10 + photoIndex + 1).padStart(32, '0'),
        name: `演示到场证明 ${photoIndex + 1}`,
        date: createdAt.slice(0, 10),
        location: '演示访谈地点',
        section: 'implementation' as const,
        finding: '',
        width: 1200,
        height: 900,
      })),
      ...Array.from({ length: resultPhotoCount }, (_, photoIndex) => ({
        id: `demo-result-${index}-${photoIndex}`,
        fileId: String(index * 10 + photoIndex + 101).padStart(32, '0'),
        name: `演示补充照片 ${photoIndex + 1}`,
        date: createdAt.slice(0, 10),
        location: '演示访谈地点',
        section: 'results' as const,
        finding: '演示调查发现',
        width: 1200,
        height: 900,
      })),
    ];
    state.charts = Array.from({ length: chartCount }, (_, chartIndex) => ({
      id: `demo-chart-${index}-${chartIndex}`,
      title: `演示数据图表 ${chartIndex + 1}`,
      kind: chartIndex % 2 ? 'pie' as const : 'bar' as const,
      data: [{ label: '演示类别', value: String(2 + index) }],
    }));
    const chatCount = 2 + (index % 5) * 2;
    state.chat = Array.from({ length: chatCount }, (_, chatIndex) => ({
      id: `demo-chat-${index}-${chatIndex}`,
      role: chatIndex % 2 ? 'assistant' as const : 'user' as const,
      content: chatIndex % 2 ? '演示助教回复，仅用于界面预览。' : '演示学生提问，仅用于界面预览。',
      createdAt,
    }));
    state.logs = [
      { id: `demo-log-${index}-1`, text: '演示：开始填写课程作业', createdAt: '2026-12-08T08:00:00.000Z' },
      { id: `demo-log-${index}-2`, text: `演示：完成 ${questionCount} 道问题设计`, createdAt: '2026-12-09T08:00:00.000Z' },
      ...(evidenceCount ? [{ id: `demo-log-${index}-3`, text: `演示：确认 ${evidenceCount} 条访谈原话`, createdAt: '2026-12-10T08:00:00.000Z' }] : []),
      ...(reportStatus === '已提交' ? [{ id: `demo-log-${index}-4`, text: '演示：提交最终调查报告', createdAt }] : []),
      ...(grade ? [{ id: `demo-log-${index}-5`, text: `演示：教师完成报告评价：${grade}`, createdAt }] : []),
    ];

    return { id: `demo-student-${String(index + 1).padStart(2, '0')}`, state };
  });
}
