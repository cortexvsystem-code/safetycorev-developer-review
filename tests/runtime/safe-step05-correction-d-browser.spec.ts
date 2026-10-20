import { test, expect } from '@playwright/test';

const base = process.env.SCV_RUNTIME_URL;
const carrier = process.env.SCV_TEST_CARRIER_ID;
const driver = process.env.SCV_TEST_DRIVER_ID;
const application = process.env.SCV_TEST_APPLICATION_ID;
const historical = process.env.SCV_TEST_HISTORICAL_APPLICATION_ID;
function req(name:string,value?:string){ if(!value) throw new Error(`Missing ${name}`); return value; }

test.beforeEach(()=>{ req('SCV_RUNTIME_URL',base); req('SCV_TEST_CARRIER_ID',carrier); req('SCV_TEST_DRIVER_ID',driver); req('SCV_TEST_APPLICATION_ID',application); });

test('canonical Recruiting row opens exact server-only applicant cycle', async({page})=>{
  await page.goto(`${base}/carriers/${carrier}/recruiting`);
  await expect(page.getByText(driver!,{exact:false}).first()).toBeVisible();
  await page.getByText(driver!,{exact:false}).first().click();
  await expect(page).toHaveURL(new RegExp(`applicationId=${encodeURIComponent(application!)}`));
  await expect(page.getByText(/SOURCE_UNAVAILABLE/i)).toHaveCount(0);
});

test('Carrier Applications paginates canonical queue and preserves exact cycle', async({page})=>{
  await page.goto(`${base}/carrier/${carrier}?tab=applications`);
  await expect(page.getByText(/SERVER AUTHORITY/i)).toBeVisible();
  await expect(page.getByRole('button',{name:'Next'})).toBeVisible();
  const row=page.getByText(application!,{exact:false}).first();
  await expect(row).toBeVisible();
  await row.click({button:'right'});
  await page.getByRole('button',{name:/Process exact application cycle/i}).click();
  await expect(page).toHaveURL(new RegExp(`applicationId=${encodeURIComponent(application!)}`));
});

test('Paper Manual is truthfully disabled in canonical H0 Applicant Process', async({page})=>{
  await page.goto(`${base}/carriers/${carrier}/applicants/${driver}?applicationId=${encodeURIComponent(application!)}`);
  const paper=page.getByRole('button',{name:/Paper \/ Manual.*SOURCE NOT CONNECTED/i});
  await expect(paper).toBeVisible();
  await expect(paper).toBeDisabled();
});

test('Documents retains exact canonical driver/carrier/application context', async({page})=>{
  await page.goto(`${base}/carriers/${carrier}/applicants/${driver}?applicationId=${encodeURIComponent(application!)}`);
  await page.getByRole('button',{name:/Documents/i}).click();
  await expect(page).toHaveURL(new RegExp(`driverId=${encodeURIComponent(driver!)}.*carrierId=${encodeURIComponent(carrier!)}.*applicationId=${encodeURIComponent(application!)}`));
  await expect(page.getByText(driver!,{exact:false}).first()).toBeVisible();
  await expect(page.getByText(/NOT_CONNECTED|not uploaded|local only/i).first()).toBeVisible();
});

test('historical application stays exact when configured', async({page})=>{
  test.skip(!historical,'SCV_TEST_HISTORICAL_APPLICATION_ID not configured');
  await page.goto(`${base}/carrier/${carrier}?tab=applications`);
  const row=page.getByText(historical!,{exact:false}).first();
  await row.click({button:'right'});
  await page.getByRole('button',{name:/Process exact application cycle/i}).click();
  await expect(page).toHaveURL(new RegExp(`applicationId=${encodeURIComponent(historical!)}`));
});

test('responsive canonical workflow viewports', async({page})=>{
  for(const vp of [{width:1920,height:1080},{width:1440,height:900},{width:1280,height:800},{width:430,height:932},{width:390,height:844}]){
    await page.setViewportSize(vp);
    await page.goto(`${base}/carriers/${carrier}/applicants/${driver}/application?staff=1&applicationId=${encodeURIComponent(application!)}`);
    await expect(page.locator('body')).not.toHaveCSS('overflow-x','scroll');
    await expect(page.getByText(/Data Completeness|Readiness/i).first()).toBeVisible();
  }
});
