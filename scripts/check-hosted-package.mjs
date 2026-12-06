import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync,readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const path=resolve('dist/drizzle');
const journal=JSON.parse(readFileSync(resolve(path,'meta/_journal.json'),'utf8'));
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');
const shipped=readdirSync(path).filter(name=>name.endsWith('.sql')).sort();
assert.deepEqual(journal.entries.map(entry=>entry.tag+'.sql'),shipped);
for(const name of shipped){
 const sql=readFileSync(resolve(path,name),'utf8');
 for(const statement of sql.split('--> statement-breakpoint'))if(statement.trim())db.exec(statement);
}
for(const name of ['app_users','scroll_accounts','scroll_sessions','scroll_student_profiles','scroll_verified_teachers','scroll_teacher_drafts','scroll_teacherdesk_codes','scroll_teacherdesk_inquiries']){
 assert.ok(db.prepare('SELECT name FROM sqlite_master WHERE type=? AND name=?').get('table',name),`${name} missing`);
}
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
const hosting=JSON.parse(readFileSync('dist/.openai/hosting.json','utf8'));
assert.equal(hosting.d1,'DB');assert.ok(hosting.project_id);assert.equal(hosting.static,undefined);
assert.ok(readFileSync('dist/server/index.js','utf8').includes('export default'));
console.log('Packaged migration journal and all SQL applied in order; Worker, manifest and native tables verified.');
