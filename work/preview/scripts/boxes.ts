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
    async function shot(name:string){
      for(const width of [1470,390,320]){
        await page.setViewportSize({width,height:width<500?844:833})
        await page.waitForTimeout(65); if(name==='1-1'){assert.ok(await page.evaluate(()=>document.querySelector('.topic-assistant-button')!.getBoundingClientRect().bottom<=document.querySelector('.topic-sample-button')!.getBoundingClientRect().top || document.querySelector('.topic-assistant-button')!.getBoundingClientRect().right<=document.querySelector('.topic-sample-button')!.getBoundingClientRect().left))}
        const m=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,document.body.scrollHeight,...Array.from(document.querySelectorAll('table,button,nav, [role=tablist],.overflow-x-auto')).filter(e=>e.scrollWidth>e.clientWidth+3 && e.clientWidth>5).map(e=>e.tagName+e.textContent?.slice(0,7))])
        const bad=await page.evaluate(()=>Array.from(document.querySelectorAll('input:not([type=hidden],[type=checkbox],[type=file],[type=radio],[type=range]),textarea,select')).filter(e=>e.clientWidth>0 && (getComputedStyle(e).borderTopWidth==='0px'||getComputedStyle(e).backgroundImage.includes('gradient'))).length); if(bad)console.log('MISSING',name,bad)
        console.log(name,width,...m)
        await page.screenshot({path:'../../outputs/输入框实测/'+name+'-'+width+'.jpg',quality:90,fullPage:name.startsWith('1-')})
      }
      await page.setViewportSize({width:1920,height:990})
    }
    for(let i=0;i<6;i++){
      await page.locator('.course-main-nav-item').nth(i).click()
      await page.waitForSelector('[data-stage="'+i+'"]')
      if(i===3)await page.getByRole('button',{name:'新建访谈记录',exact:true}).first().click()
      const dirs=page.locator('.course-directory-item')
      if(i===4){await shot('5-0');await page.getByText('分章编辑',{exact:true}).click()}
      for(let j=0;j<await dirs.count();j++){
        await dirs.nth(j).click()
        await page.waitForSelector('[data-part="'+j+'"]')
        await page.waitForTimeout(40)
        if(i===4)assert.equal(await page.locator('[id^=report-chapter-]:visible').count(),1)
        await shot((i+1)+'-'+(j+1))
      }
    }
    await page.goto(baseUrl+'/teacher',{waitUntil:'domcontentloaded'})
    await page.waitForSelector('[role=tab]')
    for(let i=0;i<5;i++){await page.getByRole('tab').nth(i).click();await page.locator('[role=tablist]').evaluate(e=>e.scrollIntoView());await shot('T-'+(i+1))}
    console.log('errors',errors)
  }finally{await browser.close()}
}
void main()
