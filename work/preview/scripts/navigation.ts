import assert from 'node:assert/strict';
import { chromium, type Page } from '@playwright/test';
import { createSampleState, STORAGE_KEY, type Evidence } from '../src/lib/course';

const port = process.env.DEPLOY_RUN_PORT;
if (!port) throw new Error('DEPLOY_RUN_PORT is required');
const baseUrl = `http://127.0.0.1:${port}`;

function evidence(respondent: string, citation: string): Evidence {
  return {
    citation, sourceKey: respondent, sourceName: `${respondent}.docx`, respondent,
    identity: '学生', age: '20岁', method: '面对面', interviewer: '调查者', location: '食堂', date: '2026-12-01',
    question: '最近一次选择就餐地点时发生了什么？', quote: '下午有课，所以我选择距离近的食堂。', follow: '', consent: true,
  };
}

async function openStage(page: Page, name: RegExp) {
  await page.getByRole('navigation', { name: '作业流程' }).getByRole('button', { name }).click();
}

async function openDirectory(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
}

async function main() {
  const state = createSampleState();
  state.topicStatus = '已通过';
  state.outlineStatus = '已通过';
  state.reportStatus = '已提交';
  state.records = [evidence('A01', 'C1'), evidence('A02', 'C2')];
  state.report = state.report.map((_, index) => `第 ${index + 1} 节目录分页测试正文。`);

  const browser = await chromium.launch({ channel:'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await context.addInitScript('window.__name = (fn) => fn;');
  await context.addInitScript(({ key, value }) => localStorage.setItem(key, JSON.stringify(value)), { key: STORAGE_KEY, value: state });
  const errors: string[] = [];
  try {
    const page = await context.newPage(); page.setDefaultTimeout(10000); await page.route('https://**', r => r.abort());
    page.on('pageerror', error => errors.push(error.stack || error.message));
    await page.goto(baseUrl, { waitUntil: 'networkidle' });

    await page.getByRole('heading', { name: '基本信息', exact: true }).waitFor();
    await page.getByLabel('姓名', { exact: true }).fill('目录切换测试学生');
    assert.equal(await page.getByPlaceholder('例如：大学生就餐地点选择的影响因素').count(), 0);
    await openDirectory(page, '选题与问题');
    await page.getByRole('heading', { name: '选题与问题', exact: true }).waitFor();
    assert.equal(await page.getByLabel('姓名', { exact: true }).count(), 0);
    await page.getByPlaceholder('例如：大学生就餐地点选择的影响因素').waitFor();
    await openDirectory(page, '访谈计划');
    await page.getByRole('heading', { name: '访谈计划', exact: true }).waitFor();
    await page.getByLabel('调查场所', { exact: true }).waitFor();
    await openDirectory(page, '六项预检');
    await page.getByRole('heading', { name: '六项预检', exact: true }).waitFor();
    await page.getByRole('button', { name: 'AI 六项预检', exact: true }).waitFor();
    await openDirectory(page, '审核记录');
    await page.getByRole('heading', { name: '审核记录', exact: true }).waitFor();
    await page.getByRole('button', { name: '下一步：设计问题' }).waitFor();
    await openDirectory(page, '基本信息');
    assert.equal(await page.getByLabel('姓名', { exact: true }).inputValue(), '目录切换测试学生');
    await page.screenshot({ path: '/tmp/topic-directory-subpage.png', fullPage: false });

    await openStage(page, /问题设计/);
    await page.getByRole('heading', { name: '问题清单', exact: true }).waitFor();
    await openDirectory(page, '逐题反馈');
    await page.getByRole('heading', { name: '逐题反馈', exact: true }).waitFor();
    assert.equal(await page.getByLabel('第 1 题', { exact: true }).count(), 0);
    await openDirectory(page, '修改记录');
    await page.getByRole('heading', { name: '修改记录', exact: true }).waitFor();

    await openStage(page, /提纲审核/);
    await page.getByRole('heading', { name: '提纲清单', exact: true }).waitFor();
    await openDirectory(page, '提纲自查');
    await page.getByRole('button', { name: '逐题自查与总评', exact: true }).waitFor();
    await openDirectory(page, '审核记录');
    await page.getByRole('button', { name: '下一步：访谈记录' }).waitFor();
    await openDirectory(page, '访谈表准备');
    await page.getByRole('button', { name: '下载空白记录表', exact: true }).waitFor();

    await openStage(page, /访谈记录/);
    await page.getByRole('button', { name: '新建访谈记录', exact: true }).click();
    await openDirectory(page, '基本信息');
    await page.getByLabel('受访者代号', { exact: true }).waitFor();
    await openDirectory(page, '知情同意');
    await page.getByText('受访者已理解上述内容并同意参与本次访谈（系统引用前确认）').waitFor();
    await openDirectory(page, '逐题原话');
    await page.getByLabel('第 1 题受访者回答', { exact: true }).waitFor();
    await openDirectory(page, '访谈小结');
    await page.getByLabel('现场观察', { exact: true }).waitFor();
    await openDirectory(page, '材料汇总');
    await page.getByText('已确认证据库 · 2 条', { exact: true }).waitFor();

    await openStage(page, /报告评价/);
    await page.getByRole('heading', { name: '一、选题背景', exact: true }).waitFor();
    const reportChapters = ['一、选题背景', '二、调查设计', '三、调查实施', '四、调查结果', '五、结论与讨论', '参考文献', '附录'];
    for (const chapter of reportChapters) assert.equal(await page.getByRole('heading', { name: chapter, exact: true }).count(), 1, `${chapter}应在连续表单中显示`);
    await openDirectory(page, '五　结论与讨论');
    await page.getByRole('heading', { name: '五、结论与讨论', exact: true }).waitFor();
    for (const chapter of reportChapters) assert.equal(await page.getByRole('heading', { name: chapter, exact: true }).count(), 1, `目录定位后${chapter}不得被隐藏`);
    assert.ok(await page.evaluate(() => window.scrollY > 0), '章节目录应滚动定位而不是分页');

    await openStage(page, /学习评价/);
    await page.getByRole('heading', { name: '评价概览', exact: true }).waitFor();
    await openDirectory(page, '评价依据与建议');
    await page.getByRole('heading', { name: '六维评价依据', exact: true }).waitFor();
    await openDirectory(page, '学习反思');
    await page.getByRole('heading', { name: '学习反思', exact: true }).waitFor();
    await openDirectory(page, '拓展学习');
    await page.getByRole('heading', { name: '拓展学习', exact: true }).waitFor();

    await page.setViewportSize({ width: 390, height: 844 });
    await openStage(page, /选题申报/);
    await openDirectory(page, '访谈计划');
    await page.getByRole('heading', { name: '访谈计划', exact: true }).waitFor();
    const dimensions = await page.evaluate(() => ({ width: window.innerWidth, scrollWidth: document.documentElement.scrollWidth }));
    assert.ok(dimensions.scrollWidth <= dimensions.width + 1, '移动端页面不应横向溢出');
    await page.screenshot({ path: '/tmp/directory-mobile.png', fullPage: false });
    assert.deepEqual(errors, []);
    console.log('PASS: 六个步骤目录均可切换，选题五个子页面独立显示，草稿保留，报告七章连续显示并支持锚点定位，移动端正常');
  } finally {
    await browser.close();
  }
}

void main();
