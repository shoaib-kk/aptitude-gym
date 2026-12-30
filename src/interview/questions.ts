export type Topic =
  | 'motivation' | 'teamwork' | 'conflict' | 'problem solving' | 'setback' | 'leadership' | 'customers' | 'adapting'
  | 'integrity' | 'safety' | 'inclusion' | 'organisation' | 'data and tech' | 'commercial'
  | 'banking' | 'uncommon' | 'relationships';

export interface Question {
  topic: Topic;
  text: string;
  /** What a strong answer covers. */
  tip: string;
}
const STAR = 'One real example. Situation in a sentence or two, then mostly what you did, then the result with a number if you have one.';

/** {e} is replaced by the employer's name. */
export const QUESTIONS: Question[] = [
  { topic: 'motivation', text: 'Why do you want to join {e}, and why this program?', tip: 'Two specific reasons tied to {e} (a product, a project, a value), then one link to something you have done. If the answer still works with a competitor’s name in it, it is too general.' },
  { topic: 'motivation', text: 'Tell us about yourself and what led you to apply to {e}.', tip: 'Present, past, future: what you do now, one or two things that led here, and why this role is next. About 60 seconds.' },
  { topic: 'motivation', text: 'Which of {e}’s values means the most to you, and when have you shown it?', tip: 'Name the value, say why in one line, then spend most of the time on one example.' },
  { topic: 'motivation', text: 'What do you hope to learn in your first year with us?', tip: 'Two skills that fit the role, how you would go about learning them, and what you would give back to the team.' },
  { topic: 'motivation', text: 'What would you bring to our team that others might not?', tip: 'One strength, proof that you have it, and how it helps this team. Avoid a list of adjectives.' },
  { topic: 'banking', text: 'What do you think is changing most in banking, and how should {e} respond?', tip: 'Pick one change, such as scams, AI, open banking or fewer branches. Say how it affects customers, then one thing {e} could do.' },
  { topic: 'banking', text: 'How would you explain a term deposit, or another banking product, to someone who has never had one?', tip: 'Plain words, one everyday comparison, and why someone would want it.' },
  { topic: 'banking', text: 'A customer tells you that they think they have been scammed. What do you do first?', tip: 'Stay calm and kind, act fast to stop more money leaving, pass it to the fraud team, and follow up. Do not blame them.' },
  { topic: 'banking', text: 'How does {e} make money, and what could put that at risk?', tip: 'For a bank, mostly the gap between what it earns on loans and pays on deposits, plus fees. For Macquarie, start with asset management and trading. Then name one risk and why it matters.' },
  { topic: 'uncommon', text: 'What makes your way of thinking different, and how has that helped you or others?', tip: 'Westpac calls this an “Uncommon Mind”. Name one real habit of thinking, then one example where it changed the result.' },
  { topic: 'relationships', text: 'Tell us about a time you built a strong relationship with someone. How did you go about it?', tip: STAR + ' Show how you earned trust, not only that you got along.' },
  { topic: 'relationships', text: 'Describe a time you had to win back someone’s trust.', tip: STAR + ' Own what went wrong, say what you did, and how you knew that it worked.' },
  { topic: 'teamwork', text: 'Tell us about a time you worked in a team to reach a shared goal. What was your part?', tip: STAR + ' Say “I” for your part and “we” for the team’s.' },
  { topic: 'teamwork', text: 'Describe a time you built a good working relationship with someone very different from you.', tip: STAR + ' Show how you found out what mattered to them, and what you changed.' },
  { topic: 'teamwork', text: 'Give an example of a time you helped a teammate who was struggling.', tip: STAR + ' Include how you noticed and how you kept it respectful.' },
  { topic: 'conflict', text: 'Tell us about a disagreement you had with someone in a group. How did you handle it?', tip: STAR + ' Give their view fairly, and show what you did to reach a decision.' },
  { topic: 'conflict', text: 'Describe a time you had to give someone feedback they might not want to hear.', tip: STAR + ' Cover how you prepared, what you said, and what happened after.' },
  { topic: 'conflict', text: 'Tell us about a time you had to persuade people to change their minds.', tip: STAR + ' Name the evidence or approach that moved them.' },
  { topic: 'problem solving', text: 'Tell us about a difficult problem you solved. How did you go about it?', tip: STAR + ' Spend time on how you broke it down and which options you ruled out.' },
  { topic: 'problem solving', text: 'Describe a time you had to make a decision without all the information you wanted.', tip: STAR + ' Say what you assumed, how you checked it, and what you would have done if you were wrong.' },
  { topic: 'problem solving', text: 'Tell us about a time you improved the way something was done.', tip: STAR + ' Compare before and after with a number.' },
  { topic: 'setback', text: 'Tell us about a time something you worked on didn’t go to plan. What did you do?', tip: STAR + ' Pick a real setback, own your part, and finish with what you do differently now.' },
  { topic: 'setback', text: 'Describe a time you received critical feedback. How did you respond?', tip: STAR + ' Show the change you made and how you know that it worked.' },
  { topic: 'setback', text: 'Tell us about a goal you missed and what you learned from it.', tip: STAR + ' Be honest about why, and brief about the regret.' },
  { topic: 'leadership', text: 'Tell us about a time you took the lead without being asked.', tip: STAR + ' Leading can be small: spotting a gap and getting people moving counts.' },
  { topic: 'leadership', text: 'Describe a time you had to keep a group motivated under pressure.', tip: STAR + ' Say what you did for the people as well as for the task.' },
  { topic: 'customers', text: 'Tell us about a time you went out of your way for a customer or someone who relied on you.', tip: STAR + ' Show how you found out what they really needed.' },
  { topic: 'customers', text: 'A customer is unhappy about something that wasn’t your fault. How would you handle the conversation?', tip: 'Listen, acknowledge, take ownership of the next step, set a time, and follow up. Add a short real example if you have one.' },
  { topic: 'adapting', text: 'Tell us about a time you had to learn something new quickly.', tip: STAR + ' Explain how you learned it, not only that you did.' },
  { topic: 'adapting', text: 'Describe a time when plans changed at short notice. What did you do?', tip: STAR + ' Show how you reprioritised and who you told.' },
  { topic: 'integrity', text: 'Tell us about a time you did the right thing when it would have been easier not to.', tip: STAR + ' Make the easier option clear, or the choice will not sound hard.' },
  { topic: 'integrity', text: 'You notice a colleague entering figures they haven’t checked. What would you do?', tip: 'Check your facts, speak to them privately, correct the figures, and raise it if it continues or the harm is serious.' },
  { topic: 'safety', text: 'Give an example of a time you showed a real commitment to safety.', tip: STAR + ' A lab, a kitchen, a sports club or a construction site all count. Show that you acted, not only that you noticed.' },
  { topic: 'safety', text: 'You see an experienced worker skip a safety step to save time. What would you do?', tip: 'Speak up straight away and respectfully, stop the task if there is a risk, and report it so that it doesn’t happen again.' },
  { topic: 'inclusion', text: 'What does an inclusive team look like to you, and how have you helped to create one?', tip: 'One line on what it means, then one example of something that you did.' },
  { topic: 'inclusion', text: 'How would you contribute to reconciliation and respect for Aboriginal and Torres Strait Islander peoples at work?', tip: 'Be genuine and specific: learning whose Country you are on, listening first, and backing the employer’s Reconciliation Action Plan if it has one. Don’t overclaim.' },
  { topic: 'organisation', text: 'Tell us about a time you had several deadlines at once. How did you manage them?', tip: STAR + ' Explain how you decided what came first, and what you let go.' },
  { topic: 'organisation', text: 'Describe a piece of work where getting the details right really mattered.', tip: STAR + ' Say how you checked your work, and what an error would have cost.' },
  { topic: 'data and tech', text: 'Tell us about a project where you used data to reach a decision.', tip: STAR + ' Cover where the data came from, one problem with it, and what changed because of your work.' },
  { topic: 'data and tech', text: 'Explain a technical project of yours to someone who doesn’t work in tech.', tip: 'Start with the problem and who had it. No jargon, one comparison at most, and end with the result.' },
  { topic: 'data and tech', text: 'Tell us about a bug or fault that took you a long time to find.', tip: STAR + ' Show how you narrowed it down step by step.' },
  { topic: 'data and tech', text: 'How do you use AI tools in your work, and how do you check what they give you?', tip: 'One real use, one real check, and one thing that you wouldn’t use them for.' },
  { topic: 'commercial', text: 'What is one trend that will affect {e} in the next few years?', tip: 'Name the trend, say how it reaches {e}’s customers or costs, and give one thing you would do about it.' },
  { topic: 'commercial', text: 'Tell us about something in the news that caught your eye, and why it matters to {e}.', tip: 'Summarise it in two sentences, then spend the rest on why it matters.' },
];

/** Warm-ups for practice mode: never scored, never kept. */
export const PRACTICE: Question[] = [
  'Tell us a little about yourself.',
  'What do you like to do when you are not studying or working?',
  'Describe a place that you would like to visit, and why.',
  'What is the best advice that anyone has given you?',
].map((text) => ({ topic: 'motivation' as const, text, tip: '' }));

export interface InterviewSet {
  id: string;
  name: string;
  employer: string;
  prep: number;
  answer: number;
  takes: number;
  /** The first few questions have no preparation clock. */
  untimedPrep?: number;
  topics: Topic[];
  note: string;
}
export const SETS: InterviewSet[] = [
  { id: 'commbank', name: 'CommBank', employer: 'CommBank', prep: 60, answer: 180, takes: 1, untimedPrep: 3, topics: ['motivation', 'banking', 'relationships', 'problem solving', 'adapting', 'organisation', 'customers'], note: 'Reported in 2026: 7 questions, one take each, up to about 3 minutes an answer. No preparation clock on the first 3, then 1 minute on the last 4. You get 48 hours from the invite.' },
  { id: 'anz', name: 'ANZ', employer: 'ANZ', prep: 60, answer: 120, takes: 2, topics: ['motivation', 'conflict', 'teamwork', 'customers', 'adapting'], note: 'In the same HireVue sitting as the games. Candidates report why ANZ plus behavioural questions. The count, times and second try come from older reports, so check your invite.' },
  { id: 'nab', name: 'NAB', employer: 'NAB', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'customers', 'teamwork'], note: 'Three recorded questions in the Amberjack assessment, one attempt each. The times here are typical values.' },
  { id: 'westpac', name: 'Westpac', employer: 'Westpac', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'uncommon', 'customers', 'problem solving'], note: 'Focuses on your motivation and your “Uncommon Mind”. Reported as one take, with no pausing. Question count and times are typical values.' },
  { id: 'macquarie', name: 'Macquarie', employer: 'Macquarie', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'commercial', 'banking', 'setback', 'data and tech'], note: 'Pre-recorded questions under timed conditions, after the psychometric tests. Question count and times are typical values.' },
  { id: 'resources', name: 'Mining and energy', employer: 'BHP', prep: 30, answer: 120, takes: 3, topics: ['motivation', 'safety', 'problem solving', 'teamwork', 'leadership', 'inclusion'], note: 'BHP candidates report about 6 questions, including safety, and three attempts at each. Expect games in the same sitting.' },
  { id: 'telco', name: 'Tech and telco', employer: 'Telstra', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'data and tech', 'adapting', 'teamwork', 'data and tech'], note: 'Telstra uses HireVue for its first stage, with games and sometimes coding. Question count and timing here are typical values.' },
  { id: 'big4', name: 'Consulting and accounting', employer: 'Deloitte', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'commercial', 'conflict', 'organisation', 'adapting'], note: 'Typical one-way interview timings. Check the instructions in your invite.' },
  { id: 'three', name: 'Three questions after a test', employer: 'AustralianSuper', prep: 30, answer: 120, takes: 1, topics: ['motivation', 'integrity', 'teamwork'], note: 'Amberjack-style assessments finish with three one-take video questions.' },
  { id: 'aps', name: 'Public service', employer: 'the APS', prep: 60, answer: 180, takes: 1, topics: ['motivation', 'integrity', 'inclusion', 'organisation', 'conflict'], note: 'General practice for government roles, with longer answers. Timings are typical values.' },
];

/** One question per topic in order, never the same one twice in a session. */
export function draw(set: Pick<InterviewSet, 'topics'>, random: () => number = Math.random): Question[] {
  const used = new Set<Question>();
  return set.topics.map((t) => {
    const pool = QUESTIONS.filter((q) => q.topic === t && !used.has(q));
    const q = pool[Math.floor(random() * pool.length)];
    used.add(q);
    return q;
  });
}
export const fillEmployer = (s: string, employer: string) => s.replaceAll('{e}', employer.trim() || 'this company');

const FILLERS = ['um', 'uh', 'erm', 'like', 'basically', 'actually', 'you know', 'sort of', 'kind of', 'i guess'];
export function speechStats(transcript: string, seconds: number): { words: number; perMinute: number; fillers: [string, number][] } {
  const text = ` ${transcript.toLowerCase().replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ')} `;
  const words = text.trim() ? text.trim().split(' ').length : 0;
  const fillers = FILLERS.map((f) => [f, text.split(` ${f} `).length - 1] as [string, number]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return { words, perMinute: seconds > 5 ? Math.round((words / seconds) * 60) : 0, fillers };
}

export const CHECKS = [
  ['example', 'I used one specific, real example (or gave clear steps for a “what would you do”)'],
  ['i', 'Most of the time went on what I did'],
  ['result', 'I gave a clear result, with a number if I had one'],
  ['link', 'I tied it back to the role or the employer'],
  ['finish', 'I finished before the clock cut me off'],
  ['camera', 'I looked at the camera and spoke at a steady pace'],
] as const;
