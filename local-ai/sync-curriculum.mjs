#!/usr/bin/env node
// Export student-facing TKZ lesson materials from the website's real course catalog.
// Never include teacher-only fields in the student AI knowledge base.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '..');
const sandbox = { window: {} };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
for (const file of ['assets/js/learning-catalog.js', 'assets/js/data-levels.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox, { filename: file, timeout: 15000 });
}
const { TKZ_PORTAL_COURSES: courses, TKZ_MATERIALS: materials, TKZ_EXTENDED_COURSES: extended } = sandbox.window;
if (!Array.isArray(courses) || courses.length !== 9) throw new Error('Expected 9 published TKZ courses');
const output = {};
for (const course of courses) {
  const courseMaterials = materials?.[course.id];
  if (!Array.isArray(course.weeks) || course.weeks.length !== 12 ||
      !Array.isArray(courseMaterials) || courseMaterials.length !== 12) {
    throw new Error('Expected 12 weeks and materials for ' + course.id);
  }
  output[course.id] = {
    name: course.name,
    description: course.description,
    weeks: course.weeks.map((w, i) => {
      const m = courseMaterials[i] ?? {};
      const x = extended?.[course.id]?.[i+1] ?? {};
      // Whitelist only student-facing content. No "teacher", "teacherTips" etc.
      return {
        week: i+1, title: w.title, objective: w.detail,
        notes: typeof m.notes === 'string' ? m.notes.slice(0, 3000) : '',
        workedExample: typeof m.example === 'string' ? m.example.slice(0, 1700) : '',
        practice: typeof m.practice === 'string' ? m.practice.slice(0, 1500) : '',
        assignment: typeof m.assignment === 'string' ? m.assignment.slice(0, 1000) : '',
        glossary: Array.isArray(x.glossary) ? x.glossary.slice(0, 10) : []
      };
    })
  };
}
const destination = path.join(dir, 'curriculum.json');
fs.writeFileSync(destination, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log('Exported ' + courses.length + ' courses / ' + (courses.length*12) + ' lessons to ' + destination);
