import {
  courseProgress,
  filledQuestions,
  getReportDisplaySections,
  reportIssues,
  selectedRecords,
  uniqueRespondents,
  type ActivityLog,
  type CourseState,
  type ReviewStatus,
} from '@/lib/course';

export type TeacherReviewTarget = 'topic' | 'outline' | 'report';
export type TeacherOverviewTarget = TeacherReviewTarget | 'logs';
export type TeacherReviewStatus = ReviewStatus | '已提交' | '已评价';

export interface TeacherReviewTask {
  id: TeacherReviewTarget;
  title: string;
  description: string;
  status: TeacherReviewStatus;
  pending: boolean;
  reviewed: boolean;
  time: string;
  target: TeacherReviewTarget;
}

export interface TeacherLearningStage {
  id: string;
  name: string;
  status: string;
  detail: string;
  complete: boolean;
  attention: boolean;
}

export interface RespondentEvidence {
  respondent: string;
  identity: string;
  age: string;
  date: string;
  location: string;
  quotes: number;
  consent: boolean;
}

export function buildTeacherInsights(state: CourseState) {
  const filledQuestionCount = filledQuestions(state);
  const feedbackCount = Object.values(state.feedback).filter(text => text.trim()).length;
  const questionRoundCount = Object.values(state.questionRounds).reduce((total, rounds) => total + rounds.length, 0);
  const displaySections = getReportDisplaySections(state);
  const filledReportSections = displaySections.filter(section => section.text.trim()).length;
  const savedSources = state.sources.filter(source => Boolean(source.savedAt));
  const confirmedSourceKeys = new Set(state.records.map(record => record.sourceKey));
  const unconfirmedSources = savedSources.filter(source => !confirmedSourceKeys.has(source.key));
  const reportRecords = selectedRecords(state);
  const implementationPhotoCount = state.photos.filter(photo => photo.section === 'implementation').length;
  const resultPhotoCount = state.photos.filter(photo => photo.section === 'results').length;
  const hasReportActivity = Boolean(
    state.reportDraft.trim()
    || displaySections.some(section => section.text.trim())
    || state.photos.length
    || state.charts.length,
  );

  const checkpoints = [
    state.topicStatus === '已通过',
    filledQuestionCount >= 10,
    state.outlineStatus === '已通过',
    state.records.length > 0,
    state.reportStatus === '已提交',
    Boolean(state.learningEvaluation.text.trim()),
  ];

  const stages: TeacherLearningStage[] = [
    {
      id: 'topic',
      name: '选题申报',
      status: state.topicStatus,
      detail: state.topic || '尚未填写选题',
      complete: checkpoints[0],
      attention: state.topicStatus === '待审核' || state.topicStatus === '已退回',
    },
    {
      id: 'questions',
      name: '问题设计',
      status: filledQuestionCount >= 10 ? '已完成' : filledQuestionCount > 0 ? '进行中' : '未开始',
      detail: `已写 ${filledQuestionCount} 道问题 · ${feedbackCount} 题已有 AI 反馈`,
      complete: checkpoints[1],
      attention: filledQuestionCount > 0 && filledQuestionCount < 10,
    },
    {
      id: 'outline',
      name: '提纲审核',
      status: state.outlineStatus,
      detail: `${questionRoundCount} 次逐题诊断 · ${state.outlineReviews.length} 次教师审核`,
      complete: checkpoints[2],
      attention: state.outlineStatus === '待审核' || state.outlineStatus === '已退回',
    },
    {
      id: 'interview',
      name: '访谈记录',
      status: state.records.length ? '已确认' : state.sources.length ? '整理中' : '未开始',
      detail: `${savedSources.length} / ${state.sources.length} 份表单已保存 · ${state.records.length} 条原话已确认`,
      complete: checkpoints[3],
      attention: unconfirmedSources.length > 0,
    },
    {
      id: 'report',
      name: '调查报告',
      status: state.reportStatus === '已提交' ? '已提交' : hasReportActivity ? '撰写中' : '草稿',
      detail: `${filledReportSections} / ${displaySections.length} 个小节有正文 · ${state.photos.length} 张照片 · ${state.charts.length} 个图表`,
      complete: checkpoints[4],
      attention: state.reportStatus === '已提交' && !state.teacherGrade.grade,
    },
    {
      id: 'learning',
      name: '学习评价',
      status: state.learningEvaluation.text.trim() ? '已生成' : state.reportStatus === '已提交' ? '待生成' : '未开始',
      detail: state.learningEvaluation.text.trim()
        ? `AI 综合评价：${state.learningEvaluation.grade || '未给出等级'} · 教师评价：${state.teacherGrade.grade || '未评价'}`
        : '提交报告后生成个人学习评价',
      complete: checkpoints[5],
      attention: Boolean(
        state.learningEvaluation.text.trim()
        && state.learningEvaluation.reportSubmittedAt !== state.localSubmittedAt,
      ),
    },
  ];

  const reportReviewStatus: TeacherReviewStatus = state.teacherGrade.grade
    ? '已评价'
    : state.reportStatus === '已提交'
      ? '待审核'
      : '草稿';
  const tasks: TeacherReviewTask[] = [
    {
      id: 'topic',
      title: '选题申报审核',
      description: state.topic ? state.aim || '研究问题待补充' : '学生尚未填写选题',
      status: state.topicStatus,
      pending: state.topicStatus === '待审核',
      reviewed: state.topicStatus === '已通过' || state.topicStatus === '已退回',
      time: state.topicReviews[state.topicReviews.length - 1]?.createdAt ?? '',
      target: 'topic',
    },
    {
      id: 'outline',
      title: '访谈提纲审核',
      description: `${filledQuestionCount} 道问题 · ${feedbackCount} 题有 AI 反馈 · ${state.outlineReviews.length} 次历史审核`,
      status: state.outlineStatus,
      pending: state.outlineStatus === '待审核',
      reviewed: state.outlineStatus === '已通过' || state.outlineStatus === '已退回',
      time: state.outlineReviews[state.outlineReviews.length - 1]?.createdAt ?? '',
      target: 'outline',
    },
    {
      id: 'report',
      title: '调查报告与课程评价',
      description: `${filledReportSections} 个小节有正文 · ${reportRecords.length} 条报告证据 · ${state.reportAnnotations.length} 条教师批注`,
      status: reportReviewStatus,
      pending: state.reportStatus === '已提交' && !state.teacherGrade.grade,
      reviewed: Boolean(state.teacherGrade.grade),
      time: state.localSubmittedAt,
      target: 'report',
    },
  ];

  const respondentMap = new Map<string, RespondentEvidence>();
  for (const record of state.records) {
    const current = respondentMap.get(record.respondent) ?? {
      respondent: record.respondent,
      identity: '',
      age: '',
      date: '',
      location: '',
      quotes: 0,
      consent: true,
    };
    current.identity ||= record.identity;
    current.age ||= record.age;
    current.date ||= record.date;
    current.location ||= record.location;
    current.quotes += 1;
    current.consent &&= record.consent;
    respondentMap.set(record.respondent, current);
  }

  const attention: string[] = [];
  if (!state.topic.trim()) attention.push('学生尚未填写选题。');
  if (state.topicStatus === '已退回') attention.push('选题已退回，等待学生按审核意见修改。');
  if (filledQuestionCount < 10) attention.push(`问题设计还差 ${10 - filledQuestionCount} 道题达到 10 题要求。`);
  if (state.outlineStatus === '已退回') attention.push('访谈提纲已退回，等待学生修改后重新提交。');
  if (unconfirmedSources.length) attention.push(`${unconfirmedSources.length} 份已保存访谈表单尚未确认，不应静默计入报告证据。`);
  const missingConsent = state.records.filter(record => !record.consent).length;
  if (missingConsent) attention.push(`${missingConsent} 条已确认原话未标记知情同意，需要人工核对。`);
  if (hasReportActivity && state.reportStatus === '草稿') {
    attention.push(...reportIssues(state).slice(0, 3));
  }
  if (
    state.learningEvaluation.text.trim()
    && state.learningEvaluation.reportSubmittedAt !== state.localSubmittedAt
  ) {
    attention.push('报告在生成学习评价后又发生修改，现有 AI 学习评价对应旧提交版本。');
  }

  const recentLogs: ActivityLog[] = state.logs.slice(-6).reverse();
  const userChatCount = state.chat.filter(message => message.role === 'user').length;
  const assistantChatCount = state.chat.filter(message => message.role === 'assistant').length;

  return {
    progress: courseProgress(state),
    completedStages: checkpoints.filter(Boolean).length,
    pendingCount: tasks.filter(task => task.pending).length,
    reviewedCount: tasks.filter(task => task.reviewed).length,
    filledQuestionCount,
    feedbackCount,
    questionRoundCount,
    savedSourceCount: savedSources.length,
    sourceCount: state.sources.length,
    unconfirmedSourceCount: unconfirmedSources.length,
    respondentCount: uniqueRespondents(state.records),
    reportEvidenceCount: reportRecords.length,
    reportSectionsTotal: displaySections.length,
    filledReportSections,
    implementationPhotoCount,
    resultPhotoCount,
    chartCount: state.charts.length,
    annotationCount: state.reportAnnotations.length,
    userChatCount,
    assistantChatCount,
    hasReportDraft: Boolean(state.reportDraft.trim()),
    hasLearningEvaluation: Boolean(state.learningEvaluation.text.trim()),
    latestActivityAt: state.logs[state.logs.length - 1]?.createdAt ?? '',
    stages,
    tasks,
    respondents: Array.from(respondentMap.values()),
    attention,
    recentLogs,
  };
}

export type TeacherInsights = ReturnType<typeof buildTeacherInsights>;
