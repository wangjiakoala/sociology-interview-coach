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
    page.setDefaultTimeout(16000)
    await page.goto(baseUrl,{waitUntil:'domcontentloaded'})
    await page.waitForSelector('.topic-basic')
    await page.addStyleTag({content:'html{scroll-behavior:auto!important}'})
    const path='../../outputs/表格与助教/'
    for(const [stage,part,name] of [[0,1,'选题填写'],[2,0,'提纲清单']] as const){
      await page.locator('.course-main-nav-item').nth(stage).click()
      await page.locator('.course-directory-item').nth(part).click()
      for(const width of [1920,390,320]){
        await page.setViewportSize({width,height:width>600?1000:844})
        await page.waitForTimeout(200)
        console.log(name,width,await page.evaluate(()=>[document.body.scrollWidth,document.querySelector('.outline-matrix>div')?.getBoundingClientRect().width]))
        await page.screenshot({path:path+name+width+'.jpg',fullPage:true})
      }
      await page.setViewportSize({width:1440,height:900})
    }
    await page.locator('.workspace-assistant-fab').click()
    await page.getByPlaceholder(/写下你的疑问/).fill('请用一句话给我一个关于选午餐地点的开放式访谈问题。')
    const answer=async()=>{const res=await page.waitForResponse(r=>r.url().endsWith('/api/coach'),{timeout:90000});const txt=await res.text();console.log(res.status(),txt.slice(-120),txt.split('\n').filter(x=>x.startsWith('data:')).map(l=>JSON.parse(l.slice(5)).content).join('').slice(0,360));assert.ok(txt.includes('"done"'))}
    await Promise.all([answer(),page.getByLabel('发送消息').click()])
    await page.waitForTimeout(500)
    await page.screenshot({path:path+'助教测试.jpg'})
    await page.keyboard.press('Escape')
    await openStage(page,/问题设计/)
    await Promise.all([answer(),page.getByRole('button',{name:'逐题诊断'}).first().click()])
    console.log(errors)
  }finally{await browser.close()}
}
void main()
