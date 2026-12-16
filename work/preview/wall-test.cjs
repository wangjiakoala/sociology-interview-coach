const {chromium}=require('@playwright/test');
(async()=>{let b=await chromium.launch({channel:'chrome'});try{let p=await b.newPage();await p.goto('http://127.0.0.1:3187/teacher/screen?demo=1');await p.waitForSelector('.wall-ring');await p.waitForTimeout(350)
for(const [width,height] of [[1920,1080],[1366,768],[1280,720],[1324,788],[1024,768],[390,844]]){await p.setViewportSize({width,height});await p.waitForTimeout(120);console.log(width,height,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...Array.from(document.querySelectorAll('.wall-mid section')).map(e=>e.scrollHeight-e.clientHeight)]));if(width===1920)await p.screenshot({path:'../../outputs/课堂学情数据大屏.png'})}
}finally{await b.close()}})()
