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
for(const width of [1324,390,1024,1280,1920]){
 await page.setViewportSize({width,height:width===1324?788:width===1920?990:width===1280?720:844})
 for(const [i,stage] of [/选题申报/,/问题设计/,/提纲审核/,/访谈记录/,/报告评价/,/学习评价/].entries()){
 await openStage(page,stage);await page.locator('.notebook[data-stage="'+i+'"]').waitFor();await page.waitForTimeout(300)
 console.log(width,i,await page.evaluate(()=>[document.documentElement.scrollWidth,...['.notebook-scene','.notebook-work','.topic-basic'].map(s=>{let r=document.querySelector(s)?.getBoundingClientRect();return r?[r.x,r.width,r.bottom].map(Math.round).join(','):''})].join(' ')))
 if(width===1324||width===390)await page.screenshot({path:'../../outputs/阶段插画版/'+width+'-'+i+'.png'})
 }
}
console.log(errors)
}finally{await browser.close()}}
main()
