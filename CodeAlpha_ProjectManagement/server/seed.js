import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Project from './models/Project.js';
import Task from './models/Task.js';
import Comment from './models/Comment.js';
import Activity from './models/Activity.js';

await connectDB();
const password = await bcrypt.hash('password123', 10);

async function ensureUser(email, name) {
  return User.findOneAndUpdate(
    { email },
    { $setOnInsert: { name, email, password } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

const demo = await ensureUser('demo@codealpha.dev', 'Demo Lead');
const avery = await ensureUser('avery@codealpha.dev', 'Avery Cole');
const mina = await ensureUser('mina@codealpha.dev', 'Mina Shah');

function utcDay(offset, hour = 15) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, 0, 0));
}

async function ensureProject({ name, owner, description, members }) {
  const project = await Project.findOneAndUpdate(
    { name, owner },
    { $setOnInsert: { description, members } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
  await Project.updateOne({ _id: project._id }, { $addToSet: { members: { $each: members } } });
  return project;
}

async function ensureTask(task) {
  return Task.findOneAndUpdate(
    { project: task.project, title: task.title },
    { $setOnInsert: task },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function ensureChecklist(projectId, title, checklist) {
  await Task.updateOne(
    { project: projectId, title, checklist: { $size: 0 } },
    { $set: { checklist } }
  );
}

async function ensureComment(taskId, authorId, text) {
  await Comment.findOneAndUpdate(
    { task: taskId, author: authorId, text },
    { $setOnInsert: {} },
    { upsert: true, setDefaultsOnInsert: true }
  );
}

async function ensureActivity(projectId, actorId, message, createdAt) {
  await Activity.findOneAndUpdate(
    { project: projectId, message },
    { $setOnInsert: { actor: actorId, createdAt, updatedAt: createdAt } },
    { upsert: true, setDefaultsOnInsert: true, timestamps: false }
  );
}

const launch = await ensureProject({
  name: 'Website launch',
  owner: demo._id,
  description: 'Get the new marketing site live with copy, design, and a final check.',
  members: [demo._id, avery._id, mina._id],
});

const onboarding = await ensureProject({
  name: 'Client onboarding',
  owner: demo._id,
  description: 'Bring the next studio client from signed agreement to a first working board.',
  members: [demo._id, avery._id, mina._id],
});

const press = await ensureProject({
  name: 'Press kit',
  owner: avery._id,
  description: 'Logo pack, boilerplate, and the stockist list for the spring mailer.',
  members: [avery._id, demo._id, mina._id],
});

await Project.updateOne({ _id: launch._id }, { $set: { archived: false } });

const launchCards = await Promise.all(
  [
    {
      title: 'Write the homepage',
      description: 'One headline, a short paragraph, and three reasons to care.',
      column: 'todo',
      position: 0,
      priority: 'high',
      dueDate: utcDay(-2),
      labels: ['Copy'],
      assignees: [demo._id],
      createdBy: demo._id,
    },
    {
      title: 'Collect two testimonials',
      description: 'Ask last semester’s clients for a sentence we can publish.',
      column: 'todo',
      position: 1,
      priority: 'medium',
      dueDate: utcDay(3),
      labels: ['Research'],
      assignees: [demo._id],
      createdBy: demo._id,
    },
    {
      title: 'Pick the launch domain',
      description: 'Shortlist three names and check that the .com is actually free.',
      column: 'todo',
      position: 10,
      priority: 'high',
      dueDate: utcDay(2),
      labels: ['Ops'],
      assignees: [demo._id],
      createdBy: demo._id,
      checklist: [
        { text: 'Check atelierandoak.com', done: true },
        { text: 'Check the short .studio name', done: false },
        { text: 'Send the shortlist to Avery', done: false },
      ],
    },
    {
      title: 'Write the pricing FAQ',
      description: 'Four questions: shipping, alterations, lead time, and returns.',
      column: 'todo',
      position: 11,
      priority: 'medium',
      dueDate: utcDay(5),
      labels: ['Copy'],
      assignees: [mina._id],
      createdBy: demo._id,
    },
    {
      title: 'Design the board layout',
      description: 'Three columns, readable cards, room for a comment thread.',
      column: 'inprogress',
      position: 0,
      priority: 'urgent',
      dueDate: utcDay(1),
      labels: ['Design'],
      assignees: [avery._id],
      createdBy: demo._id,
    },
    {
      title: 'Photograph the hero pieces',
      description: 'Three full looks and one detail of the stitching, on the oak table.',
      column: 'inprogress',
      position: 10,
      priority: 'urgent',
      dueDate: utcDay(0),
      labels: ['Photo'],
      assignees: [avery._id],
      createdBy: avery._id,
      checklist: [
        { text: 'Linen wrap, front and side', done: true },
        { text: 'Chelsea boot detail', done: true },
        { text: 'Coat on the rack', done: false },
      ],
    },
    {
      title: 'Wire the contact form',
      description: 'Name, email, and a message. Confirm the note actually arrives.',
      column: 'inprogress',
      position: 11,
      priority: 'high',
      dueDate: utcDay(1),
      labels: ['Build'],
      assignees: [mina._id],
      createdBy: mina._id,
    },
    {
      title: 'Publish the launch note',
      description: 'Short post once the homepage is approved.',
      column: 'done',
      position: 0,
      priority: 'low',
      dueDate: utcDay(-1),
      labels: ['Launch'],
      assignees: [demo._id],
      createdBy: avery._id,
    },
    {
      title: 'Choose the type pair',
      description: 'A display face for headlines and a text face that holds up at 16px.',
      column: 'done',
      position: 10,
      priority: 'low',
      dueDate: utcDay(-4),
      labels: ['Design'],
      assignees: [avery._id],
      createdBy: avery._id,
    },
    {
      title: 'Draft the about page',
      description: 'Who the studio is, where the work is made, and how to visit.',
      column: 'done',
      position: 11,
      priority: 'medium',
      dueDate: utcDay(-3),
      labels: ['Copy'],
      assignees: [demo._id],
      createdBy: demo._id,
      checklist: [
        { text: 'Studio paragraph', done: true },
        { text: 'Visit hours', done: true },
      ],
    },
  ].map((task) => ensureTask({ ...task, project: launch._id }))
);

await ensureChecklist(launch._id, 'Design the board layout', [
  { text: 'Column widths on a laptop', done: true },
  { text: 'Card spacing', done: false },
  { text: 'Empty column copy', done: false },
]);
await ensureChecklist(launch._id, 'Collect two testimonials', [
  { text: 'Email Mara at Northline', done: true },
  { text: 'Email the Portland tailor', done: false },
]);

const byTitle = Object.fromEntries(launchCards.map((card) => [card.title, card]));

await ensureComment(
  byTitle['Design the board layout']._id,
  avery._id,
  'Columns are in. I’ll tighten the card spacing next.'
);
await ensureComment(
  byTitle['Design the board layout']._id,
  demo._id,
  'Leave a little more air under the labels. They were sitting on the title.'
);
await ensureComment(
  byTitle['Photograph the hero pieces']._id,
  avery._id,
  'Shot list is the three hero pieces plus a detail of the stitching.'
);
await ensureComment(
  byTitle['Photograph the hero pieces']._id,
  demo._id,
  'Leave the boots for last. The light on the table is better after 4.'
);
await ensureComment(
  byTitle['Wire the contact form']._id,
  mina._id,
  'The form posts. Still checking that the confirmation email arrives.'
);

await Promise.all(
  [
    {
      title: 'Send the welcome note',
      description: 'A short hello, the shared board link, and who to ask when something is stuck.',
      column: 'todo',
      position: 0,
      priority: 'high',
      dueDate: utcDay(4),
      labels: ['Ops'],
      assignees: [demo._id],
      createdBy: demo._id,
    },
    {
      title: 'Set up the shared folder',
      description: 'Brand, contracts, and reference photos. Keep the contract out of the public folder.',
      column: 'todo',
      position: 1,
      priority: 'medium',
      dueDate: null,
      labels: ['Ops'],
      assignees: [mina._id],
      createdBy: demo._id,
      checklist: [
        { text: 'Create the folder', done: true },
        { text: 'Invite the client', done: false },
      ],
    },
    {
      title: 'Collect brand assets',
      description: 'Logo, colors, and two photos they are happy to see on the first board.',
      column: 'inprogress',
      position: 0,
      priority: 'urgent',
      dueDate: utcDay(-1),
      labels: ['Design'],
      assignees: [avery._id],
      createdBy: avery._id,
    },
    {
      title: 'Confirm the invoice contact',
      description: 'Name and email for the person who actually pays the invoice.',
      column: 'inprogress',
      position: 1,
      priority: 'medium',
      dueDate: utcDay(6),
      labels: ['Ops'],
      assignees: [demo._id],
      createdBy: mina._id,
    },
    {
      title: 'Schedule the kickoff',
      description: 'Forty minutes. Agenda is goals, the first three cards, and who approves copy.',
      column: 'done',
      position: 0,
      priority: 'low',
      dueDate: utcDay(-5),
      labels: ['Launch'],
      assignees: [mina._id],
      createdBy: demo._id,
    },
  ].map((task) => ensureTask({ ...task, project: onboarding._id }))
);

await Promise.all(
  [
    {
      title: 'List the stockists',
      description: 'Shops that carry the line, with city and a link.',
      column: 'todo',
      position: 0,
      priority: 'medium',
      dueDate: utcDay(8),
      labels: ['Research'],
      assignees: [mina._id],
      createdBy: avery._id,
    },
    {
      title: 'Export the logo pack',
      description: 'SVG and PNG, on light and on the indigo ground.',
      column: 'inprogress',
      position: 0,
      priority: 'high',
      dueDate: utcDay(1),
      labels: ['Design'],
      assignees: [avery._id],
      createdBy: avery._id,
      checklist: [
        { text: 'Wordmark SVG', done: true },
        { text: 'Mark on indigo', done: false },
      ],
    },
    {
      title: 'Write the boilerplate',
      description: 'One paragraph a magazine can paste without calling us.',
      column: 'done',
      position: 0,
      priority: 'low',
      dueDate: utcDay(-6),
      labels: ['Copy'],
      assignees: [demo._id],
      createdBy: demo._id,
    },
  ].map((task) => ensureTask({ ...task, project: press._id }))
);

await ensureActivity(launch._id, demo._id, 'Demo Lead added “Pick the launch domain”', utcDay(-1, 9));
await ensureActivity(launch._id, avery._id, 'Avery Cole moved “Photograph the hero pieces” to inprogress', utcDay(-1, 11));
await ensureActivity(launch._id, mina._id, 'Mina Shah commented on “Wire the contact form”', utcDay(0, 10));
await ensureActivity(launch._id, demo._id, 'Demo Lead added “Write the pricing FAQ”', utcDay(0, 14));
await ensureActivity(onboarding._id, avery._id, 'Avery Cole added “Collect brand assets”', utcDay(-2, 16));
await ensureActivity(press._id, avery._id, 'Avery Cole moved “Export the logo pack” to inprogress', utcDay(-1, 13));

console.log('Seeded Keith. password123 — demo@codealpha.dev, avery@codealpha.dev, mina@codealpha.dev');
process.exit(0);
