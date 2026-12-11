import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";
const root=process.cwd(),types={".html":"text/html; charset=utf-8"};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname),file=resolve(root,"."+pathname);if(!file.startsWith(root+sep))throw Error("Invalid path");res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});res.end(await readFile(file))}catch{res.writeHead(404);res.end("Not found")}});
await new Promise(r=>server.listen(4178,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4178/storyboard-studio.html");
 await page.locator("#projectName").fill("Smoke Test Film");await page.locator("#projectName").dispatchEvent("change");
 await page.locator("#addCharacter").click();await page.locator("#entityForm [name=name]").fill("Mira");await page.locator("#entityForm [name=description]").fill("Red jacket, short hair");await page.locator("#entityForm button.primary").click();
 await page.locator("#addLocation").click();await page.locator("#entityForm [name=name]").fill("Train station");await page.locator("#entityForm [name=description]").fill("Platform at dawn");await page.locator("#entityForm button.primary").click();
 await page.locator("#addShot").click();await page.locator("#shotForm [name=title]").fill("Arrival");await page.locator("#shotForm [name=description]").fill("Mira enters the station.");await page.locator("#shotForm [name=location]").selectOption({label:"Train station"});await page.locator("#shotForm [name=characters]").selectOption({label:"Mira"});await page.locator("#shotForm [name=continuity]").fill("Keep red jacket zipped.");await page.locator("#shotForm button[type=submit]").click();
 assert.equal(await page.locator(".shot").count(),1);assert.equal(await page.locator("#warningCount").textContent(),"0");
 const [bundle]=await Promise.all([page.waitForEvent("download"),page.locator("#exportProject").click()]);assert.match(bundle.suggestedFilename(),/\.ocstory$/);
 const [csv]=await Promise.all([page.waitForEvent("download"),page.locator("#exportCsv").click()]);assert.equal(csv.suggestedFilename(),"opencreative-shot-list.csv");
 await page.reload();assert.equal(await page.locator(".shot").count(),1);assert.equal(await page.locator("#projectName").inputValue(),"Smoke Test Film");
 assert.deepEqual(errors,[]);
 console.log("Storyboard Studio browser smoke test: PASS (mobile layout, production bible, shot creation, continuity checks, exports and reload persistence)");
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
