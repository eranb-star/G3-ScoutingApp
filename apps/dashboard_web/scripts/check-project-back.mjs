import assert from 'node:assert/strict'

// Run with a signed-in, touch-enabled Chrome QA page on /work.
// The fixture must contain a task below the fold. Never mutate the task.
export async function checkProjectBack(page,title){
 const open=page.locator('details.sf .sf-row').filter({hasText:title}).getByRole('button',{name:/^(Open task|פתיחת משימה)$/})
 const back=page.getByRole('button',{name:/^(Back|חזרה)$/})
 const target=page.locator('.task-row.is-focused')
 const cdp=await page.context().newCDPSession(page)
 try{
  for(const mode of ['hold','touch','mouse','keyboard','loading']){
   let release
   const gate=new Promise(resolve=>{release=resolve})
   const delay=async route=>{await gate;await route.fallback()}
   const pattern='**/rest/v1/rpc/project_review_context*'
   if(mode==='loading')await page.route(pattern,delay)
   try{
    await open.click()
    if(mode!=='loading'){
     await target.waitFor({timeout:10000})
     if(mode==='touch'){
      await page.waitForFunction(()=>{const el=document.querySelector('.task-row.is-focused')
       return el&&el.getBoundingClientRect().top<innerHeight&&el.getBoundingClientRect().bottom>0&&scrollY>0
      },null,{timeout:3000})
     }
    }
    await back.scrollIntoViewIfNeeded()
    if(mode==='touch')await back.tap()
    if(mode==='mouse')await back.click()
    if(mode==='keyboard')await back.press('Enter')
    if(mode==='hold'||mode==='loading'){
     const rect=await back.boundingBox()
     assert.ok(rect)
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]})
     if(mode==='loading'){
      assert.equal(await target.count(),0)
      release()
      await target.waitFor({timeout:10000})
     }
     // Hold a real touch across the old 80 ms scroll timer.
     await page.waitForTimeout(140)
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    await page.waitForURL(url=>url.pathname==='/work',{timeout:3000})
    await open.waitFor({timeout:10000})
    console.log('PASS',page.viewportSize().width,mode)
   }finally{
    release()
    if(mode==='loading')await page.unroute(pattern,delay)
   }
  }
 }finally{await cdp.detach()}
}
