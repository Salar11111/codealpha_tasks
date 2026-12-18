import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, loadWorkspaceTasks } from '../api/client';
import { useWorkspace } from '../components/Layout';
import Avatar from '../components/Avatar';

const STRIPES = ['#4f46e5', '#7c3aed', '#0891b2', '#e11d48', '#d97706', '#16a34a'];

export default function Team() {
  const { search } = useWorkspace();
  const queryClient = useQueryClient();
  const [projectId, setProjectId] = useState('');
  const [email, setEmail] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const { data: projects = [] } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api('/projects').then((result) => result.projects),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ['workspace-tasks', projects.map((project) => project._id).join(',')],
    enabled: projects.length > 0,
    queryFn: () => loadWorkspaceTasks(projects),
  });

  const people = new Map();
  for (const project of projects) {
    for (const member of project.members || []) {
      const id = String(member._id);
      if (!people.has(id)) people.set(id, { ...member, tasks: [] });
    }
  }
  for (const task of tasks) {
    for (const person of task.assignees || []) {
      const id = String(person._id);
      if (!people.has(id)) people.set(id, { ...person, tasks: [] });
      people.get(id).tasks.push(task);
    }
  }
  const query = search.trim().toLowerCase();
  const list = [...people.values()].filter((person) =>
    !query || `${person.name} ${person.email || ''}`.toLowerCase().includes(query)
  );

  async function invite(event) {
    event.preventDefault();
    setError('');
    setNote('');
    try {
      await api(`/projects/${projectId}/members`, { method: 'POST', body: JSON.stringify({ email }) });
      setEmail('');
      setNote('Invite sent.');
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="page forge-page">
      <div className="view-toolbar">
        <div>
          <h2>Team</h2>
          <p>People on your projects, and how much is on their plate.</p>
        </div>
        <form className="invite" onSubmit={invite}>
          <select aria-label="Project" value={projectId} onChange={(event) => setProjectId(event.target.value)} required>
            <option value="">Project</option>
            {projects.map((project) => (
              <option key={project._id} value={project._id}>{project.name}</option>
            ))}
          </select>
          <input
            type="email"
            required
            placeholder="name@email.com"
            aria-label="Member email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button className="btn btn-small" type="submit">Add member</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {note && <p className="muted">{note}</p>}
      {list.length === 0 && <p className="muted">No teammates yet. Create a project, then invite someone who already has an account.</p>}
      <ul className="people-grid">
        {list.map((person, index) => {
          const open = person.tasks.filter((task) => task.column !== 'done');
          const buckets = { low: 0, medium: 0, high: 0, urgent: 0 };
          for (const task of open) {
            if (buckets[task.priority] !== undefined) buckets[task.priority] += 1;
          }
          return (
            <li key={person._id} className="person-card" style={{ '--stripe': STRIPES[index % STRIPES.length] }}>
              <header>
                <Avatar name={person.name} />
                <div>
                  <strong>{person.name}</strong>
                  <small>{person.email}</small>
                </div>
              </header>
              <p className="load-line"><span>Task load</span><b>{open.length} open</b></p>
              <div className="load-bar" aria-hidden="true">
                {Object.entries(buckets).map(([key, count]) => (
                  count > 0 ? <i key={key} className={key} style={{ flex: count }} /> : null
                ))}
              </div>
              <p className="pill-row">
                {Object.entries(buckets).filter(([, count]) => count > 0).map(([key, count]) => (
                  <em key={key} className={`pill ${key}`}>{key} {count}</em>
                ))}
                {open.length === 0 && <em className="pill">Clear</em>}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
