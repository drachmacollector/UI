export type Agent = {
  id: string; file: string; lobe: string; role: string; blurb: string;
  task: string; tool: string; conf: string; pos: [number, number, number];
  chat: string;
};

// Brain coordinates: +x = front (frontal), +y = up, +z = right hemisphere.
export const AGENTS: Agent[] = [
  { id: 'planner', file: 'planner.md', lobe: 'frontal', role: 'planner', blurb: 'splits goal', task: 'pricing page v2', tool: 'plan()', conf: '94% · step 3/9', pos: [0.78, 0.32, 0.3], chat: 'goal: ship pricing page v2 → 4 subtasks' },
  { id: 'research', file: 'research.md', lobe: 'parietal', role: 'researcher', blurb: 'reads sources', task: '3 competitor pages', tool: 'browser.read', conf: '91% · step 7/9', pos: [-0.25, 0.66, 0.28], chat: 'read 3 competitor pages · 12 price points' },
  { id: 'critic', file: 'critic.md', lobe: 'occipital', role: 'critic', blurb: 'reviews', task: 'contrast 3.9:1', tool: 'lint · a11y', conf: '97% · step 5/9', pos: [-0.9, 0.18, 0.25], chat: 'scan ui · CTA contrast 3.9:1 → needs 4.5' },
  { id: 'memory', file: 'memory.md', lobe: 'hippocampus', role: 'memory', blurb: 'files results', task: 'memory/pricing.md', tool: 'index.link', conf: '99% · step 7/9', pos: [-0.18, -0.2, 0.32], chat: 'filed → memory/pricing.md · 4 links' },
  { id: 'coder', file: 'coder.md', lobe: 'temporal', role: 'coder', blurb: 'writes code', task: 'pricing.tsx · 142 ln', tool: 'repo.write', conf: '88% · step 5/9', pos: [0.3, -0.3, 0.62], chat: 'write pricing.tsx · 142 lines · tests 18/18' },
  { id: 'executor', file: 'executor.md', lobe: 'motor cortex', role: 'executor', blurb: 'runs tools', task: 'deploy preview', tool: 'ci.run', conf: '92% · step 6/9', pos: [0.12, 0.74, 0.12], chat: 'deploy preview → pricing-v2.preview' },
];

export const CHAT_TABS = ['planner', 'researcher', 'coder', 'critic', 'executor', 'memory'];

export const INGEST = [
  ['DOC', 'brand guide v4.pdf', '→ coder'],
  ['CODE', 'PR #212 review', '→ researcher'],
  ['MAIL', 're: launch date', 'ok +7'],
  ['WEB', 'competitor pricing · 3 pages', 'ok +2'],
  ['API', 'analytics · funnel', 'ok +2'],
  ['DOC', 'roadmap Q4', 'ok +6'],
  ['CODE', 'tests failing · 2', 'ok +5'],
  ['MAIL', 'legal: terms update', 'ok +5'],
  ['WEB', 'g2 reviews · 40', 'ok +7'],
  ['API', 'stripe · plans', 'ok +3'],
  ['DOC', 'copy deck v2', 'ok +4'],
  ['CODE', 'lighthouse ci', 'ok +1'],
] as const;

export const LOG_LINES = [
  'patch · button.css', 'cdn purge · 3 edges', 'notify planner', 'rollback plan ready', 'deploy · 41s',
  'lighthouse 98', 'health 200 · 84 ms', 'tests 18/18 pass', 'memory.link pricing', 'a11y contrast 4.6:1',
  'browser.read stripe.com', 'repo.write pricing.tsx', 'critic → coder · fix', 'plan() 4 subtasks', 'cache warm · 12 keys',
];
