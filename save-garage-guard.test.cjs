'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const g=require('./save-garage-guard.cjs');
test('blocks save editor while gameplay is active or starts during the check',async()=>{const sessions=new Map(),launching=new Set();await g.requireEditorMayOpen({sessions,launching,checkRuntime:async()=>false});sessions.set('gta-vi',1);await assert.rejects(g.requireEditorMayOpen({sessions,launching,checkRuntime:async()=>false}),/Close GTA VI/);sessions.clear();await assert.rejects(g.requireEditorMayOpen({sessions,launching,checkRuntime:async()=>true}),/Close GTA VI/);await assert.rejects(g.requireEditorMayOpen({sessions,launching,checkRuntime:async()=>{launching.add('fastermp');return false}}),/Close GTA VI/)});
test('blocks launch while Save Garage is opening or open',()=>{assert.doesNotThrow(()=>g.requireGameMayStart({isOpen:()=>false}));assert.throws(()=>g.requireGameMayStart({isOpen:()=>true}),/Close Save Garage/)});
