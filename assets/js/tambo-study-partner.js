/* Tambo Study Partner — contextual course tutor. No API secrets in the browser.
   Conversation is kept only in memory until the learner closes the tab. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const conf=window.TKZ_ACCOUNT_CONFIG||{};
  const form=$('tambo-form'),input=$('tambo-question'),feed=$('tambo-chat'),send=$('tambo-send');
  if(!form||!input||!feed||!send||!conf.url||!conf.publishableKey||!window.supabase?.createClient)return;
  const db=window.supabase.createClient(conf.url,conf.publishableKey,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
  });
  let history=[],activeLesson='',busy=false;
  const tools={
    'coding-software-development': ['A laptop and reliable browser','Python 3 (from python.org)','A simple editor such as VS Code or IDLE','A terminal and a folder for your .py files'],
    'web-design-development': ['A laptop and modern web browser','A text editor such as VS Code','Browser developer tools','A folder for HTML, CSS and JavaScript'],
    'artificial-intelligence': ['A laptop, internet connection and web browser','A basic notes editor or notebook','Python and Google Colab for optional introductory coding','Use only approved, age-appropriate AI accounts under school guidance'],
    'cybersecurity': ['A laptop and updated web browser','Your device security settings','A note-taking app','Only school-approved, legal and isolated practice environments'],
    'mobile-app-development': ['A laptop and modern web browser','A code editor','An approved beginner app-development tool','Android Studio only if your computer meets its requirements'],
    'digital-marketing': ['A laptop and modern web browser','A document editor and spreadsheet','A design tool such as Canva','An approved practice or demonstration account; do not publish personal student data'],
    'data-analysis-fundamentals': ['A laptop','Google Sheets or Microsoft Excel','A calculator and web browser','Small fictional datasets for safe practice'],
    'data-science': ['A laptop and modern browser','Python 3 or Google Colab','Pandas and Matplotlib for data exercises','Fictional or openly licensed datasets'],
    'digital-entrepreneurship': ['A laptop and browser','A document editor and spreadsheet','A simple design or prototyping tool','A notebook for business models and customer research']
  };
  const status=$('tambo-status');
  function setStatus(value){status.textContent=value;}
  function bubble(role,text){
    const msg=document.createElement('div');msg.className='tambo-message tambo-'+role;
    const label=document.createElement('strong');label.textContent=role==='assistant'?'Tambo Study Partner':'You';
    const body=document.createElement('p');body.textContent=text;
    msg.append(label,body);feed.appendChild(msg);
    feed.scrollTop=feed.scrollHeight;
  }
  function current(){return window.TKZ_STUDY_CONTEXT||null;}
  function renderContext(){
    const ctx=current();if(!ctx)return;
    const id=ctx.courseId+':'+ctx.week;
    if(id===activeLesson)return;
    activeLesson=id;history=[];feed.replaceChildren();
    $('tambo-lesson-label').textContent=ctx.courseName+' · Week '+ctx.week+' — '+ctx.lessonTitle;
    bubble('assistant',"Hello! I'm Tambo Study Partner, your AI learning companion. We can study this week's lesson together. Choose a question below, or type your own. I can make mistakes, so check important answers with your teacher.");
    const list=$('tambo-tools');list.replaceChildren();
    const items=tools[ctx.courseId]||['A laptop','A modern browser','A document editor or notebook','Tools recommended in your current TKZ lesson'];
    for(const item of items){const li=document.createElement('li');li.textContent=item;list.appendChild(li);}
    setStatus('Your questions will stay focused on this one 12-week course.');
  }
  window.addEventListener('tkz:lesson-changed',renderContext);
  renderContext();
  async function ask(question){
    if(busy)return;
    const ctx=current();if(!ctx){setStatus('Open a lesson first.');return;}
    question=question.trim();
    if(question.length<2||question.length>900){setStatus('Enter between 2 and 900 characters.');return;}
    busy=true;send.disabled=true;input.disabled=true;
    bubble('user',question);setStatus('Tambo Study Partner is preparing a lesson-focused answer…');
    const currentHistory=history.slice(-6);
    try {
      const {data,error}=await db.auth.getSession();
      if(error||!data?.session?.access_token)throw new Error('Your student session has expired. Sign in again.');
      const response=await fetch(conf.url+'/functions/v1/tambo-study-partner',{
        method:'POST',
        headers:{
          'content-type':'application/json',
          'authorization':'Bearer '+data.session.access_token,
          'apikey':conf.publishableKey
        },
        body:JSON.stringify({
          courseId:ctx.courseId,courseName:ctx.courseName,week:ctx.week,
          lessonTitle:ctx.lessonTitle,lessonContext:ctx.lessonContext||'',
          question,history:currentHistory
        }),
        signal:AbortSignal.timeout(36000)
      });
      const result=await response.json().catch(()=>({}));
      if(!response.ok||typeof result.answer!=='string')throw new Error(result.error||'The AI tutor cannot respond right now.');
      if(activeLesson!==ctx.courseId+':'+ctx.week)return;
      bubble('assistant',result.answer);
      history.push({role:'user',content:question},{role:'assistant',content:result.answer});
      history=history.slice(-8);
      setStatus('Use the answer as guidance; practise the example yourself and verify important facts.');
    }catch(err){
      if(activeLesson===ctx.courseId+':'+ctx.week){
        const errorMessage=err?.name==='TimeoutError'?'The response timed out. Please retry.':
          (err?.message||'The tutor is temporarily unavailable.');
        bubble('assistant',errorMessage);
        setStatus('AI answers are unavailable right now. Your weekly lesson and recommended tools remain accessible.');
      }
    }finally{busy=false;send.disabled=false;input.disabled=false;input.focus();}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();const question=input.value;input.value='';ask(question);
  });
  for(const button of document.querySelectorAll('[data-tambo-ask]')){
    button.addEventListener('click',()=>ask(button.getAttribute('data-tambo-ask')||''));
  }
  $('tambo-reset').addEventListener('click',()=>{
    history=[];feed.replaceChildren();activeLesson='';renderContext();
  });
  db.auth.onAuthStateChange(event=>{
    if(event==='SIGNED_OUT'){history=[];feed.replaceChildren();setStatus('Sign in to continue studying.');}
  });
})();