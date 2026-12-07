(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const conf = window.TKZ_ACCOUNT_CONFIG || {};
  let courseData = [];
  let catalogPromise=null;
  function loadCatalog(){
    if(window.TKZ_PORTAL_COURSES && window.TKZ_DATA_LEVELS?.analysis){
      courseData=window.TKZ_PORTAL_COURSES;return Promise.resolve();
    }
    if(!catalogPromise)catalogPromise=(async()=>{
      async function include(path){
        return new Promise((resolve,reject)=>{
          const node=document.createElement('script');node.src=path;
          node.onload=resolve;node.onerror=()=>reject(new Error('Cannot load course curriculum'));
          document.head.appendChild(node);
        });
      }
      if(!window.TKZ_PORTAL_COURSES)await include('/assets/js/learning-catalog.js');
      if(!window.TKZ_DATA_LEVELS?.analysis)await include('/assets/js/data-levels.js');
      courseData=window.TKZ_PORTAL_COURSES||[];
      if(courseData.length!==9)throw new Error('Course catalogue is not ready');
    })().catch(error=>{catalogPromise=null;throw error;});
    return catalogPromise;
  }
  const sections = ['account-setup','account-login','account-password','account-dashboard'];
  const safe = s => String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const message = (value, isError=false) => {
    $('account-message').textContent = value || '';
    $('account-message').className = 'account-message' + (isError ? ' is-error' : '');
  };
  function show(id) { for (const key of sections) $(key).hidden = id !== key; }
  if (conf.enabled !== true || !conf.url || !conf.publishableKey || !/^https:\/\//.test(conf.url) || !window.supabase?.createClient) {
    show('account-setup');
    return;
  }
  const invitation = new URLSearchParams(location.hash.slice(1)).get('type') === 'invite';
  const api = window.supabase.createClient(conf.url, conf.publishableKey, {
    auth: { persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
  });
  let currentUser=null;
  let profile=null;
  let enrolments=[];
  let progress=[];
  let recovery=false;
  let renderVersion=0;
  async function refresh(){
    const version=++renderVersion;
    const { data:auth, error:authError }=await api.auth.getUser();
    if(version!==renderVersion) return;
    if(authError || !auth?.user){ currentUser=null;profile=null;show('account-login');return; }
    currentUser=auth.user;
    const {data:p,error:e}=await api.from('tkz_profiles').select('id,display_name,role,approval_status,guardian_approval_recorded').eq('id',currentUser.id).single();
    if(version!==renderVersion)return;
    if(e||!p){message('Your profile is unavailable. Please contact TKZ support.',true);show('account-dashboard');$('account-approval').hidden=false;$('account-approved').hidden=true;return;}
    profile=p;
    $('account-name').textContent=p.display_name || 'Learner';
    $('account-email').textContent=currentUser.email||'';
    show('account-dashboard');
    const approved=p.approval_status==='approved' && p.guardian_approval_recorded && p.role==='learner';
    $('account-approval').hidden=approved;
    $('account-approved').hidden=!approved;
    if(!approved){$('account-studio').hidden=true;return;}
    try{await loadCatalog();}catch(e){message('Could not load curriculum. Refresh and try again.',true);return;}
    if(version!==renderVersion)return;
    const [en,pr]=await Promise.all([
      api.from('tkz_enrollments').select('course_id,enrolled_at').eq('user_id',currentUser.id),
      api.from('tkz_progress').select('course_id,week_number,completed').eq('user_id',currentUser.id)
    ]);
    if(version!==renderVersion)return;
    if(en.error||pr.error){message('Unable to load your courses. Please retry the page.',true);return;}
    enrolments=en.data||[];
    progress=pr.data||[];
    renderCourses();
  }
  function makeCard(course, enrolled){
    const card=document.createElement('article');
    card.className='account-course';
    const completed=progress.filter(p=>p.course_id===course.id && p.completed).length;
    card.innerHTML='<span class="account-path-tag">'+safe(course.name.includes('Level 1')?'LEVEL 1':course.name.includes('Level 2')?'LEVEL 2':'TKZ LEARNING PATH')+'</span><h4>'+safe(course.name)+'</h4><p>'+safe(course.description)+'</p>';
    if(!enrolled && enrolments.length===0){
      const enroll=document.createElement('button');
      enroll.type='button';enroll.className='account-secondary';enroll.textContent='Enrol in this course';
      enroll.addEventListener('click', async()=>{
        if(enrolments.length!==0){message('You have already chosen your one 12-week learning path.',true);return;}
        if(!confirm('Choose '+course.name+' as your ONLY learning path for this 12-week programme? You cannot switch or add another course yourself.'))return;
        enroll.disabled=true;
        try{
          const {error}=await api.from('tkz_enrollments').insert({user_id:currentUser.id,course_id:course.id});
          if(error){
            if(error.code==='23505')throw new Error('You already have one learning path. Only one 12-week course is allowed.');
            throw error;
          }
          message('Your 12-week learning path is confirmed. You can now focus on this course.');
          await refresh();
        }catch(e){message('Enrolment could not be saved. '+(e.message||'Try again.'),true);enroll.disabled=false;}
      });
      card.appendChild(enroll);
    }else{
      const row=document.createElement('div');row.className='account-course-progress';
      row.innerHTML='<strong>'+completed+' / 12 weeks</strong><div role="progressbar" aria-label="Weeks completed" aria-valuenow="'+completed+'" aria-valuemin="0" aria-valuemax="12"><span style="width:'+Math.round(completed/12*100)+'%"></span></div>';
      card.appendChild(row);
      const curriculum=document.createElement('details');curriculum.className='account-week-details';
      const heading=document.createElement('summary');heading.textContent='View complete 12-week curriculum';curriculum.appendChild(heading);
      const outline=document.createElement('ol');outline.className='account-curriculum-list';
      for(let i=0;i<course.weeks.length;i++){
        const week=course.weeks[i];
        const item=document.createElement('li');
        const title=document.createElement('strong');title.textContent='Week '+(i+1)+': '+week.title;
        const detail=document.createElement('p');detail.textContent=week.detail||'';
        item.append(title,detail);outline.appendChild(item);
      }
      curriculum.appendChild(outline);
      const capstone=document.createElement('p');capstone.textContent='Final project: '+(course.capstone||'Course capstone');curriculum.appendChild(capstone);
      card.appendChild(curriculum);
      const open=document.createElement('button');open.className='account-primary';open.type='button';open.textContent='Enter learning arena ↗';
      open.addEventListener('click',()=>{
        const panel=$('account-studio');const iframe=$('account-studio-frame');
        $('account-studio-name').textContent=course.name;
        panel.hidden=false;iframe.src='/learning-studio.html?embedded=1#'+encodeURIComponent(course.id);
        panel.scrollIntoView({behavior:'smooth',block:'start'});
      });card.appendChild(open);
      const details=document.createElement('details');details.className='account-week-details';
      const summary=document.createElement('summary');summary.textContent='Track my weekly progress';details.appendChild(summary);
      const list=document.createElement('div');list.className='account-week-list';
      for(let i=0;i<12;i++){
        const week=course.weeks[i];
        const finished=progress.some(p=>p.course_id===course.id&&p.week_number===i+1&&p.completed);
        const label=document.createElement('label');label.className='account-week';
        const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=finished;
        const text=document.createElement('span');text.textContent='Week '+(i+1)+': '+week.title;
        checkbox.addEventListener('change',async()=>{
          checkbox.disabled=true;
          const {error}=await api.from('tkz_progress').upsert({
            user_id:currentUser.id,course_id:course.id,week_number:i+1,
            completed:checkbox.checked,updated_at:new Date().toISOString()
          },{onConflict:'user_id,course_id,week_number'});
          if(error){checkbox.checked=!checkbox.checked;message('Could not save progress. '+(error.message||'Please retry.'),true);}
          else{
            const index=progress.findIndex(p=>p.course_id===course.id&&p.week_number===i+1);
            const row={course_id:course.id,week_number:i+1,completed:checkbox.checked};
            if(index<0)progress.push(row);else progress[index]=row;
            message('Your course progress was securely saved.');
            renderCourses();
          }
          checkbox.disabled=false;
        });
        label.appendChild(checkbox);label.appendChild(text);list.appendChild(label);
      }
      details.appendChild(list);card.appendChild(details);
    }
    return card;
  }
  function renderCourses(){
    $('account-my-courses').replaceChildren();
    $('account-available').replaceChildren();
    const ids=new Set(enrolments.map(e=>e.course_id));
    const enrolled=courseData.filter(c=>ids.has(c.id));
    const available=enrolments.length ? [] : courseData.filter(c=>!ids.has(c.id));
    $('account-enrolled-count').textContent=enrolled.length;
    $('account-weeks-count').textContent=progress.filter(p=>p.completed&&ids.has(p.course_id)).length;
    if(!enrolled.length) {
      const p=document.createElement('p');p.className='account-empty';p.textContent='Choose one learning path from the course options below. You will study it for 12 weeks.';$('account-my-courses').appendChild(p);
    }
    const chooser=$('account-course-chooser');
    chooser.hidden=enrolments.length>0;
    if(enrolments.length){
      const p=document.createElement('p');p.className='account-empty';p.textContent='Your learning path is set for 12 weeks. Other courses are unavailable during this programme so you can focus on your chosen subject.';$('account-my-courses').prepend(p);
    }
    enrolled.forEach(c=>$('account-my-courses').appendChild(makeCard(c,true)));
    available.forEach(c=>$('account-available').appendChild(makeCard(c,false)));
  }
  $('login-form').addEventListener('submit',async event=>{
    event.preventDefault();
    const button=event.target.querySelector('button');button.disabled=true;message('');
    const form=new FormData(event.target);
    const {error}=await api.auth.signInWithPassword({email:String(form.get('email')||'').trim(),password:String(form.get('password')||'')});
    event.target.reset();button.disabled=false;
    if(error){message('Unable to sign in. Check your credentials or contact TKZ support.',true);return;}
    await refresh();
  });
  $('forgot-password').addEventListener('click',async()=>{
    const email=prompt('Enter the email address for your TKZ account:');
    if(!email)return;
    const {error}=await api.auth.resetPasswordForEmail(email.trim(),{redirectTo:location.origin+'/my-portal.html'});
    message(error?'Could not request a reset. Contact TKZ support.':'If your account exists, a password reset message will be sent.',!!error);
  });
  $('password-form').addEventListener('submit',async e=>{
    e.preventDefault();const data=new FormData(e.target);
    const pass=String(data.get('password')||'');
    if(pass.length<12||pass!==String(data.get('confirm')||'')){message('Use at least 12 characters and match both password entries.',true);return;}
    const {error}=await api.auth.updateUser({password:pass});
    if(error){message('Unable to update password. '+error.message,true);return;}
    e.target.reset();recovery=false;message('Password updated successfully.');await refresh();
  });
  $('change-password').addEventListener('click',()=>{show('account-password');message('');});
  $('account-studio-close').addEventListener('click',()=>{$('account-studio-frame').removeAttribute('src');$('account-studio').hidden=true;});
  $('sign-out').addEventListener('click',async()=>{const {error}=await api.auth.signOut();if(error){message('Sign out failed. Please retry.',true);return;}currentUser=null;$('account-studio-frame').removeAttribute('src');$('account-studio').hidden=true;message('Signed out successfully.');show('account-login');});
  api.auth.onAuthStateChange((event)=>{
    if(event==='PASSWORD_RECOVERY'){recovery=true;show('account-password');message('Create your new password to continue.');}
    if(event==='SIGNED_OUT'){currentUser=null;profile=null;$('account-studio-frame').removeAttribute('src');$('account-studio').hidden=true;show('account-login');}
  });
  api.auth.getSession().then(async()=>{
    if(recovery)return;
    if(invitation){
      const {data,error}=await api.auth.getUser();
      if(!error && data?.user){recovery=true;show('account-password');message('Welcome to TKZ. Create your personal password to activate your account.');return;}
      show('account-login');message('Invitation could not be verified. Request a new invitation from TKZ administration.',true);return;
    }
    await refresh();
  }).catch(()=>{show('account-login');message('Unable to check session. Please refresh.',true);});
})();