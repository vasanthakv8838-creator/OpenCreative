import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../studio-hub.html',import.meta.url),'utf8');
test('Studio Hub exposes project, asset and backup workflows',()=>{
  for(const token of ['OpenCreativeProjectBundle','OpenCreativeWorkspaceBackup','MAX_FILE=8*1024*1024','MAX_ASSETS=80','localStorage','exportAll','importProject','duplicate','Link assets'])
    assert.ok(html.includes(token),`missing Studio Hub capability: ${token}`);
  assert.match(html,/studio-hub\.html/);
  assert.match(html,/No selected files are uploaded|local storage/i);
});
test('Studio Hub inline JavaScript parses',()=>{
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,1);
  assert.doesNotThrow(()=>new vm.Script(scripts[0][1]));
});
