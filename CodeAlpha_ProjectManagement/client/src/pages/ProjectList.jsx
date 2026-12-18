import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { AvatarStack } from '../components/Avatar';
import { useWorkspace } from '../components/Layout';

const STRIPES = ['#4f46e5', '#7c3aed', '#d97706', '#e11d48', '#0891b2', '#16a34a'];

export default function ProjectList() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const userId = user?.id;
  const { search } = useWorkspace();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('active');
  const [form, setForm] = useState({ name: '', description: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialogEntered, setDialogEntered] = useState(false);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api('/projects').then((result) => result.projects),
  });
  const { data: archived = [] } = useQuery({
    queryKey: ['projects', 'archived'],
    queryFn: () => api('/projects?archived=1').then((result) => result.projects),
  });

  useEffect(() => {
    if (params.get('new') === '1') setOpen(true);
  }, [params]);

  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setDialogEntered(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setDialogEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const createMutation = useMutation({
    mutationFn: (payload) => api('/projects', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      navigate(`/projects/${data.project._id}`);
    },
    onError: (err) => setError(err.message),
  });

  async function createProject(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createMutation.mutateAsync(form);
    } catch {
      // error handled by mutation
    } finally {
      setBusy(false);
    }
  }

  const query = search.trim().toLowerCase();
  const source = filter === 'archived' ? archived : projects;
  const shown = source.filter((project) => !query || `${project.name} ${project.description || ''}`.toLowerCase().includes(query));

  return (
    <section className="page forge-page">
      <div className="view-toolbar">
        <div>
          <h2>Projects</h2>
          <p>Manage and organize your projects</p>
        </div>
        <button type="button" className="btn btn-small" onClick={() => setOpen(true)}>
          <Plus size={16} aria-hidden="true" /> New project
        </button>
      </div>
      <div className="chip-row" role="tablist" aria-label="Project filter">
        {[
          ['active', `Active ${projects.length}`],
          ['archived', `Archived ${archived.length}`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={filter === id ? 'chip on' : 'chip'}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {error && !open && <p className="error" aria-live="polite">{error}</p>}
      {isLoading && <p className="muted">Loading projects…</p>}
      {!isLoading && shown.length === 0 && <p className="muted">No projects in this view.</p>}
      <ul className="project-grid">
        {shown.map((project, index) => {
          const done = project.counts?.done || 0;
          const sum = (project.counts?.todo || 0) + (project.counts?.inprogress || 0) + done;
          const pct = sum ? Math.round((done / sum) * 100) : 0;
          const owner = String(project.owner?._id || project.owner) === String(userId);
          return (
            <li key={project._id} className="project-tile" style={{ '--stripe': STRIPES[index % STRIPES.length] }}>
              <Link to={`/projects/${project._id}`}>
                <strong>{project.name}</strong>
                <p>{project.description || 'No description yet.'}</p>
                <div className="tile-progress">
                  <span>Progress</span>
                  <b>{done}/{sum || 0}</b>
                </div>
                <i className="meter"><b style={{ width: `${pct}%` }} /></i>
                <span className="card-people">
                  <AvatarStack people={project.members || []} />
                  <span className="muted">{project.members?.length || 0}</span>
                </span>
              </Link>
              {owner && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() =>
                    api(`/projects/${project._id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ archived: filter !== 'archived' }),
                    }).then(() => {
                      queryClient.invalidateQueries({ queryKey: ['projects'] });
                    })
                  }
                >
                  {filter === 'archived' ? 'Restore' : 'Archive'}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {open && (
        <div className={`dialog-back${dialogEntered ? ' open' : ''}`} onMouseDown={() => { setOpen(false); setParams({}); }}>
          <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="new-project-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="dialog-close icon-btn" aria-label="Close" onClick={() => { setOpen(false); setParams({}); }}>
              <X size={18} />
            </button>
            <header className="dialog-head">
              <h2 id="new-project-title">New project</h2>
              <p>The name and description show on the board and in the project list.</p>
            </header>
            <form className="dialog-form" onSubmit={createProject}>
              <label>
                Name
                <input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} required autoFocus />
              </label>
              <label>
                Description
                <textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="What this project is for" />
              </label>
              {error && <p className="error" aria-live="polite">{error}</p>}
              <div className="dialog-actions">
                <button className="btn-small" type="button" onClick={() => { setOpen(false); setParams({}); }}>Cancel</button>
                <button className="btn" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create project'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
