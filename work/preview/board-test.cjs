const {chromium}=require('@playwright/test'),assert=require('assert')
;(async()=>{let b=await chromium.launch({channel:'chrome'});try{
let url='http://127.0.0.1:3187',make=async()=>{let p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(4500);p.on('pageerror',console.error);return p}
let t=await make(),click=async(p,name)=>p.getByRole('button',{name,exact:true}).first().click()
await t.goto(url+'/teacher');await click(t,'体验 20 人演示');await t.waitForSelector('tbody tr')
await t.screenshot({path:'../../outputs/教师数据中心.png'});await click(t,'教学大屏');await t.waitForSelector('.wall-ring');await t.waitForTimeout(400);await t.screenshot({path:'../../outputs/教师大屏.png'});await t.locator('.wall-clock a').click();await click(t,'体验 20 人演示');await t.waitForSelector('tbody tr')
await t.setViewportSize({width:390,height:844});await t.screenshot({path:'../../outputs/教师手机端.png'});console.log('mobile width',await t.evaluate(()=>document.body.scrollWidth))
await t.setViewportSize({width:1440,height:900});await click(t,'新建班级');await t.getByPlaceholder('班级名称').fill('同步测试班');await click(t,'创建班级');await t.getByText('复制课堂链接').waitFor()
let code=await t.evaluate(()=>JSON.parse(localStorage.getItem('field-teacher-rooms'))[0].code)
let people=[]
for(let i=1;i<=2;i++){
let p=await make();people.push(p);await p.goto(url+'/?course='+code)
await click(p,'载入示例')
await p.getByLabel('姓名',{exact:true}).fill('测试同学'+i)
await p.getByLabel('学号',{exact:true}).fill('T0'+i)
await p.getByLabel('班级',{exact:true}).fill('测试班')
assert(!/加入班级|班级同步/.test(await p.locator('body').innerText()))
await p.locator('.course-directory-item').nth(4).click()
await click(p,'提交教师审核')
await p.getByText('选题已提交审核',{exact:true}).waitFor()
}
await click(t,'刷新');await t.locator('tbody tr').nth(1).waitFor();assert.equal(await t.locator('tbody tr').count(),2);console.log('2 members')
await click(t,'查看与确认');await t.getByRole('tab',{name:'选题审核'}).click();await t.getByPlaceholder('对照六项判准写明依据…').fill('问题具体');await click(t,'暂存审核意见');await click(t,'发布审核结果');await t.getByText('审核结果已发布',{exact:true}).waitFor()
await t.getByRole('tab',{name:'学情总览'}).click();await t.getByLabel('指定学习环节').selectOption('1');await t.getByPlaceholder('填写确认依据和给学生的建议').fill('聚焦具体场景');await t.evaluate(()=>window.scrollTo(0,0));await t.waitForTimeout(400);await t.screenshot({path:'../../outputs/教师路径确认.png'});await click(t,'确认学习路径');await t.locator('.individual p').filter({hasText:'聚焦具体场景'}).waitFor()
for(let p of people){await p.reload();await p.waitForSelector('.topic-basic')}
await click(people[0],'过程记录');await people[0].getByText(/聚焦具体场景/).waitFor();await people[0].keyboard.press('Escape');await click(people[1],'过程记录');assert(!(await people[1].locator('body').innerText()).includes('聚焦具体场景'));await people[0].locator('.topic-basic-heading').getByText('已通过').waitFor();console.log('passed feedback and topic approval')
await t.reload();await t.locator('tbody tr').nth(1).waitFor();console.log((await t.locator('tbody tr').first().innerText()).slice(0,110))
}finally{await b.close()}})()
