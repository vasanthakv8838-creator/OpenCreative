import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";
const root=process.cwd(),types={".html":"text/html; charset=utf-8"};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname),file=resolve(root,"."+pathname);if(!file.startsWith(root+sep))throw Error("Invalid path");res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});res.end(await readFile(file))}catch{res.writeHead(404);res.end("Not found")}});
await new Promise(r=>server.listen(4182,"127.0.0.1",r));let browser;
try{
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true}),errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.goto("http://127.0.0.1:4182/character-3d-studio.html");
 await page.locator("#view").waitFor();
 assert.equal(await page.locator("#joint option").count(),13);
 await page.locator("#joint").selectOption("elbowL");
 await page.locator("#depth").evaluate(el=>{el.value="0.8";el.dispatchEvent(new Event("input",{bubbles:true}))});
 const depth=await page.locator("#depth").inputValue();assert.equal(depth,"0.8");
 const [pose]=await Promise.all([page.waitForEvent("download"),page.locator("#json").click()]);
 assert.equal(pose.suggestedFilename(),"opencreative-3d-pose.json");
 const [png]=await Promise.all([page.waitForEvent("download"),page.locator("#png").click()]);
 assert.equal(png.suggestedFilename(),"opencreative-3d-pose.png");
 await page.locator("#reset").click();assert.equal(await page.locator("#depth").inputValue(),"0");
 assert.deepEqual(errors,[]);
 console.log("3D Character Pose Studio browser smoke test: PASS (390px viewport, 13 joints, depth control, reset and JSON/PNG exports)");
} finally {if(browser)await browser.close();await new Promise(r=>server.close(r))}
