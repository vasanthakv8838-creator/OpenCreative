import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const html=readFileSync(new URL("../studio-pro.html",import.meta.url),"utf8");
const start=html.indexOf("<script>")+"<script>".length,end=html.lastIndexOf("</script>");
test("Studio Pro inline application parses",()=>{assert.ok(start>8);assert.ok(end>start);assert.doesNotThrow(()=>new vm.Script(html.slice(start,end)))});
test("Studio Pro exposes core editing and project workflows",()=>{for(const feature of ["Brush","Eraser","Line","Rectangle","Ellipse","Text","addImage","applyFilters","undo","redo","saveDoc","openDoc","MAX_HISTORY=30","MAX_PROJECT=40*1024*1024","opencreative-studio-pro"])assert.ok(html.includes(feature),"missing "+feature)});
test("Studio Pro bounds imported project data and image inputs",()=>{assert.match(html,/p\.layers\.length>100/);assert.match(html,/p\.width>4096/);assert.match(html,/MAX_FILE=15\*1024\*1024/)});
