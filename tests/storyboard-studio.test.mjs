import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../storyboard-studio.html',import.meta.url),'utf8');
test('Storyboard Studio provides production planning workflows',()=>{
  for(const token of ['OpenCreativeStoryProject','Continuity inspector','Characters','Locations','Props','Export shot list CSV','Print / Save PDF','MAX_IMAGE=4*1024*1024','MAX_PROJECT=18*1024*1024','dataTransfer','localStorage'])
    assert.ok(html.includes(token),`missing feature: ${token}`);
  assert.match(html,/storyboard-studio\.html/);
});
test('Storyboard Studio inline JavaScript parses',()=>{
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  assert.doesNotThrow(()=>new vm.Script(scripts[0][1]));
});
