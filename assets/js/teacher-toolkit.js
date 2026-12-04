(() => {
'use strict';
const $=id=>document.getElementById(id);
const courses=window.TKZ_PORTAL_COURSES||[];
const courseSelect=$('tool-course'),weekSelect=$('tool-week'),plan=$('tool-plan');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=String(text);if(cls)e.className=cls;return e;};
const add=(parent,tag,text,cls)=>{const node=el(tag,text,cls);parent.appendChild(node);return node;};
const items=(parent,array)=>{const ul=add(parent,'ul');for(const item of array||[])add(ul,'li',item);};
const section=(title)=>{const s=add(plan,'section');add(s,'h3',title);return s;};
function material(course,week){
 const library=course.id==='coding-software-development'?window.TKZ_PYTHON_EXTENDED:(window.TKZ_EXTENDED_COURSES||{})[course.id];
 return library&&library[week];
}
function setWeeks(){
 weekSelect.replaceChildren();
 for(let i=1;i<=12;i++){const w=courses.find(c=>c.id===courseSelect.value)?.weeks[i-1];const opt=el('option','Week '+i+(w?' — '+w.title:''));opt.value=String(i);weekSelect.appendChild(opt);}
 render();
}
function render(){
 const course=courses.find(c=>c.id===courseSelect.value),n=Number(weekSelect.value);
 plan.replaceChildren();
 if(!course||!n){add(plan,'p','No lesson materials available.');return;}
 const w=course.weeks[n-1],pack=material(course,n);
 add(plan,'p',course.name+' · Week '+n,'tool-kicker');
 add(plan,'h2',pack?.title||w.title);
 add(plan,'p',course.description,'tool-muted');
 const overview=add(plan,'div',null,'tool-notice');
 add(overview,'p','Audience: JSS3–SS3 | Suggested duration: 3 hours 40 minutes (adapt to your timetable) | Assessment: formative, instructor-reviewed');
 let s=section('Learning objectives');
 if(pack?.objectives?.length)items(s,pack.objectives);else items(s,[w.detail,'Explain key terminology and demonstrate a relevant example.','Complete guided and independent practice.']);
 s=section('Key terms to explain');
 if(pack?.glossary?.length)items(s,pack.glossary.map(([term,def])=>term+': '+def));
 else add(s,'p','Introduce terms used in the weekly lesson and verify understanding with simple examples.');
 s=section('Lesson delivery plan');
 const schedule=[
 'Introduction and recap (30 min): connect the new topic to familiar examples.',
 'Teacher demonstration (50 min): explain the worked example one step at a time.',
 'Guided practical (50 min): learners practise with instructor feedback.',
 'Independent task (60 min): learners apply skills and document results.',
 'Review and exit check (30 min): correct misconceptions and reflect on results.'
 ];
 items(s,schedule);
 if(pack?.lesson?.length){s=section('Lesson explanation');for(const paragraph of pack.lesson)add(s,'p',paragraph);}
 s=section('Worked example');
 if(pack?.worked){add(s,'p',pack.worked.goal);add(s,'pre',pack.worked.code);items(s,pack.worked.walkthrough);add(s,'p','Expected outcome: '+pack.worked.output);}
 else add(s,'p',w.detail);
 s=section('Guided practice');
 if(pack?.practical){add(s,'p',pack.practical.goal);items(s,pack.practical.steps);add(s,'p','Expected result: '+pack.practical.expected);}
 else add(s,'p',w.detail);
 s=section('Weekly assignment');
 if(pack?.assignment){add(s,'p',pack.assignment.task);items(s,pack.assignment.requirements);add(s,'p','Success criteria: '+pack.assignment.success);}
 else add(s,'p',w.detail);
 s=section('Assessment and differentiation');
 items(s,pack?.teacherTips?.length?pack.teacherTips:[
 'Ask learners to explain their work before marking it complete.',
 'Support younger learners with step-by-step hints.',
 'Challenge experienced learners to improve or test their solutions.'
 ]);
 add(s,'p','Assess submitted work manually; the Learning Studio practice quiz is not an official grade.');
 s=section('Knowledge check');
 if(pack?.checks?.length){const ol=add(s,'ol');for(const q of pack.checks){const li=add(ol,'li',q.question);items(li,q.options.map((opt,i)=>'ABCD'[i]+'. '+opt));}}
 else add(s,'p','Ask learners to explain one important term and demonstrate one practical step.');
 s=section('Instructor answer reference');
 if(pack?.checks?.length){items(s,pack.checks.map((q,i)=>(i+1)+'. '+q.options[q.answer]+'. '+(q.explanation||'')));}
 else add(s,'p','Review against the learning objectives and submitted project evidence.');
 add(plan,'p','Teaching plans draw on the TKZ curriculum. Practice and examples should use fictional information.','tool-muted');
}
for(const course of courses){const opt=el('option',course.name);opt.value=course.id;courseSelect.appendChild(opt);}
const requested=decodeURIComponent(location.hash.slice(1));
if(courses.some(c=>c.id===requested))courseSelect.value=requested;
courseSelect.addEventListener('change',setWeeks);weekSelect.addEventListener('change',render);
$('tool-print').addEventListener('click',()=>window.print());
setWeeks();
})();