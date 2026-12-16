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
for(let i=1;i<=3;i++){
await page.getByRole('button',{name:'新建访谈记录'}).click()
await page.getByLabel('受访者代号',{exact:true}).fill('S0'+i)
for(let j=1;j<=3;j++)await page.getByRole('button',{name:/保存并继续/}).click()
await page.getByRole('button',{name:'保存并返回清单'}).click()
}
for(const width of [1324,390]){
 await page.setViewportSize({width,height:820});await page.waitForTimeout(300)
 assert.equal(await page.locator('.interviews article').count(),3)
 console.log(width,await page.evaluate(()=>document.body.scrollWidth))
 await page.screenshot({path:'../../outputs/访谈清单'+width+'.png'})
}
}finally{await browser.close()}}
main()
