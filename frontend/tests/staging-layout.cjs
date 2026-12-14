// Supply a staging origin and Playwright storage states for provisioned QA accounts.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const routes = { customer:['/account','/bookings'], admin:['/admin','/admin/tours','/admin/bookings'], staff:['/staff','/staff/checkpoints','/staff/manifest'] };

async function run() {
  const baseURL = new URL(process.env.STAGING_URL).origin;
  const output = await fs.mkdtemp(path.join(require('node:os').tmpdir(),'tour-ostad-qa-'));
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const [role,paths] of Object.entries(routes)) {
      const storageState = process.env[role.toUpperCase()+'_STORAGE_STATE'];
      assert.ok(storageState,'Missing session for '+role);
      const context = await browser.newContext({baseURL,storageState});
      const page = await context.newPage();
      for(const width of [360,768,1440]) {
        await page.setViewportSize({width,height:900});
        for(const route of paths) {
          const response = await page.goto(route);
          assert.equal(response.status(),200,route);
          assert.equal(new URL(page.url()).pathname,route,'Unexpected redirect from '+route);
          const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
          await page.screenshot({path:path.join(output,role+'-'+route.split('/').pop()+'-'+width+'.png')});
          assert.ok(overflow<=1,route+' overflows by '+overflow+'px');
        }
      }
      await context.close();
    }
    console.log('Protected-route viewport checks passed in Chrome',browser.version());
  } finally {console.log('Local QA evidence:',output);await browser.close();}
}
run().catch(error=>{console.error(error.message);process.exitCode=1;});
