import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, loadWorkspaceTasks } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AvatarStack } from '../components/Avatar';
import { useWorkspace } from '../components/Layout';
import { COLUMNS, formatDay, PRIORITIES } from '../utils';

const STATUS_COLOR = { todo: '#94a3b8', inprogress: '#4f46e5', done: '#16a34a' };

function matches(text, query) {
  if (!query) return true;
  return text.toLowerCase().includes(query.trim().toLowerCase());
}

function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function weekEnd(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() + 7);
  return start;
}

export default function Dashboard() {
  const { user } = useAuth();
  const { search } = useWorkspace();
  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api('/projects').then((result) => result.projects),
  });
  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ['workspace-tasks', projects.map((project) => project._id).join(',')],
    enabled: projects.length > 0,
    queryFn: () => loadWorkspaceTasks(projects),
  });

  const searching = search.trim().length > 0;
  const visibleTasks = tasks.filter((task) => matches(`${task.title} ${task.projectName}`, search));
  const visibleProjects = projects.filter(
    (project) =>
      !searching ||
      matches(`${project.name} ${project.description || ''}`, search) ||
      visibleTasks.some((task) => String(task.projectId) === String(project._id))
  );
  const counts = { todo: 0, inprogress: 0, done: 0 };
  if (searching) {
    for (const task of visibleTasks) {
      if (counts[task.column] !== undefined) counts[task.column] += 1;
    }
  } else {
    for (const project of projects) {
      counts.todo += project.counts?.todo || 0;
      counts.inprogress += project.counts?.inprogress || 0;
      counts.done += project.counts?.done || 0;
    }
  }
  const stat = (value) => (searching && tasksLoading ? '—' : value);
  const total = counts.todo + counts.inprogress + counts.done;
  const horizon = weekEnd();
  const dueNow = visibleTasks
    .filter((task) => task.dueDate && task.column !== 'done' && new Date(task.dueDate).getTime() < horizon.getTime())
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const overdue = dueNow.filter((task) => new Date(task.dueDate).getTime() < Date.now());
  const priorities = PRIORITIES.filter((item) => item.id !== 'none').map((item) => ({
    ...item,
    count: visibleTasks.filter((task) => (task.priority || 'none') === item.id).length,
  }));
  const first = (user?.name || 'there').split(' ')[0];
  const next = dueNow[0];
  let attention = 'Nothing is due this week.';
  if (searching && tasksLoading) attention = 'Looking through tasks…';
  else if (overdue.length && next) attention = `${overdue.length} overdue. Next is “${next.title}”.`;
  else if (next) attention = `Next is “${next.title}”, due ${formatDay(next.dueDate)}.`;
  else if (searching) attention = 'Nothing due this week matches that search.';

  return (
    <section className="page home-page">
      <header className="home-intro">
        <h2 className="home-hello">{greeting()}, {first}</h2>
        <p className="home-attention">{attention}</p>
        <p className="home-status">
          {COLUMNS.map((column) => (
            <span key={column.id}>
              <i style={{ background: STATUS_COLOR[column.id] }} />
              {column.label}
              <b>{isLoading ? '—' : stat(counts[column.id])}</b>
            </span>
          ))}
        </p>
        <dl className="home-stats">
          <div><dt>Total</dt><dd>{isLoading ? '—' : stat(total)}</dd></div>
          <div><dt>Done</dt><dd>{stat(counts.done)}</dd></div>
          <div><dt>In progress</dt><dd>{stat(counts.inprogress)}</dd></div>
          <div className={overdue.length ? 'alert' : undefined}><dt>Overdue</dt><dd>{stat(overdue.length)}</dd></div>
        </dl>
        <div className="home-priorities" aria-label="Tasks by priority">
          {priorities.map((item) => (
            <span key={item.id} className={`pill ${item.id}`}>{item.label}<b>{stat(item.count)}</b></span>
          ))}
        </div>
      </header>

      <section className="home-block">
        <h2>Projects</h2>
        {visibleProjects.length === 0 && (
          <p className="muted">
            {isLoading ? 'Loading projects…' : projects.length === 0 ? 'No projects yet.' : 'Nothing matches that search.'}
          </p>
        )}
        <ul className="home-projects">
          {visibleProjects.map((project) => {
            const done = searching
              ? visibleTasks.filter((task) => String(task.projectId) === String(project._id) && task.column === 'done').length
              : project.counts?.done || 0;
            const sum = searching
              ? visibleTasks.filter((task) => String(task.projectId) === String(project._id)).length
              : (project.counts?.todo || 0) + (project.counts?.inprogress || 0) + done;
            const pct = sum ? Math.round((done / sum) * 100) : 0;
            return (
              <li key={project._id}>
                <Link to={`/projects/${project._id}`}>
                  <strong>{project.name}</strong>
                  <i className="meter" aria-hidden="true"><b style={{ width: `${pct}%` }} /></i>
                  <span className="tile-meta">
                    <AvatarStack people={project.members || []} />
                    <span>{done}/{sum || 0} done</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="home-block">
        <h2>Due this week</h2>
        {tasksLoading && projects.length > 0 && <p className="muted">Loading tasks…</p>}
        {dueNow.length === 0 && !tasksLoading && (
          <p className="muted">
            {searching ? 'Nothing matches that search.' : 'Nothing is due in the next seven days.'}
          </p>
        )}
        <ul className="deadline-list">
          {dueNow.map((task) => {
            const late = new Date(task.dueDate).getTime() < Date.now();
            return (
              <li key={task._id} className={late ? 'late' : undefined}>
                <span className={`status-dot ${task.column}`} />
                <div>
                  <Link to={`/projects/${task.projectId || task.project}?task=${task._id}`}>{task.title}</Link>
                  <small>{task.projectName}</small>
                </div>
                {task.priority && task.priority !== 'none' && <em className={`pill ${task.priority}`}>{task.priority}</em>}
                <em className={late ? 'pill danger' : 'pill'}>{late ? 'Overdue' : formatDay(task.dueDate)}</em>
              </li>
            );
          })}
        </ul>
      </section>
    </section>
  );
}
