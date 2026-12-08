import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const html=await readFile(new URL("../scene-studio.html",import.meta.url),"utf8");
test("Scene Studio embeds syntactically valid JavaScript",()=>{const scripts=[...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];assert.equal(scripts.length,1);assert.doesNotThrow(()=>new vm.Script(scripts[0][1]));});
test("Scene Studio exposes a real WebGL canvas and core scene tools",()=>{for(const text of ["getContext(\"webgl\"","uMVP","perspective(","lookAt(","sphereMesh","cubeMesh","planeMesh","Orbit distance","opencreative-scene","application/json","toDataURL(\"image/png\")"])assert.ok(html.includes(text),`missing ${text}`);});
test("Scene import validates format, object count and transform bounds",()=>{assert.match(html,/data\.format!==\"opencreative-scene\"/);assert.match(html,/data\.objects\.length>200/);assert.match(html,/Math\.abs\(v\)>10000/);});
test("Scene editor has touch viewport and bounded local project import",()=>{assert.match(html,/touch-action:none/);assert.match(html,/f\.size>5\*1024\*1024/);assert.match(html,/max-width:650px/);});
