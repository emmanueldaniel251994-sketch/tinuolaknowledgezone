/* TKZ authored expanded units are combined with the existing 12-week course outlines. */
(() => {
  const extras=window.TKZ_ENRICHMENTS||{};
  const courses=window.TKZ_PORTAL_COURSES||[];
  const packs=window.TKZ_MATERIALS||{};
  const output=window.TKZ_EXTENDED_COURSES=window.TKZ_EXTENDED_COURSES||{};
  for (const course of courses) {
    const units=extras[course.id];
    if(!Array.isArray(units)) continue;
    if(units.length!==12 || !packs[course.id] || course.weeks.length!==12) continue;
    const expanded={};
    for (let i=0;i<12;i++) {
      const unit=units[i], base=packs[course.id][i], week=course.weeks[i];
      if(!unit || !Array.isArray(unit.terms) || unit.terms.length<4 || !Array.isArray(unit.deep) || unit.deep.length<2 || !Array.isArray(unit.demo) || unit.demo.length<3 || !Array.isArray(unit.lab) || unit.lab.length<3) continue;
      const opts=unit.terms.slice(0,4).map(term=>term[0]);
      const check=(targetIndex,optionOffset)=>{
        const options=opts.slice(optionOffset).concat(opts.slice(0,optionOffset));
        const target=unit.terms[targetIndex];
        return {question:'Which term describes this idea? '+target[1], options, answer:options.indexOf(target[0]), explanation:target[0]+': '+target[1]};
      };
      expanded[i+1]={
        week:i+1,title:week.title,
        objectives:[week.detail, 'Explain the main technical terms in your own words and identify where they are used.', 'Complete the guided task, explain your results and review your work against the assessment criteria.'],
        glossary:unit.terms,
        lesson:[base.notes, ...unit.deep],
        worked:{goal:unit.goal||'Study a practical example and explain how it connects to this topic.',code:unit.example||base.example,walkthrough:unit.demo,output:unit.result||'Compare your result with the example and explain any differences.'},
        practical:{goal:unit.practiceGoal||'Complete the guided practical activity using your own fictional examples.',steps:unit.lab,expected:unit.expected||'A correctly explained and tested result that meets the learning goal.'},
        assignment:{task:base.assignment,requirements:unit.task||[base.assignment,'Present a completed example and include a short explanation.','Test your result, note a limitation and propose one improvement.'],success:unit.success||'A reader can reproduce the work and verify that its main objective has been achieved.'},
        checks:[{question:base.quiz.question,options:base.quiz.options,answer:base.quiz.answer,explanation:base.quiz.feedback},check(0,1),check(2,2)],
        teacherTips:[base.teacher, ...(unit.teach||['Start by checking prior knowledge through familiar school or community scenarios.','Assess the practical work and ask students to explain their decisions in their own words.'])]
      };
    }
    if(Object.keys(expanded).length===12)output[course.id]=expanded;
  }
})();