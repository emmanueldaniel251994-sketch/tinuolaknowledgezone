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
const state={db:null,user:null,learners:[],enrollments:[],progress:[],verifications:[],recovering:recoveryLink,selected:new Set()};
const show=id=>sections.forEach(key=>$(key).hidden=key!==id);
const msg=(text,error=false)=>{const p=$('admin-message');p.textContent=text||'';p.className='account-message'+(error?' is-error':'');};
if(conf.adminEnabled!==true || !conf.url || !conf.publishableKey || !window.supabase?.createClient){
 show('admin-locked');
 return;
}
const db=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
state.db=db;

function installInvitePanel(){
 const panel=document.createElement('section');panel.className='account-panel';panel.style.maxWidth='none';
 panel.innerHTML='<h3>Bulk student invitations</h3><p>Paste up to 20 original Google Form response rows (columns A–K, with or without headers), or four columns: Name, Email, Class, Laptop ownership. Class names are standardised automatically. Review shared email addresses before sending.</p><textarea id="invite-rows" rows="7" style="width:100%;box-sizing:border-box" aria-label="Student registration rows"></textarea><div class="account-toolbar"><button type="button" class="account-secondary" id="invite-preview">Preview eligibility</button><button type="button" class="account-primary" id="invite-send" disabled>Send invitations</button></div><p id="invite-status" role="status"></p><div id="invite-results"></div>';
 $('admin-dashboard').querySelector('.account-summary').after(panel);
 const input=$('invite-rows'),preview=$('invite-preview'),send=$('invite-send'),status=$('invite-status'),results=$('invite-results');
 let reviewed=null,busy=false;
 function clear(){reviewed=null;send.disabled=true;results.replaceChildren();status.textContent='';}
 input.addEventListener('input',clear);
 db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){input.value='';clear();}});
 function parse(){
  const records=[];let row=[],field='',quoted=false;
  const source=input.value.replace(/\r\n/g,'\n');
  for(let i=0;i<source.length;i++){const c=source[i];if(c==='"'&&(quoted||field==='')){if(quoted&&source[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(!quoted&&(c==='\t'||c==='\n')){row.push(field.trim());field='';if(c==='\n'){if(row.some(Boolean))records.push(row);row=[];}}else field+=c;}
  if(quoted)throw Error('Unclosed spreadsheet quotation. Copy the cells again.');
  row.push(field.trim());if(row.some(Boolean))records.push(row);
  const normalizeClass=s=>s.toUpperCase().replace(/[.\s]/g,'').replace(/^SSS/,'SS');
  const laptop=s=>/^yes(?:$|[,\s])/i.test(s);
  return records.filter(cols=>!(/^(timestamp|name|student name|full name)$/i.test(cols[0])&&cols.some(c=>/email/i.test(c)))).map((cols,i)=>{
   let name,email,className,ownsLaptop;
   if(cols.length===4){[name,email,className]=cols;ownsLaptop=laptop(cols[3]);}
   else if(cols.length===10||cols.length===11){const offset=cols.length===11?1:0;name=cols[offset];className=cols[offset+1];email=cols[offset+4];ownsLaptop=laptop(cols[offset+9]);}
   else throw Error('Row '+(i+1)+' has an unexpected column count. Copy the original 11-column Google Form range or four-column format.');
   return {name,email,className:normalizeClass(className),ownsLaptop};
  });
 }
 async function run(sending){
  if(busy)return;
  let rows;
  try{rows=sending?reviewed:parse();if(!rows||rows.length<1||rows.length>20)throw Error('Enter 1–20 student rows.');}catch(e){status.textContent=e.message;return;}
  if(sending&&!confirm('Send activation invitations to '+rows.length+' reviewed eligible email addresses? Guardian approval remains separate.'))return;
  busy=true;preview.disabled=true;send.disabled=true;input.disabled=true;status.textContent=sending?'Sending invitations…':'Checking eligibility…';
  try{
   const {data,error}=await db.functions.invoke('tkz-bulk-invite',{body:{students:rows,send:sending}});
   if(error||!Array.isArray(data?.results))throw Error('Request failed. Sending may be disabled. Check administrator access and function logs before retrying.');
   results.replaceChildren();
   for(const row of data.results){const p=document.createElement('p');p.textContent=row.email+' — '+row.status+(row.reason?' · '+row.reason:'');results.appendChild(p);}
   if(!sending){reviewed=rows.filter((row,i)=>data.results[i]?.status==='eligible');status.textContent=reviewed.length+' eligible rows. Existing accounts are checked during sending.';send.disabled=!reviewed.length;}
   else{reviewed=null;status.textContent=data.results.filter(r=>r.status==='invited').length+' invitations sent. Review individual results before retrying.';await load();}
  }catch(e){reviewed=null;status.textContent=e.message;}
  finally{busy=false;preview.disabled=false;input.disabled=false;}
 }
 preview.addEventListener('click',()=>run(false));send.addEventListener('click',()=>run(true));
}
installInvitePanel();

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
 const [profiles,enrollments,progress,verifications]=await Promise.all([
  db.from('tkz_profiles').select('id,display_name,role,approval_status,guardian_approval_recorded,created_at').eq('role','learner').order('created_at',{ascending:false}),
  db.from('tkz_enrollments').select('user_id,course_id'),
  db.from('tkz_progress').select('user_id,course_id,week_number,completed').eq('completed',true),
  db.from('tkz_guardian_verifications').select('learner_id,evidence_reference,verification_method,verified_by,verified_at')
 ]);
 if(profiles.error||enrollments.error||progress.error||verifications.error){
  msg('Unable to load administrator data. Refresh and check your access.',true);
  return;
 }
 state.selected.clear();
 state.learners=profiles.data||[];
 state.enrollments=enrollments.data||[];
 state.progress=progress.data||[];
 state.verifications=verifications.data||[];
 $('admin-total').textContent=state.learners.length;
 $('admin-pending').textContent=state.learners.filter(l=>l.approval_status==='pending').length;
 $('admin-enrollments').textContent=state.enrollments.length;
 $('admin-activity').textContent=state.enrollments.length+' course enrolments and '+state.progress.length+' completed weekly lessons are currently recorded. Completion is self-reported.';
 render();
}
function eligible(l){return l.role==='learner'&&l.approval_status==='pending'&&l.guardian_approval_recorded&&state.verifications.some(v=>v.learner_id===l.id);}
function updateBulk(){const button=$('admin-approve-selected');button.disabled=state.selected.size===0;button.textContent='Approve selected ('+state.selected.size+')';}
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
  if(eligible(learner)){
    const selectLabel=document.createElement('label');selectLabel.style.cssText='display:flex;gap:8px;align-items:center;font-weight:700;font-size:.85rem;color:#0d615b';
    const check=document.createElement('input');check.type='checkbox';check.checked=state.selected.has(learner.id);
    check.addEventListener('change',()=>{if(check.checked)state.selected.add(learner.id);else state.selected.delete(learner.id);updateBulk();});
    selectLabel.append(check,document.createTextNode('Select for bulk approval'));box.appendChild(selectLabel);
  }
  const head=document.createElement('h4');head.textContent=learner.display_name||'Learner';box.appendChild(head);
  const id=document.createElement('p');id.style.wordBreak='break-all';id.textContent='Account ID: '+learner.id;box.appendChild(id);
  const status=document.createElement('p');status.textContent='Status: '+learner.approval_status;box.appendChild(status);
  const verification=state.verifications.find(v=>v.learner_id===learner.id);
  const guardian=document.createElement('p');
  guardian.textContent='Guardian consent: '+(verification&&learner.guardian_approval_recorded?'Verified and recorded':'Verification required');
  box.appendChild(guardian);
  if(verification){
    const evidence=document.createElement('p');
    const when=new Date(verification.verified_at);
    evidence.textContent='Verified: '+(Number.isNaN(when.getTime())?'date unavailable':when.toLocaleString())+' · Method: '+verification.verification_method.replace(/_/g,' ')+' · Evidence ref: '+verification.evidence_reference+' · Officer ID: '+verification.verified_by;
    evidence.style.wordBreak='break-word';
    box.appendChild(evidence);
  }
  const counts=document.createElement('p');counts.textContent='Courses: '+state.enrollments.filter(e=>e.user_id===learner.id).length+
    ' · Completed weeks: '+state.progress.filter(p=>p.user_id===learner.id).length;box.appendChild(counts);
  const action=document.createElement('div');action.style.display='flex';action.style.gap='9px';action.style.flexWrap='wrap';
  let options=[];
  if(learner.approval_status==='pending'){
    if(verification && learner.guardian_approval_recorded)options.push(['Approve','approved']);
    else {
      const form=document.createElement('form');form.className='account-form';
      form.style.margin='12px 0';form.style.gap='10px';
      const intro=document.createElement('p');
      intro.textContent='Guardian permission verification · Confirm that school-held consent evidence is genuine before recording this.';
      form.appendChild(intro);
      const methodLabel=document.createElement('label');methodLabel.textContent='How consent was verified';
      const select=document.createElement('select');select.required=true;
      select.style.cssText='width:100%;padding:12px;border:1px solid #b8ccd9;border-radius:9px;background:white';
      const methods=[['','Select verification method'],['signed_form','Signed guardian form'],['verified_call','Verified call to guardian'],['verified_school_channel','Verified school communication'],['in_person','Verified in person']];
      for(const [value,label] of methods){const option=document.createElement('option');option.value=value;option.textContent=label;select.appendChild(option);}
      methodLabel.appendChild(select);form.appendChild(methodLabel);
      const evidenceLabel=document.createElement('label');evidenceLabel.textContent='School evidence reference (not the document itself)';
      const ref=document.createElement('input');ref.type='text';ref.required=true;ref.minLength=8;ref.maxLength=180;
      ref.placeholder='e.g. TKZ-CONSENT-2026-001';ref.autocomplete='off';
      evidenceLabel.appendChild(ref);form.appendChild(evidenceLabel);
      const confirmLabel=document.createElement('label');confirmLabel.style.display='flex';confirmLabel.style.gap='9px';confirmLabel.style.alignItems='start';
      const consentConfirmed=document.createElement('input');consentConfirmed.type='checkbox';consentConfirmed.required=true;
      consentConfirmed.style.width='auto';consentConfirmed.style.marginTop='4px';
      const confirmText=document.createElement('span');confirmText.textContent='I am an authorised school officer. I have personally checked this student’s guardian permission and its evidence is securely held by the school.';
      confirmLabel.appendChild(consentConfirmed);confirmLabel.appendChild(confirmText);form.appendChild(confirmLabel);
      const verifyButton=document.createElement('button');verifyButton.className='account-primary';verifyButton.type='submit';verifyButton.textContent='Record verified permission';form.appendChild(verifyButton);
      form.addEventListener('submit',async event=>{
        event.preventDefault();
        if(!select.value||!ref.value.trim()||!consentConfirmed.checked)return;
        if(!confirm('Record verified guardian permission for this specific learner? This action will be attributed to your administrator account.'))return;
        verifyButton.disabled=true;
        const {error}=await db.rpc('tkz_record_guardian_verification',{
          p_learner_id:learner.id,p_evidence_reference:ref.value.trim(),p_verification_method:select.value
        });
        if(error){msg('Verification not saved: '+error.message,true);verifyButton.disabled=false;return;}
        await load();msg('Guardian permission verification securely recorded. You can now approve the learner.');
      });
      box.appendChild(form);
    }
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
 updateBulk();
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
$('admin-select-verified').addEventListener('click',()=>{
  state.selected=new Set(state.learners.filter(eligible).map(l=>l.id));
  render();msg('Selected '+state.selected.size+' verified pending learner accounts.');
});
$('admin-clear-selection').addEventListener('click',()=>{state.selected.clear();render();});
$('admin-approve-selected').addEventListener('click',async()=>{
 const ids=Array.from(state.selected);
 if(!ids.length)return;
 if(ids.length>200){msg('Select up to 200 students at a time.',true);return;}
 if(!ids.every(id=>state.learners.some(l=>l.id===id&&eligible(l)))){
   msg('Some selected students are no longer eligible. Refresh records and check verified permission.',true);return;
 }
 if(!confirm('Approve '+ids.length+' learners with school-recorded guardian verification? This will be recorded in the approval audit log.'))return;
 const button=$('admin-approve-selected');button.disabled=true;
 const {data,error}=await db.rpc('tkz_bulk_approve_verified',{p_learner_ids:ids});
 if(error){msg('Bulk approval failed. No students were approved by this action: '+error.message,true);button.disabled=false;return;}
 await load();msg('Successfully approved '+data+' guardian-verified learners.'); 
});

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