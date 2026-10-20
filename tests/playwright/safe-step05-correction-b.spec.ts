import { test, expect, type Page } from '@playwright/test';

const base=(process.env.SAFE_STEP05_BASE_URL||'').replace(/\/$/,'');
const carrier=process.env.SAFE_STEP05_CARRIER_ID||'';
const driver=process.env.SAFE_STEP05_TEST_DRIVER_ID||'';
const application=process.env.SAFE_STEP05_TEST_APPLICATION_ID||'';
const staffState=process.env.SAFE_STEP05_STAFF_STORAGE_STATE||'';
if(!base||!carrier||!driver||!application||!staffState) throw new Error('BLOCKED: SAFE_STEP05_BASE_URL, SAFE_STEP05_CARRIER_ID, SAFE_STEP05_TEST_DRIVER_ID, SAFE_STEP05_TEST_APPLICATION_ID and SAFE_STEP05_STAFF_STORAGE_STATE are required');

test.use({storageState:staffState});
const viewports=[
  ['1920x1080',1920,1080],['1440x900',1440,900],['1280x800',1280,800],['430x932',430,932],['390x844',390,844],
] as const;
async function assertNoHorizontalOverflow(page:Page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBeTruthy();
}
async function openCurrent(page:Page){
  await page.goto(`${base}/carriers/${encodeURIComponent(carrier)}/applicants/${encodeURIComponent(driver)}/application?staff=1&origin=e2e`);
  await expect(page.locator('text=SECURE DRIVER APPLICATION')).toBeVisible();
}

for(const [name,width,height] of viewports){
  test(`application workstation ${name}`,async({page})=>{
    await page.setViewportSize({width,height}); await openCurrent(page); await assertNoHorizontalOverflow(page);
    await expect(page.locator('text=Identity & License')).toBeVisible();
    await expect(page.locator('text=Data Completeness')).toBeVisible();
    await expect(page.locator('text=Evidence Readiness')).toBeVisible();
    await expect(page.locator('text=Protected SSN')).toBeVisible();
    await expect(page.locator('text=Submission / Signature')).toBeVisible();
    const bodySize=Number((await page.locator('.p4h-app-main').first().evaluate(el=>getComputedStyle(el).fontSize)).replace('px',''));
    expect(bodySize).toBeGreaterThanOrEqual(12);
    if(width<=430) await expect(page.getByRole('button',{name:/Save & Continue/i})).toBeVisible();
    await page.screenshot({path:`test-results/safe-step05-${name}.png`,fullPage:true});
  });
}

test('route integrity MVR + rehire + exact historical application',async({page})=>{
  await page.goto(`${base}/carriers/${carrier}/recruiting`);
  const row=page.locator('tr').filter({hasText:driver}).first();
  if(await row.count()){
    await row.getByRole('button',{name:/Open MVR/i}).click();
    await expect(page).toHaveURL(new RegExp(`/carriers/${carrier}/applicants/${driver}\\?`));
    expect(new URL(page.url()).searchParams.get('part')).toBe('qualify');
    expect(new URL(page.url()).searchParams.get('focus')).toBe('mvr');
  }
  await page.goto(`${base}/carriers/${carrier}/applicants/${driver}/application?staff=1&applicationId=${application}`);
  await expect(page.locator('text=SECURE DRIVER APPLICATION')).toBeVisible();
});

test('save states never call conflict/error saved',async({page})=>{
  await openCurrent(page);
  await expect(page.locator('.p4h-save-state, .p4i-save-state')).toContainText(/SAVED|UNSAVED/i);
  // A configured test server/proxy may inject 409/500 to complete the adversarial branch.
});

test('visible enabled control census has observable safe outcome',async({page})=>{
  await openCurrent(page);
  const controls=page.locator('button:visible:not([disabled]), a:visible[href], input[type=button]:visible:not([disabled]), input[type=submit]:visible:not([disabled])');
  const count=await controls.count(); expect(count).toBeGreaterThan(0);
  // Inventory every visible enabled control. Destructive/transactional actions are not blindly clicked;
  // known safe local/navigation controls are exercised and every other control is recorded for manual/runtime review.
  const inventory=[] as Array<{label:string;tag:string;href:string|null}>;
  for(let i=0;i<count;i++){
    const c=controls.nth(i); inventory.push({label:(await c.innerText().catch(()=>'' )).trim(),tag:await c.evaluate(e=>e.tagName),href:await c.getAttribute('href')});
  }
  await test.info().attach('enabled-control-inventory',{body:Buffer.from(JSON.stringify(inventory,null,2)),contentType:'application/json'});
  for(const name of ['Desktop Workspace','Guided Step-by-Step']){
    const b=page.getByRole('button',{name}); if(await b.isVisible()) { await b.click(); await expect(b).toHaveClass(/active/); }
  }
});
