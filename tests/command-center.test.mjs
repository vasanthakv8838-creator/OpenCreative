import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const html=fs.readFileSync(new URL("../opencreative-command-center.html",import.meta.url),"utf8");
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(x=>x[1]);
test("Command Center script parses and catalog contains unique tools",()=>{
 assert.equal(scripts.length,1);assert.doesNotThrow(()=>new vm.Script(scripts[0]));
 const ids=[...scripts[0].matchAll(/\{id:"([^"]+)"/g)].map(x=>x[1]);
 assert.ok(ids.length>=12);assert.equal(new Set(ids).size,ids.length);
});
test("launcher supports local preferences, search, filters and portable settings",()=>{
 for(const token of ["opencreative.command-center.v1","localStorage","data-filter","data-favorite","data-open","opencreative-launcher-settings-v1","Ctrl","Escape","URL.createObjectURL"]) assert.ok(html.includes(token),"missing "+token);
 assert.doesNotMatch(scripts[0],/fetch\s*\(/);
});
test("catalog destinations and capability disclosures are explicit",()=>{
 for(const file of ["creative-workbench.html","studio-pro.html","creative-lab.html","video-studio.html","storyboard-studio.html","scene-studio.html","character-3d-studio.html","productivity.html","portal.html","creative-api-integration.html"]) assert.ok(html.includes(file),"missing destination "+file);
 assert.match(html,/does not imply that hosted AI, cloud sync, or collaboration is active/);
});
