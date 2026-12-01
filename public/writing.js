const formats = new Set(['short', 'cover', 'email']);

function sentence(value, max = 800) {
  const text = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (text.length > max) throw new Error(`Keep each answer under ${max} characters.`);
  if (!text) return '';
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

export function buildDraft(opportunity, answers) {
  if (!opportunity?.title || !opportunity?.organization || !formats.has(answers.format)) throw new Error('Choose an opportunity and draft type.');
  const reason = sentence(answers.reason);
  const experience = sentence(answers.experience);
  const strengths = sentence(answers.strengths);
  const goal = sentence(answers.goal);
  if (!reason || !(experience || strengths || goal)) throw new Error('Add why you are interested and at least one personal example.');
  const intro = `I am interested in ${opportunity.title} with ${opportunity.organization}.`;
  const details = [reason, experience, strengths, goal].filter(Boolean).join('\n\n');
  if (answers.format === 'short') return `${intro}\n\n${details}`;
  const greeting = `Hello ${opportunity.organization} team,`;
  const closing = 'Thank you for considering my application.';
  if (answers.format === 'email') return `Subject: Interest in ${opportunity.title}\n\n${greeting}\n\n${intro}\n\n${details}\n\n${closing}`;
  return `${greeting}\n\nI am writing to apply for ${opportunity.title}.\n\n${details}\n\n${closing}`;
}

export function wordCount(value) {
  const text = String(value ?? '').trim();
  return text ? text.split(/\s+/).length : 0;
}
