import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {extname,resolve,sep} from "node:path";
import {chromium} from "playwright";
const root=process.cwd(),types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8"};
const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname),file=resolve(root,"."+pathname);if(!file.startsWith(root+sep))throw Error("Invalid path");const body=await readFile(file);res.writeHead(200,{"content-type":types[extname(file)]||"application/octet-stream"});res.end(body)}catch{res.writeHead(404);res.end("Not found")}});
await new Promise(r=>server.listen(4177,"127.0.0.1",r));let browser;
try{browser=await chromium.launch({headless:true,args:["--autoplay-policy=no-user-gesture-required"]});const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto("http://127.0.0.1:4177/video-studio.html");await page.getByRole("button",{name:"＋ Add title"}).click();assert.equal(await page.locator("#titles .clip").count(),1);await page.locator("#titleText").fill("OpenCreative test");await page.getByRole("button",{name:"Apply title settings"}).click();const [project]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Save project"}).click()]);assert.equal(project.suggestedFilename(),"opencreative-video-project.ocvideo");await page.locator("#size").selectOption("1080x1920");assert.equal(await page.locator("#screen").evaluate(c=>c.width),1080);assert.equal(await page.locator("#screen").evaluate(c=>c.height),1920);assert.deepEqual(errors,[]);console.log("Video Studio browser smoke test: PASS (mobile layout, title editing, project export, portrait canvas)")}
finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
