/* Register the two-level TKZ data pathway without changing other courses. */
(() => {
  const courses=window.TKZ_PORTAL_COURSES;
  const mats=window.TKZ_MATERIALS;
  const extended=window.TKZ_EXTENDED_COURSES=window.TKZ_EXTENDED_COURSES||{};
  const lessons=window.TKZ_DATA_LEVELS?.analysis;
  if(!Array.isArray(courses)||!Array.isArray(lessons)||lessons.length!==12||!mats)return;
  const index=courses.findIndex(c=>c.id==="data-science");
  if(index<0)return;
  const second=courses[index];
  second.name="Introduction to Data Science · Level 2";
  second.description="Build on Data Analysis with Python, Pandas, statistics and introductory data-science methods. Review foundational topics before progressing to modelling.";
  second.capstone="Python-assisted investigation of fictional data, with charts, documentation and discussion of predictive modelling";
  const first={
    id:"data-analysis-fundamentals",
    name:"Data Analysis Fundamentals · Level 1",
    symbol:"▦",
    description:"Start here: learn Excel or Google Sheets, collect and clean fictional data, calculate statistics, create charts and communicate findings.",
    capstone:"A school club, library or simulated business dashboard using fictional data, plus a brief evidence-based report",
    weeks:lessons.map(l=>({title:l.title,detail:l.objectives[0]}))
  };
  courses.splice(index,0,first);
  /* Existing progress for data-science is preserved under the original ID. */
  mats[first.id]=lessons.map(l=>({notes:l.lesson.join(" "),example:l.worked.code,practice:l.practical.steps.join(" "),assignment:l.assignment.task,teacher:l.teacherTips.join(" "),quiz:{question:l.checks[0].question,options:l.checks[0].options,answer:l.checks[0].answer,feedback:l.checks[0].explanation}}));
  extended[first.id]=Object.fromEntries(lessons.map(l=>[l.week,l]));
})();