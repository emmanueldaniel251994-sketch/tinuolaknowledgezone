(() => {'use strict';
const $ = id => document.getElementById(id);
const course=$('course'),week=$('week'),lesson=$('lesson'),messages=$('messages'),form=$('chat-form'),question=$('question'),send=$('send'),feedback=$('feedback');
let catalog=[],busy=false;
function bubble(role,text){const outer=document.createElement('div');outer.className='bubble '+role;const head=document.createElement('strong');head.textContent=role==='student'?'You':role==='notice'?'Status':'Tambo Study Partner';const p=document.createElement('p');p.textContent=text;outer.append(head,p);messages.append(outer);messages.scrollTop=messages.scrollHeight;}
function setBusy(flag){busy=flag;send.disabled=flag;question.disabled=flag;send.textContent=flag?'Thinking…':'Ask Tambo';}
function refreshWeek(){const c=catalog.find(x=>x.id===course.value);week.replaceChildren();if(!c)return;c.weeks.forEach((title,index)=>{const option=document.createElement('option');option.value=String(index+1);option.textContent='Week '+(index+1)+' · '+title;week.append(option)});renderLesson();}
function renderLesson(){const c=catalog.find(x=>x.id===course.value);const n=Number(week.value);lesson.textContent=c&&n?'Week '+n+' of 12: '+c.weeks[n-1]:'Choose a course and lesson.';}
course.addEventListener('change',refreshWeek);week.addEventListener('change',renderLesson);
document.querySelectorAll('[data-question]').forEach(button=>button.addEventListener('click',()=>{question.value=button.dataset.question;question.focus();}));
$('clear').addEventListener('click',()=>{messages.replaceChildren();bubble('bot','Conversation cleared. Ask about your selected lesson.');});
form.addEventListener('submit',async event=>{
event.preventDefault();if(busy)return;const text=question.value.trim();if(text.length<2){feedback.textContent='Enter at least two characters.';return;}
bubble('student',text);question.value='';setBusy(true);feedback.textContent='Processing locally on the Mac…';
try{const response=await fetch('/ask',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({courseId:course.value,week:Number(week.value),question:text})});const result=await response.json();if(!response.ok){bubble('notice',result.error||'The tutor is unavailable.');feedback.textContent='Try again when the model is ready.';}else{bubble('bot',result.answer);if(result.truncated){bubble('notice','The model reached its response limit. Ask Tambo to continue with a shorter explanation.');}feedback.textContent='Answer generated locally · '+result.model;}}
catch{bubble('notice','Could not connect to the local tutor. Check that both servers are running.');feedback.textContent='Connection failed.';}finally{setBusy(false);}
});
fetch('/courses').then(r=>{if(!r.ok)throw Error('Courses unavailable');return r.json()}).then(data=>{catalog=Array.isArray(data.courses)?data.courses:[];catalog.forEach(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.name;course.append(o)});refreshWeek();$('status').textContent=catalog.length+' TKZ learning paths · local pilot';}).catch(()=>{lesson.textContent='Could not load the TKZ curriculum. Restart the local tutor.';});
})();