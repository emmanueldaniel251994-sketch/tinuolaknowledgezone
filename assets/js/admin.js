(() => {
'use strict';
const $=id=>document.getElementById(id);
const conf=window.TKZ_ACCOUNT_CONFIG||{};
const sections=['admin-locked','admin-signin','admin-denied','admin-dashboard'];
const state={db:null,user:null,learners:[],enrollments:[],progress:[]};
const show=id=>sections.forEach(key=>$(key).hidden=key!==id);
const msg=(text,error=false)=>{const p=$('admin-message');p.textContent=text||'';p.className='account-message'+(error?' is-error':'');};
if(conf.adminEnabled!==true || !conf.url || !conf.publishableKey || !window.supabase?.createClient){
 show('admin-locked');
 return;
}
const db=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
state.db=db;
async function load(){
 msg('');
 const {data:auth,error:authError}=await db.auth.getUser();
 if(authError||!auth?.user){state.user=null;show('admin-signin');return;}
 state.user=auth.user;
 const {data:me,error:profileError}=await db.from('tkz_profiles')
  .select('id,role,approval_status').eq('id',state.user.id).single();
 if(profileError||!me||me.role!=='admin'||me.approval_status!=='approved'){
   show('admin-denied');return;
 }
 show('admin-dashboard');
 const [profiles,enrollments,progress]=await Promise.all([
  db.from('tkz_profiles').select('id,display_name,role,approval_status,guardian_approval_recorded,created_at').eq('role','learner').order('created_at',{ascending:false}),
  db.from('tkz_enrollments').select('user_id,course_id'),
  db.from('tkz_progress').select('user_id,course_id,week_number,completed').eq('completed',true)
 ]);
 if(profiles.error||enrollments.error||progress.error){
  msg('Unable to load administrator data. Refresh and check your access.',true);
  return;
 }
 state.learners=profiles.data||[];
 state.enrollments=enrollments.data||[];
 state.progress=progress.data||[];
 $('admin-total').textContent=state.learners.length;
 $('admin-pending').textContent=state.learners.filter(l=>l.approval_status==='pending').length;
 $('admin-enrollments').textContent=state.enrollments.length;
 $('admin-activity').textContent=state.enrollments.length+' course enrolments and '+state.progress.length+' completed weekly lessons are currently recorded. Completion is self-reported.';
 render();
}
function render(){
 const filter=$('admin-filter').value;
 const target=$('admin-learner-list');
 target.replaceChildren();
 const results=state.learners.filter(l=>filter==='all'||l.approval_status===filter);
 if(!results.length){
  const item=document.createElement('p');item.className='account-empty';item.textContent='No matching learner records.';target.appendChild(item);return;
 }
 for(const learner of results){
  const box=document.createElement('article');box.className='account-course';
  const head=document.createElement('h4');head.textContent=learner.display_name||'Learner';box.appendChild(head);
  const id=document.createElement('p');id.style.wordBreak='break-all';id.textContent='Account ID: '+learner.id;box.appendChild(id);
  const status=document.createElement('p');status.textContent='Status: '+learner.approval_status;box.appendChild(status);
  const guardian=document.createElement('p');guardian.textContent='Guardian approval recorded: '+(learner.guardian_approval_recorded?'Yes':'Not yet');box.appendChild(guardian);
  const counts=document.createElement('p');counts.textContent='Courses: '+state.enrollments.filter(e=>e.user_id===learner.id).length+
    ' · Completed weeks: '+state.progress.filter(p=>p.user_id===learner.id).length;box.appendChild(counts);
  const action=document.createElement('div');action.style.display='flex';action.style.gap='9px';action.style.flexWrap='wrap';
  let options=[];
  if(learner.approval_status==='pending'){
    if(learner.guardian_approval_recorded)options.push(['Approve','approved']);
    else {const explanation=document.createElement('p');explanation.textContent='Cannot approve until a school officer has recorded verified guardian permission in the protected database.';box.appendChild(explanation);}
    options.push(['Suspend','suspended']);
  }else if(learner.approval_status==='approved')options.push(['Suspend','suspended']);
  else options.push(['Reopen for review','pending']);
  for(const [label,value] of options){
    const button=document.createElement('button');button.className='account-secondary';button.type='button';button.textContent=label;
    button.addEventListener('click',async()=>{
      if(!confirm('Confirm '+label.toLowerCase()+' for account '+learner.id+'? Ensure school authorisation and required verification are complete.'))return;
      button.disabled=true;
      const {data,error}=await db.from('tkz_profiles').update({approval_status:value}).eq('id',learner.id).eq('role','learner')
       .select('id,approval_status');
      if(error||!data?.length){
        msg('Could not update learner. Check guardian verification and administrative permissions.',true);
        button.disabled=false;return;
      }
      msg('Learner status updated and recorded by the database audit trigger.');
      await load();
    });
    action.appendChild(button);
  }
  box.appendChild(action);target.appendChild(box);
 }
}
async function signOut(){
 const {error}=await db.auth.signOut();
 if(error){msg('Sign-out failed. Please retry.',true);return;}
 state.user=null;show('admin-signin');msg('Signed out.');
}
$('admin-login-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const form=new FormData(e.target);
 const btn=e.target.querySelector('button');btn.disabled=true;
 const {error}=await db.auth.signInWithPassword({
  email:String(form.get('email')||'').trim(),password:String(form.get('password')||'')
 });
 e.target.reset();btn.disabled=false;
 if(error){msg('Login failed. Check your credentials or contact the authorised school administrator.',true);return;}
 await load();
});
$('admin-signout').addEventListener('click',signOut);
$('admin-denied-out').addEventListener('click',signOut);
$('admin-refresh').addEventListener('click',load);
$('admin-filter').addEventListener('change',render);
db.auth.onAuthStateChange(event=>{
 if(event==='SIGNED_OUT'){state.user=null;show('admin-signin');}
});
load().catch(()=>{show('admin-signin');msg('Authentication could not be checked. Please retry.',true);});
})();