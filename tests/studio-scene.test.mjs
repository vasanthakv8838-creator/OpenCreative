import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
const html=await readFile(new URL("../scene-studio.html",import.meta.url),"utf8");
test("Scene Studio embeds syntactically valid JavaScript",()=>{const source=html.split("<script>")[1]?.split("</script>")[0];assert.ok(source);assert.doesNotThrow(()=>new vm.Script(source));});
test("Scene Studio exposes a real WebGL canvas and core scene tools",()=>{for(const text of ['getContext("webgl"',"uMVP","perspective(","lookAt(","sphereMesh","cubeMesh","planeMesh","idx.push(a,a+1,b,b,a+1,b+1)","Orbit distance","opencreative-scene","application/json",'toDataURL("image/png")'])assert.ok(html.includes(text),`missing ${text}`);});
test("Scene import validates format, object count and transform bounds",()=>{assert.ok(html.includes('data.format!=="opencreative-scene"'));assert.ok(html.includes("data.objects.length>200"));assert.ok(html.includes("Math.abs(v)>10000"));});
test("Scene editor has touch viewport and bounded local project import",()=>{assert.ok(html.includes("touch-action:none"));assert.ok(html.includes("f.size>5*1024*1024"));assert.ok(html.includes("max-width:650px"));});
