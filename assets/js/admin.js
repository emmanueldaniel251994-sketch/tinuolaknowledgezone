(() => {
'use strict';
const $=id=>document.getElementById(id);
const conf=window.TKZ_ACCOUNT_CONFIG||{};
const sections=['admin-locked','admin-signin','admin-reset','admin-new-password','admin-denied','admin-dashboard'];
// Keep recovery intent before Supabase consumes URL tokens during initialization.
const recoveryParams=new URLSearchParams(window.location.search);
const recoveryHash=new URLSearchParams(window.location.hash.replace(/^#/,''));
// Supabase supports fragment-based recovery and code-based callbacks.
const recoveryLink=recoveryParams.get('type')==='recovery'||recoveryHash.get('type')==='recovery'||recoveryParams.has('code');
const recoveryError=recoveryParams.get('error_code')||recoveryHash.get('error_code');
const state={db:null,user:null,learners:[],enrollments:[],progress:[],recovering:recoveryLink};
const show=id=>sections.forEach(key=>$(key).hidden=key!==id);
const msg=(text,error=false)=>{const p=$('admin-message');p.textContent=text||'';p.className='account-message'+(error?' is-error':'');};
if(conf.adminEnabled!==true || !conf.url || !conf.publishableKey || !window.supabase?.createClient){
 show('admin-locked');
 return;
}
const db=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
state.db=db;
async function load(){
 if(state.recovering)return;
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
$('admin-forgot-password').addEventListener('click',()=>{
 msg('');show('admin-reset');
});
$('admin-back-login').addEventListener('click',()=>{msg('');show('admin-signin');});
$('admin-reset-form').addEventListener('submit',async e=>{
 e.preventDefault();
 const btn=e.target.querySelector('button');btn.disabled=true;
 const email=String(new FormData(e.target).get('email')||'').trim();
 try{
  const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+'/admin.html'});
  const limited=error && (error.status===429 || /rate.limit/i.test(error.message||''));
  msg(error ? (limited ? 'Supabase email sending limit reached. Please do not request more reset emails until sending is available again.' : 'Password reset request could not be completed. Contact the TKZ school administrator.') : 'If this address belongs to an account, a password reset email will be sent. Open only the newest email, once.',!!error);
 }catch(_){msg('Could not request a reset. Check your internet connection.',true);}
 finally{btn.disabled=false;}
});
$('admin-new-password-form').addEventListener('submit',async e=>{
 e.preventDefault();const btn=e.target.querySelector('button');
 const form=new FormData(e.target);const password=String(form.get('password')||'');
 if(password.length<12||password!==String(form.get('confirm')||'')){
  msg('Use at least 12 characters and enter the same password twice.',true);return;
 }
 btn.disabled=true;
 const {error}=await db.auth.updateUser({password});
 btn.disabled=false;
 if(error){msg('Unable to save password. '+error.message,true);return;}
 e.target.reset();state.recovering=false;
 const {error:signOutError}=await db.auth.signOut();
 if(signOutError){msg('Password saved. Please sign out and sign back in.',true);return;}
 show('admin-signin');msg('Password saved. Sign in using your new password.');
});
$('admin-signout').addEventListener('click',signOut);
$('admin-denied-out').addEventListener('click',signOut);
$('admin-refresh').addEventListener('click',load);
$('admin-filter').addEventListener('change',render);
db.auth.onAuthStateChange(event=>{
 if(event==='PASSWORD_RECOVERY'){
  state.recovering=true;
  show('admin-new-password');
  msg('Choose a new password to finish account recovery.');
 }
 if(event==='SIGNED_OUT'){
  state.user=null;
  if(!state.recovering){show('admin-signin');}
 }
});
async function start(){
 // An expired recovery token is not a valid sign-in. Provide clear next steps.
 if(recoveryError){
  state.recovering=false;
  show('admin-signin');
  msg('The recovery link was rejected or has expired. Use the most recent unused reset email, or request one new email when Supabase permits it.',true);
  return;
 }
 // A password recovery URL must not be overwritten by the normal admin dashboard.
 if(state.recovering){
  // Wait for Supabase to process implicit fragments or exchange a callback code.
  const {data,error}=await db.auth.getSession();
  if(error||!data?.session){
   show('admin-signin');
   msg('This reset link is invalid or expired. Use Forgot password to request a new email.',true);
   state.recovering=false;
   return;
  }
  // A valid recovery session unlocks password update; avoid routing to the
  // ordinary dashboard while the recovery link is being processed.
  show('admin-new-password');
  msg('Recovery link accepted. Choose a new password to finish account recovery.');
  return;
 }
 await load();
}
start().catch(()=>{if(!state.recovering){show('admin-signin');msg('Authentication could not be checked. Please retry.',true);}});

})();