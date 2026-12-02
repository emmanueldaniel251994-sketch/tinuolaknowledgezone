/* TKZ Learning Studio: optional per-account progress sync.
   Disabled unless school has activated approved Supabase Auth accounts.
   The browser's public learning material remains usable without a login.
   Cloud completion is self-reported, not an academic grade. */
(() => {
  'use strict';
  const conf = window.TKZ_ACCOUNT_CONFIG || {};
  const state = {ready:false, active:false, userId:null, db:null, enrolled:new Set()};
  function activeFor(courseId) { return state.active && state.enrolled.has(courseId); }
  async function boot(onLoaded) {
    if (conf.enabled !== true || !conf.url || !conf.publishableKey || !window.supabase?.createClient) return;
    const db = window.supabase.createClient(conf.url,conf.publishableKey,{
      auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
    });
    state.db = db;
    try {
      const {data:result,error:authError}=await db.auth.getUser();
      if(authError || !result?.user) return;
      const user=result.user;
      const {data:profile,error:profileError}=await db.from('tkz_profiles')
        .select('role,approval_status,guardian_approval_recorded').eq('id',user.id).single();
      if(profileError || !profile ||
         profile.role !== 'learner' || profile.approval_status !== 'approved' ||
         profile.guardian_approval_recorded !== true) return;
      const [e,p]=await Promise.all([
        db.from('tkz_enrollments').select('course_id').eq('user_id',user.id),
        db.from('tkz_progress').select('course_id,week_number,completed').eq('user_id',user.id)
      ]);
      if(e.error || p.error) return;
      state.enrolled = new Set((e.data||[]).map(item=>item.course_id));
      state.userId = user.id;
      state.active = true;
      state.ready = true;
      const remote={};
      for(const courseId of state.enrolled)remote[courseId]=[];
      for(const item of p.data||[]){
        if(state.enrolled.has(item.course_id) && item.completed === true &&
           Number.isInteger(item.week_number) && item.week_number>=1 && item.week_number<=12){
          remote[item.course_id].push(item.week_number-1);
        }
      }
      onLoaded(remote,state.enrolled);
      db.auth.onAuthStateChange((event)=>{
        if(event==='SIGNED_OUT') window.location.reload();
      });
    } catch (error) {
      console.warn('TKZ account progress unavailable; local study remains accessible.');
    }
  }
  async function mark(courseId, weekIndex, completed) {
    if(!activeFor(courseId))throw Error('This course is not enrolled in your account.');
    if(!Number.isInteger(weekIndex)||weekIndex<0||weekIndex>11)throw Error('Invalid week.');
    const {error}=await state.db.from('tkz_progress').upsert({
      user_id:state.userId,course_id:courseId,week_number:weekIndex+1,completed,
      updated_at:new Date().toISOString()
    },{onConflict:'user_id,course_id,week_number'});
    if(error)throw Error('Unable to save to your account. Please retry.');
  }
  async function reset(courseId) {
    if(!activeFor(courseId))throw Error('This course is not enrolled in your account.');
    const {error}=await state.db.from('tkz_progress')
      .update({completed:false,updated_at:new Date().toISOString()})
      .eq('user_id',state.userId).eq('course_id',courseId);
    if(error)throw Error('Unable to reset your saved progress. Please retry.');
  }
  window.TKZ_CLOUD_PROGRESS=Object.freeze({boot,activeFor,mark,reset});
})();