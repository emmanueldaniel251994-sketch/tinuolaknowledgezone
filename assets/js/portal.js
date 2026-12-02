(() => {
  'use strict';
  const courses = window.TKZ_PORTAL_COURSES;
  const root = document.getElementById('portal-app');
  const loading = document.getElementById('portal-loading');
  if (!root || !Array.isArray(courses) || courses.length !== 8 || !window.TKZ_MATERIALS || courses.some(c => !Array.isArray(window.TKZ_MATERIALS[c.id]) || window.TKZ_MATERIALS[c.id].length !== 12)) {
    if (loading) loading.textContent = 'The learning materials are temporarily unavailable. Please return later.';
    return;
  }
  const $ = id => document.getElementById(id);
  const courseList = $('portal-courses');
  const weeksContainer = $('portal-weeks');
  const lesson = $('portal-lesson');
  const STORAGE_KEY = 'tkz-learning-studio-progress-v1';
  let selected = courses[0];
  let selectedWeek = 0;
  let completed = {};
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      for (const course of courses) {
        const value = saved[course.id];
        if (Array.isArray(value)) completed[course.id] = value.filter(n => Number.isInteger(n) && n >= 0 && n < 12);
      }
    }
  } catch (e) { storageAvailable = false; }
  function save() {
    if (!storageAvailable) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(completed)); }
    catch (e) { storageAvailable = false; }
  }
  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function getDone(id) { return completed[id] || []; }
  function renderCourses() {
    courseList.replaceChildren();
    courses.forEach((course, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'studio-course' + (course.id === selected.id ? ' is-active' : '');
      button.setAttribute('aria-pressed', String(course.id === selected.id));
      const count = getDone(course.id).length;
      button.innerHTML = '<span class="studio-course-symbol" aria-hidden="true">' + escapeHTML(course.symbol) + '</span><span class="studio-course-text"><strong>' + escapeHTML(course.name) + '</strong><small>' + count + ' / 12 complete</small></span>';
      button.addEventListener('click', () => {
        selected = course;
        const next = course.weeks.findIndex((_, n) => !getDone(course.id).includes(n));
        selectedWeek = next === -1 ? 11 : next;
        render();
        history.replaceState(null, '', '#'+course.id);
        $('portal-title').focus?.();
      });
      courseList.appendChild(button);
    });
  }
  function renderProgress() {
    const count = getDone(selected.id).length;
    const percent = Math.round(count / 12 * 100);
    $('portal-percent').textContent = percent + '%';
    $('portal-completed').textContent = count + ' / 12';
    $('portal-bar').style.width = percent + '%';
    $('portal-progress').setAttribute('aria-valuenow', String(percent));
    const next = selected.weeks.findIndex((_, n) => !getDone(selected.id).includes(n));
    $('portal-next').textContent = next === -1 ? 'All complete!' : 'Week ' + (next+1);
  }
  function renderWeeks() {
    weeksContainer.replaceChildren();
    selected.weeks.forEach((w, index) => {
      const done = getDone(selected.id).includes(index);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'studio-week' + (selectedWeek===index?' is-selected':'') + (done?' is-done':'');
      b.setAttribute('aria-pressed',String(selectedWeek===index));
      b.innerHTML = '<span class="studio-week-number">' + String(index+1).padStart(2,'0') + '</span><span class="studio-week-copy"><strong>' + escapeHTML(w.title) + '</strong><small>' + (done?'Completed':'Open weekly learning guide') + '</small></span><span class="studio-week-status" aria-hidden="true">' + (done?'✓':'→') + '</span>';
      b.addEventListener('click',()=>{selectedWeek=index;renderWeeks();renderLesson();lesson.focus();});
      weeksContainer.appendChild(b);
    });
  }
  function renderExtendedLesson(current, pack, done, n) {
    const safe = escapeHTML;
    const section = (title, body, extra='') => '<section class="tkz-material '+extra+'"><h4>'+title+'</h4>'+body+'</section>';
    const paragraphs = arr => arr.map(p=>'<p>'+safe(p)+'</p>').join('');
    const steps = arr => '<ol class="tkz-numbered">'+arr.map(p=>'<li>'+safe(p)+'</li>').join('')+'</ol>';
    const outcomes = '<ul class="tkz-points">'+pack.objectives.map(p=>'<li>'+safe(p)+'</li>').join('')+'</ul>';
    const glossary = '<dl class="tkz-glossary">'+pack.glossary.map(([term,def])=>'<div><dt>'+safe(term)+'</dt><dd>'+safe(def)+'</dd></div>').join('')+'</dl>';
    const example = '<h5>Learning goal</h5><p>'+safe(pack.worked.goal)+'</p><pre class="tkz-code"><code>'+safe(pack.worked.code)+'</code></pre><h5>Follow the example step by step</h5>'+steps(pack.worked.walkthrough)+'<h5>Expected result</h5><pre class="tkz-code tkz-output"><code>'+safe(pack.worked.output)+'</code></pre>';
    const practical = '<p><strong>Goal:</strong> '+safe(pack.practical.goal)+'</p>'+steps(pack.practical.steps)+'<p><strong>Check your work:</strong> '+safe(pack.practical.expected)+'</p>';
    const assignment = '<p><strong>Your task:</strong> '+safe(pack.assignment.task)+'</p><h5>Requirements</h5>'+steps(pack.assignment.requirements)+'<p><strong>Success criteria:</strong> '+safe(pack.assignment.success)+'</p><button class="studio-action-secondary tkz-copy-task" type="button" id="portal-copy-assignment">Copy assignment instructions</button><span id="portal-copy-feedback" class="tkz-copy-feedback" aria-live="polite"></span>';
    const quiz = '<div class="tkz-quiz-intro"><span class="studio-kicker-dark">CHECK YOUR UNDERSTANDING</span><h4>Quick knowledge check · 3 questions</h4><p>Choose one answer for each question and check your responses. If you miss one, revisit the explanation and try again.</p></div>'+pack.checks.map((q,i)=>'<fieldset class="tkz-quiz-options tkz-question"><legend>Question '+(i+1)+'. '+safe(q.question)+'</legend>'+q.options.map((opt,j)=>'<label class="tkz-quiz-option"><input type="radio" name="tkz-python-quiz-'+i+'" value="'+j+'"><span class="tkz-letter">'+'ABCD'[j]+'</span><span>'+safe(opt)+'</span></label>').join('')+'</fieldset>').join('')+'<button class="studio-action tkz-check-answer" type="button" id="portal-check-python">Check my answers</button><div id="portal-python-quiz-feedback" class="tkz-feedback-list" role="status" aria-live="polite"></div>';
    const guide = '<details class="tkz-instructor"><summary>Instructor guide · Teaching JSS3–SS3</summary><div>'+steps(pack.teacherTips)+'<p><strong>Suggested weekly delivery:</strong> 30 minutes recap and explanation, 50 minutes worked demonstration, 50 minutes supervised practical, 60 minutes independent assignment work, and 30 minutes feedback. Provide extra scaffolding for JSS3 and optional stretch work for SS2–SS3.</p><p><strong>Assessment:</strong> Review the actual files and the learner’s explanation. The website’s completion mark and quiz feedback are not verified grades.</p></div></details>';
    lesson.innerHTML = '<div class="studio-lesson-top"><div><p class="studio-kicker-dark">COMPLETE SELF-LEARNING COURSE · WEEK '+n+'</p><h3>'+safe(pack.title)+'</h3><p>'+safe(current.detail)+'</p></div><span class="studio-lesson-tag">'+(done?'✓ Completed':'Ready to learn')+'</span></div><div class="tkz-learning-content">'+
      section('🎯 Learning objectives',outcomes)+
      section('📚 Important terms explained',glossary)+
      section('📖 Detailed lesson notes',paragraphs(pack.lesson))+
      section('💡 Worked example · Follow each step',example,'tkz-example')+
      '<div class="tkz-full-lessons">'+section('🛠 Guided practical exercise',practical)+section('📝 Weekly assignment',assignment,'tkz-assignment')+'</div>'+
      '<section class="tkz-quiz">'+quiz+'</section>'+guide+'</div>'+
      '<div class="studio-lesson-actions"><button type="button" id="portal-toggle-complete" class="studio-action">'+(done?'Mark as not complete':'I completed this week ✓')+'</button><button type="button" id="portal-go-next" class="studio-action-secondary" '+(n===12?'disabled':'')+'>Next week →</button></div>'+
      '<p class="studio-lesson-note">Self-paced practice only. Store your project files on your own device. This page does not submit or grade assignments or issue official certificates.</p>';
    $('portal-copy-assignment').addEventListener('click', async () => {
      const assignmentText = selected.name+' — Week '+n+' — '+pack.title+'\n'+pack.assignment.task+'\n'+pack.assignment.requirements.map((r,i)=>(i+1)+'. '+r).join('\n')+'\nSuccess criteria: '+pack.assignment.success;
      try { await navigator.clipboard.writeText(assignmentText);$('portal-copy-feedback').textContent=' Assignment copied.'; }
      catch(e) { $('portal-copy-feedback').textContent=' Copy unavailable. Select the instructions above instead.'; }
    });
    $('portal-check-python').addEventListener('click', () => {
      const results = $('portal-python-quiz-feedback');
      const answers = pack.checks.map((q,i)=>lesson.querySelector('input[name="tkz-python-quiz-'+i+'"]:checked'));
      if (answers.some(x=>!x)) { results.textContent='Please answer all three questions first.';return; }
      let correct=0;
      results.replaceChildren();
      pack.checks.forEach((q,i)=>{
        const ok=Number(answers[i].value)===q.answer;
        if(ok)correct++;
        const item=document.createElement('p');
        item.className=ok?'tkz-result-correct':'tkz-result-incorrect';
        item.textContent='Question '+(i+1)+': '+(ok?'Correct. ':'Not quite. ')+'Correct answer: '+q.options[q.answer]+'. '+q.explanation;
        results.appendChild(item);
      });
      const summary=document.createElement('strong');
      summary.textContent='Your practice score: '+correct+' / '+pack.checks.length+'. This score is not stored or submitted.';
      results.prepend(summary);
    });
    $('portal-toggle-complete').addEventListener('click',()=>{
      const old=getDone(selected.id);
      completed[selected.id]=old.includes(selectedWeek)?old.filter(i=>i!==selectedWeek):[...old,selectedWeek];
      save();render();lesson.focus();
    });
    $('portal-go-next').addEventListener('click',()=>{
      if(selectedWeek<11){selectedWeek++;renderWeeks();renderLesson();lesson.focus();}
    });
  }
  function renderLesson() {
    const current = selected.weeks[selectedWeek];
    const library = selected.id === 'coding-software-development' ? window.TKZ_PYTHON_EXTENDED : (window.TKZ_EXTENDED_COURSES && window.TKZ_EXTENDED_COURSES[selected.id]);
    const extended = library && library[selectedWeek+1];
    if (extended) { renderExtendedLesson(current, extended, getDone(selected.id).includes(selectedWeek), selectedWeek+1); return; }
    const pack = window.TKZ_MATERIALS[selected.id][selectedWeek];
    const done = getDone(selected.id).includes(selectedWeek);
    const n = selectedWeek + 1;
    const safe = escapeHTML;
    lesson.innerHTML =
      '<div class="studio-lesson-top"><div><p class="studio-kicker-dark">SELF-LEARNING MODULE · WEEK ' + n + '</p><h3>' + safe(current.title) + '</h3><p>' + safe(current.detail) + '</p></div><span class="studio-lesson-tag">' + (done ? '✓ Completed' : 'Ready to learn') + '</span></div>' +
      '<div class="tkz-learning-content">' +
      '<section class="tkz-material"><h4>📖 Lesson notes</h4><p>' + safe(pack.notes) + '</p></section>' +
      '<section class="tkz-material tkz-example"><h4>💡 Worked example</h4><p>' + safe(pack.example) + '</p></section>' +
      '<div class="studio-lesson-grid"><section class="tkz-material"><h4>🛠 Guided practical exercise</h4><p>' + safe(pack.practice) + '</p><p class="tkz-tip">Tip: Try the practical task independently before reading your notes again.</p></section>' +
      '<section class="tkz-material tkz-assignment"><h4>📝 Weekly assignment</h4><p>' + safe(pack.assignment) + '</p><button class="studio-action-secondary tkz-copy-task" type="button" id="portal-copy-assignment">Copy assignment</button><span id="portal-copy-feedback" class="tkz-copy-feedback" aria-live="polite"></span></section></div>' +
      '<section class="tkz-quiz" aria-label="Self-assessment"><div class="tkz-quiz-intro"><span class="studio-kicker-dark">CHECK YOUR UNDERSTANDING</span><h4>Quick knowledge check</h4><p>Answer the question, then check your answer for immediate feedback. This is a practice check, not an official grade.</p></div>' +
      '<fieldset class="tkz-quiz-options"><legend>' + safe(pack.quiz.question) + '</legend>' + pack.quiz.options.map((opt, i) => '<label class="tkz-quiz-option"><input type="radio" name="tkz-quiz-answer" value="' + i + '"> <span class="tkz-letter">' + 'ABCD'[i] + '</span><span>' + safe(opt) + '</span></label>').join('') + '</fieldset>' +
      '<button class="studio-action tkz-check-answer" type="button" id="portal-check-answer">Check answer</button><p id="portal-quiz-feedback" class="tkz-answer-feedback" role="status" aria-live="polite"></p></section>' +
      '<details class="tkz-instructor"><summary>Instructor guide &amp; suggested teaching approach</summary><div><p>' + safe(pack.teacher) + '</p><p><strong>Suggested session:</strong> 30 minutes to introduce and demonstrate, 45 minutes of guided practice, 45 minutes of independent work, and 20 minutes of feedback and review. Adapt timing to the group.</p><p><strong>Assess using:</strong> The weekly assignment, practical exercise and short verbal explanation. Confirm results using observed work, not the learner’s self-reported completion badge.</p></div></details>' +
      '</div><div class="studio-lesson-actions"><button type="button" id="portal-toggle-complete" class="studio-action">' + (done ? 'Mark as not complete' : 'I completed this week ✓') + '</button><button type="button" id="portal-go-next" class="studio-action-secondary" ' + (selectedWeek === 11 ? 'disabled' : '') + '>Next week →</button></div>' +
      '<p class="studio-lesson-note">Completion is self-reported. Save assignment files on your own device: this website does not accept submissions or issue certificates.</p>';
    $('portal-copy-assignment').addEventListener('click', async () => {
      const text = selected.name + ' — Week ' + n + ': ' + current.title + '\nAssignment: ' + pack.assignment;
      const feedback = $('portal-copy-feedback');
      try {
        await navigator.clipboard.writeText(text);
        feedback.textContent = ' Assignment copied.';
      } catch (e) {
        feedback.textContent = ' Copy unavailable. Select and copy the assignment text above.';
      }
    });
    $('portal-check-answer').addEventListener('click', () => {
      const input = lesson.querySelector('input[name="tkz-quiz-answer"]:checked');
      const feedback = $('portal-quiz-feedback');
      if (!input) {
        feedback.textContent = 'Choose an answer before checking.';
        feedback.className = 'tkz-answer-feedback';
        return;
      }
      const correct = Number(input.value) === pack.quiz.answer;
      feedback.textContent = (correct ? '✓ Good work! ' : 'Not quite. ') + pack.quiz.feedback + (correct ? '' : ' Review the lesson notes and try again.');
      feedback.className = 'tkz-answer-feedback ' + (correct ? 'is-correct' : 'is-incorrect');
    });
    $('portal-toggle-complete').addEventListener('click', () => {
      const old = getDone(selected.id);
      completed[selected.id] = old.includes(selectedWeek) ? old.filter(i => i !== selectedWeek) : [...old, selectedWeek];
      save();
      render();
      lesson.focus();
    });
    $('portal-go-next').addEventListener('click', () => {
      if (selectedWeek < 11) {
        selectedWeek++;
        renderWeeks();
        renderLesson();
        lesson.focus();
      }
    });
  }
  function render() {
    $('portal-title').textContent = selected.name;
    $('portal-title').setAttribute('tabindex','-1');
    $('portal-description').textContent = selected.description;
    $('portal-capstone').textContent = selected.capstone;
    $('portal-syllabus').href = '/courses/' + selected.id + '.html';
    renderCourses();
    renderProgress();
    renderWeeks();
    renderLesson();
  }
  $('portal-reset').addEventListener('click',()=>{
    if (!confirm('Reset the completed weeks for '+selected.name+' on this device?')) return;
    completed[selected.id]=[];
    save();selectedWeek=0;render();
  });
  const requested = decodeURIComponent(location.hash.slice(1));
  selected = courses.find(c=>c.id===requested) || courses[0];
  const next = selected.weeks.findIndex((_,n)=>!getDone(selected.id).includes(n));
  selectedWeek=next===-1?11:next;
  window.addEventListener('hashchange',()=>{
    const course = courses.find(c=>c.id===decodeURIComponent(location.hash.slice(1)));
    if(course && course.id!==selected.id) {selected=course;selectedWeek=0;render();}
  });
  loading.hidden=true;root.hidden=false;render();
})();