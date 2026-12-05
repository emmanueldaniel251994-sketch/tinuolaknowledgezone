#!/usr/bin/env node
// Validate 9 TKZ paths × 12 weeks, no instructor-only data in the exported KB.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
const file=path.join(dir,'curriculum.json');
if(!fs.existsSync(file)){
  console.error('Missing curriculum.json. Run node local-ai/sync-curriculum.mjs first.');
  process.exit(1);
}
const db=JSON.parse(fs.readFileSync(file,'utf8'));
const entries=Object.entries(db);
if(entries.length!==9)throw Error('Expected 9 learning paths, found '+entries.length);
const allowed=['week','title','objective','notes','workedExample','practice','assignment','glossary'];
for(const [id,c] of entries){
  if(!Array.isArray(c.weeks)||c.weeks.length!==12)throw Error(id+' has an invalid week count');
  for(const [i,w] of c.weeks.entries()){
    if(w.week!==i+1)throw Error(id+' week numbering is incorrect');
    for(const key of Object.keys(w)){
      if(!allowed.includes(key))throw Error('Unexpected curriculum field: '+key);
    }
    if(typeof w.title!=='string'||!w.title.trim())throw Error('Missing week title');
    if(JSON.stringify(w).match(/"teacherTips?"\s*:/i))throw Error('Instructor-only content leaked');
  }
}
console.log('PASS: '+entries.length+' learning paths, '+entries.length*12+' weeks, no instructor-only fields');
