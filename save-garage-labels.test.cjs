'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ui='D:\\NEXAVERSE\\Installer Builds\\nexa-anime-prepacked\\resources\\save-garage\\app\\ui';
test('ROSE-facing text keeps the existing save API and translated labels',()=>{const js=fs.readFileSync(path.join(ui,'app.js'),'utf8');assert.match(js,/vodka:\s*'ROSE'/);assert.match(js,/Put it in ROSE’s saves/);assert.match(js,/api\/vodka\/status/);assert.doesNotMatch(js,/VODKA/);for(const f of fs.readdirSync(path.join(ui,'i18n')).filter(x=>x.endsWith('.json'))){const data=JSON.parse(fs.readFileSync(path.join(ui,'i18n',f),'utf8'));assert.ok(data['ROSE on this PC'],f+' is missing the ROSE label');assert.doesNotMatch(data['ROSE on this PC'],/VODKA/)}});
