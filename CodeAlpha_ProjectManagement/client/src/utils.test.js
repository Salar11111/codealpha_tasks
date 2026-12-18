import { describe, expect, test } from 'vitest';
import { applyMove, filterTasks } from './utils.js';

const tasks = [
  { _id: 'a', title: 'Write copy', description: '', column: 'todo', position: 0, assignees: [{ _id: 'me' }], priority: 'high', labels: ['copy'], dueDate: null },
  { _id: 'b', title: 'Ship', description: 'homepage', column: 'todo', position: 1, assignees: [], priority: 'low', labels: [], dueDate: null },
];

describe('board helpers', () => {
  test('moving a card reindexes the destination column', () => {
    const next = applyMove(tasks, 'b', 'inprogress', 0);
    const moved = next.find((task) => task._id === 'b');
    const left = next.find((task) => task._id === 'a');
    expect(moved).toMatchObject({ column: 'inprogress', position: 0 });
    expect(left).toMatchObject({ column: 'todo', position: 0 });
  });

  test('filters match search, assignee, and label together', () => {
    const mine = filterTasks(tasks, { q: 'copy', assignee: 'me', label: 'copy' }, 'me');
    expect(mine.map((task) => task._id)).toEqual(['a']);
    expect(filterTasks(tasks, { priority: 'low' }, 'me').map((task) => task._id)).toEqual(['b']);
  });
});
