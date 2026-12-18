import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, loadWorkspaceTasks } from '../api/client';
import { useWorkspace } from '../components/Layout';
import { formatDay, startOfTodayUtc } from '../utils';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function weekStart(value) {
  const date = new Date(value);
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - date.getUTCDay()));
  return start.toISOString().slice(0, 10);
}

function addDays(iso, count) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}

export default function Roadmap() {
  const { search } = useWorkspace();
  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api('/projects').then((result) => result.projects),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ['workspace-tasks', projects.map((project) => project._id).join(',')],
    enabled: projects.length > 0,
    queryFn: () => loadWorkspaceTasks(projects),
  });

  const today = startOfTodayUtc().toISOString().slice(0, 10);
  const query = search.trim().toLowerCase();
  const visible = tasks.filter((task) => !query || `${task.title} ${task.projectName}`.toLowerCase().includes(query));
  const scheduled = new Map();
  const unscheduled = [];
  for (const task of visible) {
    if (!task.dueDate) {
      unscheduled.push(task);
      continue;
    }
    const key = weekStart(task.dueDate);
    if (!scheduled.has(key)) scheduled.set(key, []);
    scheduled.get(key).push(task);
  }
  const weeks = [...scheduled.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const dated = visible.length - unscheduled.length;
  const done = visible.filter((task) => task.dueDate && task.column === 'done').length;

  return (
    <section className="page forge-page roadmap-page">
      <div className="view-toolbar">
        <div>
          <h2>Roadmap</h2>
          <p>Each card sits on the day it is due. Weeks run Sunday to Saturday.</p>
        </div>
      </div>

      <div className="roadmap-summary">
        <article><span>Weeks on the board</span><strong>{weeks.length}</strong></article>
        <article><span>Dated tasks</span><strong>{dated}</strong></article>
        <article><span>Dated and done</span><strong>{done}</strong></article>
        <article><span>No due date</span><strong>{unscheduled.length}</strong></article>
      </div>

      {isLoading && <p className="muted">Loading…</p>}
      {weeks.length === 0 && !isLoading && <p className="muted">No dated cards yet. Add a due date on a task and it lands on a day here.</p>}

      <ol className="schedule">
        {weeks.map(([start, items]) => {
          const finished = items.filter((task) => task.column === 'done').length;
          const pct = Math.round((finished / items.length) * 100);
          const end = addDays(start, 6);
          const days = DAY_NAMES.map((name, index) => {
            const iso = addDays(start, index);
            return {
              name,
              iso,
              number: Number(iso.slice(8)),
              today: iso === today,
              past: iso < today,
              tasks: items
                .filter((task) => task.dueDate.slice(0, 10) === iso)
                .sort((a, b) => a.title.localeCompare(b.title)),
            };
          });
          return (
            <li key={start} className="schedule-week">
              <div className="schedule-mark">
                <strong>{formatDay(start)}</strong>
                <span>{formatDay(start)} – {formatDay(end)}</span>
                <p>{finished}/{items.length} done</p>
                <i className="meter" aria-hidden="true"><b style={{ width: `${pct}%` }} /></i>
              </div>
              <div className="schedule-days">
                {days.map((day) => (
                  <div key={day.iso} className={`schedule-day${day.today ? ' today' : ''}${day.past ? ' past' : ''}`}>
                    <header>
                      <span>{day.name}</span>
                      <em>{day.number}</em>
                    </header>
                    {day.tasks.map((task) => {
                      const late = day.past && task.column !== 'done';
                      return (
                        <Link
                          key={task._id}
                          to={`/projects/${task.projectId || task.project}?task=${task._id}`}
                          className={`schedule-task ${task.column}${late ? ' late' : ''}`}
                        >
                          <span>{task.title}</span>
                          <small>{task.projectName}</small>
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ol>

      <section className="undated-board">
        <header>
          <h2>No due date</h2>
          <span>{unscheduled.length}</span>
        </header>
        {unscheduled.length === 0 ? (
          <p className="muted">Every open card has a date.</p>
        ) : (
          <ul>
            {unscheduled.map((task) => (
              <li key={task._id}>
                <Link to={`/projects/${task.projectId || task.project}?task=${task._id}`}>{task.title}</Link>
                <small>{task.projectName}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
