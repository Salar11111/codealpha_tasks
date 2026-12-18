import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, defaultAnimateLayoutChanges, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useWorkspace } from '../components/Layout';
import TaskDialog from '../components/TaskDialog';
import { AvatarStack, ChecklistMark, CommentCount, DueMark, PriorityMark } from '../components/Avatar';
import Avatar from '../components/Avatar';
import { COLUMNS, PRIORITIES, applyMove, dateInputValue, dueState, filterTasks, labelColor, when } from '../utils';

function activityText(message = '') {
  return COLUMNS.reduce(
    (text, column) => text.replace(new RegExp(` to ${column.id}$`), ` to ${column.label}`),
    message
  );
}

function AddCard({ onCreate }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  if (!open) {
    return (
      <button type="button" className="add-card-trigger" onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        Add a card
      </button>
    );
  }

  return (
    <form
      className="add-card"
      onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return;
        onCreate(title.trim());
        setTitle('');
        inputRef.current?.focus();
      }}
    >
      <textarea
        ref={inputRef}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Enter a title for this card…"
        aria-label="Card title"
        rows={2}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false);
            setTitle('');
          }
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <span className="add-card-actions">
        <button className="btn btn-small" type="submit">
          Add card
        </button>
        <button
          type="button"
          className="icon-btn"
          aria-label="Cancel"
          onClick={() => {
            setOpen(false);
            setTitle('');
          }}
        >
          <X size={16} />
        </button>
      </span>
    </form>
  );
}

const MOVE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

function animateLayoutChanges(args) {
  return defaultAnimateLayoutChanges({ ...args, wasDragging: true });
}

function CardFace({ task }) {
  const labels = task.labels || [];
  const hasFoot =
    task.priority && task.priority !== 'none'
      ? true
      : Boolean(task.dueDate || task.commentCount || (task.checklist || []).length || (task.assignees || []).length);

  return (
    <>
      {labels.length > 0 && (
        <span className="card-labels" aria-label={`Labels: ${labels.join(', ')}`}>
          {labels.map((label) => (
            <span key={label} className="label-chip">
              <i style={{ background: labelColor(label) }} aria-hidden="true" />
              {label}
            </span>
          ))}
        </span>
      )}
      <h3>{task.title}</h3>
      {hasFoot && (
        <span className="card-foot">
          <span className="card-meta">
            <PriorityMark priority={task.priority} />
            <DueMark value={task.dueDate} column={task.column} />
            <ChecklistMark checklist={task.checklist} />
            <CommentCount count={task.commentCount} />
          </span>
          <AvatarStack people={task.assignees || []} />
        </span>
      )}
    </>
  );
}

function TaskCard({ task, onOpen, skipOpenRef }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useSortable({
    id: String(task._id),
    animateLayoutChanges,
  });
  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? 'none' : `transform 180ms ${MOVE_EASE}`,
  };

  return (
    <article
      ref={setNodeRef}
      style={style}
      className={isDragging ? 'card dragging' : 'card'}
      {...listeners}
      {...attributes}
      role="group"
      tabIndex={-1}
    >
      <button
        type="button"
        className="card-open"
        onClick={() => {
          if (skipOpenRef.current) return;
          onOpen(task);
        }}
      >
        <CardFace task={task} />
      </button>
    </article>
  );
}

function Column({ column, tasks, onOpen, skipOpenRef, onCreate, filtering, columnIndex }) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  return (
    <section
      ref={setNodeRef}
      className={isOver ? `column column-${column.id} over` : `column column-${column.id}`}
      style={{ '--col-i': columnIndex }}
    >
      <header className="column-head">
        <h2>
          <i className={`status-dot ${column.id}`} aria-hidden="true" />
          {column.label}
        </h2>
        <span className="count">{tasks.length}</span>
      </header>
      <div className="column-body">
        <SortableContext items={tasks.map((task) => String(task._id))} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard key={task._id} task={task} onOpen={onOpen} skipOpenRef={skipOpenRef} />
          ))}
        </SortableContext>
        {tasks.length === 0 && <p className="empty-col">{filtering ? 'No matches' : 'Drop cards here'}</p>}
      </div>
      <AddCard onCreate={onCreate} />
    </section>
  );
}

function ListView({ tasks, onOpen, onPatch }) {
  return (
    <div className="table-scroll">
      <table className="task-table">
        <thead>
          <tr>
            <th>Task</th>
            <th>Status</th>
            <th>Priority</th>
            <th>Due</th>
            <th>People</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => {
            const due = dueState(task.dueDate, task.column);
            return (
              <tr key={task._id}>
                <td>
                  <button type="button" className="linkish" onClick={() => onOpen(task)}>
                    {task.title}
                  </button>
                </td>
                <td>
                  <select
                    aria-label={`Status for ${task.title}`}
                    value={task.column}
                    onChange={(event) => onPatch(task._id, { column: event.target.value })}
                  >
                    {COLUMNS.map((column) => (
                      <option key={column.id} value={column.id}>
                        {column.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    aria-label={`Priority for ${task.title}`}
                    value={task.priority || 'none'}
                    onChange={(event) => onPatch(task._id, { priority: event.target.value })}
                  >
                    {PRIORITIES.map((priority) => (
                      <option key={priority.id} value={priority.id}>
                        {priority.label}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    type="date"
                    aria-label={`Due date for ${task.title}`}
                    className={due?.overdue ? 'overdue' : undefined}
                    value={dateInputValue(task.dueDate)}
                    onChange={(event) => onPatch(task._id, { dueDate: event.target.value || null })}
                  />
                </td>
                <td>
                  <AvatarStack people={task.assignees || []} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function Board() {
  const { id } = useParams();
  const { user } = useAuth();
  const socket = useSocket();
  const { setTitle, refreshProjects } = useWorkspace();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ name: '', description: '' });
  const [editError, setEditError] = useState('');
  const [editBusy, setEditBusy] = useState(false);
  const [undo, setUndo] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const activityRef = useRef(null);
  const [editEntered, setEditEntered] = useState(false);
  const editDialogRef = useRef(null);
  const [liveComment, setLiveComment] = useState(null);
  const tasksRef = useRef([]);
  const skipOpen = useRef(false);
  const [dragId, setDragId] = useState(null);
  const seenComments = useRef(new Set());
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    if (!activityOpen) return undefined;
    function onDoc(event) {
      if (!activityRef.current?.contains(event.target)) setActivityOpen(false);
    }
    function onKey(event) {
      if (event.key === 'Escape') setActivityOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [activityOpen]);

  const { data: boardData, isLoading: boardLoading, error: boardError } = useQuery({
    queryKey: ['project', id],
    queryFn: () => api(`/projects/${id}`).then((result) => ({
      project: result.project,
      tasks: result.tasks,
      activities: result.activities || [],
    })),
  });
  const project = boardData?.project || null;
  const tasks = boardData?.tasks || [];
  const activities = boardData?.activities || [];
  const ready = !boardLoading;

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const replaceTasks = useCallback((next) => {
    if (!Array.isArray(next)) return;
    tasksRef.current = next;
    queryClient.setQueryData(['project', id], (current) => (current ? { ...current, tasks: next } : current));
    queryClient.invalidateQueries({ queryKey: ['projects'] });
    queryClient.invalidateQueries({ queryKey: ['workspace-tasks'] });
  }, [id, queryClient]);

  const filters = {
    q: params.get('q') || '',
    assignee: params.get('assignee') || '',
    priority: params.get('priority') || '',
    due: params.get('due') || '',
    label: params.get('label') || '',
  };
  const view = params.get('view') === 'list' ? 'list' : 'board';
  const filtering = Boolean(filters.q || filters.assignee || filters.priority || filters.due || filters.label);
  const activeFilterCount = [filters.assignee, filters.priority, filters.due, filters.label].filter(Boolean).length;
  const showFilterFields = filtersOpen || activeFilterCount > 0;
  const filtered = filterTasks(tasks, filters, user?.id);
  const requestedId = params.get('task');
  const active = tasks.find((task) => String(task._id) === requestedId) || null;
  const labelOptions = [...new Set(tasks.flatMap((task) => task.labels || []))].sort((a, b) => a.localeCompare(b));
  const ownerId = String(project?.owner?._id || project?.owner || '');

  function setFilter(key, value) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (!value) next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true }
    );
  }

  function clearFilters() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        ['q', 'assignee', 'priority', 'due', 'label'].forEach((key) => next.delete(key));
        return next;
      },
      { replace: true }
    );
  }

  function setView(nextView) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (nextView === 'list') next.set('view', 'list');
        else next.delete('view');
        return next;
      },
      { replace: true }
    );
  }

  function openTask(task) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.set('task', task._id);
        return next;
      },
      { replace: true }
    );
  }

  function closeTask() {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('task');
        return next;
      },
      { replace: true }
    );
  }

  useEffect(() => {
    seenComments.current = new Set();
  }, [id]);

  useEffect(() => {
    if (boardData) setError('');
  }, [boardData]);

  useEffect(() => {
    if (boardError) setError(boardError.message);
  }, [boardError]);

  useEffect(() => {
    if (project?.name) setTitle(project.name);
  }, [project?.name, setTitle]);

  useEffect(() => {
    if (!ready || !requestedId) return;
    if (tasks.some((task) => String(task._id) === requestedId)) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete('task');
        return next;
      },
      { replace: true }
    );
  }, [ready, requestedId, tasks, setParams]);

  useEffect(() => {
    if (!socket || !id) return undefined;
    socket.emit('join-project', id);
    const onSync = (next) => replaceTasks(next);
    const onComment = (payload) => noteComment(payload);
    const onActivity = (activity) => queryClient.setQueryData(['project', id], (current) =>
      current ? { ...current, activities: [activity, ...current.activities].slice(0, 20) } : current
    );
    socket.on('tasks:sync', onSync);
    socket.on('comment:created', onComment);
    socket.on('activity:created', onActivity);
    return () => {
      socket.off('tasks:sync', onSync);
      socket.off('comment:created', onComment);
      socket.off('activity:created', onActivity);
    };
  }, [socket, id, replaceTasks]);

  useEffect(() => {
    if (!editing) return undefined;
    function onKey(event) {
      if (event.key === 'Escape') setEditing(false);
      if (event.key !== 'Tab') return;
      const dialog = editDialogRef.current;
      if (!dialog) return;
      const focusable = dialog.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing]);

  useEffect(() => {
    if (!editing) {
      setEditEntered(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setEditEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [editing]);

  function noteComment(payload) {
    const commentId = payload?.comment?._id;
    if (commentId && seenComments.current.has(String(commentId))) {
      setLiveComment(payload);
      return;
    }
    if (commentId) seenComments.current.add(String(commentId));
    setLiveComment(payload);
    if (!payload?.taskId) return;
    const next = tasksRef.current.map((task) =>
      String(task._id) === String(payload.taskId) ? { ...task, commentCount: (task.commentCount || 0) + 1 } : task
    );
    replaceTasks(next);
  }

  async function toggleArchive() {
    setError('');
    try {
      await api(`/projects/${project._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ archived: !project.archived }),
      });
      await queryClient.invalidateQueries({ queryKey: ['project', id] });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      refreshProjects();
    } catch (err) {
      setError(err.message);
    }
  }

  async function invite(event) {
    event.preventDefault();
    setError('');
    try {
      const data = await api(`/projects/${id}/members`, { method: 'POST', body: JSON.stringify({ email }) });
      queryClient.setQueryData(['project', id], (current) => (current ? { ...current, project: data.project } : current));
      setEmail('');
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      refreshProjects();
    } catch (err) {
      setError(err.message);
    }
  }

  async function createTask(title, column = 'todo') {
    setError('');
    try {
      const data = await api(`/projects/${id}/tasks`, {
        method: 'POST',
        body: JSON.stringify({ title, column }),
      });
      replaceTasks(data.tasks);
      refreshProjects();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveTask(taskId, partial) {
    const previous = tasksRef.current;
    setError('');
    const optimistic = previous.map((task) => (String(task._id) === String(taskId) ? { ...task, ...partial } : task));
    replaceTasks(optimistic);
    try {
      const data = await api(`/projects/${id}/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify(partial),
      });
      replaceTasks(data.tasks);
    } catch (err) {
      replaceTasks(previous);
      setError(err.message);
    }
  }

  function startEdit() {
    setDraft({ name: project.name, description: project.description || '' });
    setEditError('');
    setEditing(true);
  }

  async function saveDetails(event) {
    event.preventDefault();
    setEditBusy(true);
    setEditError('');
    try {
      const data = await api(`/projects/${id}`, { method: 'PATCH', body: JSON.stringify(draft) });
      queryClient.setQueryData(['project', id], (current) => (current ? { ...current, project: data.project } : current));
      setTitle(data.project.name);
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      refreshProjects();
      setEditing(false);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setEditBusy(false);
    }
  }

  async function onDragEnd(event) {
    setDragId(null);
    window.setTimeout(() => {
      skipOpen.current = false;
    }, 0);
    const { active: dragged, over } = event;
    if (!over || dragged.id === over.id) return;
    const moving = tasksRef.current.find((task) => String(task._id) === String(dragged.id));
    if (!moving) return;
    const overColumn = COLUMNS.some((column) => column.id === over.id)
      ? over.id
      : tasksRef.current.find((task) => String(task._id) === String(over.id))?.column;
    if (!overColumn) return;
    const others = tasksRef.current.filter((task) => String(task._id) !== String(moving._id));
    const destination = others.filter((task) => task.column === overColumn).sort((a, b) => a.position - b.position);
    let index = destination.length;
    if (!COLUMNS.some((column) => column.id === over.id)) {
      const overIndex = destination.findIndex((task) => String(task._id) === String(over.id));
      if (overIndex >= 0) index = overIndex;
    }
    const previous = tasksRef.current;
    const snapshot = { id: moving._id, column: moving.column, position: moving.position, title: moving.title };
    replaceTasks(applyMove(previous, moving._id, overColumn, index));
    setError('');
    try {
      const data = await api(`/projects/${id}/tasks/${moving._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ column: overColumn, position: index }),
      });
      replaceTasks(data.tasks);
      if (snapshot.column !== overColumn || snapshot.position !== index) setUndo(snapshot);
    } catch (err) {
      replaceTasks(previous);
      setError(err.message);
    }
  }

  async function undoMove() {
    if (!undo) return;
    const snapshot = undo;
    setUndo(null);
    try {
      const data = await api(`/projects/${id}/tasks/${snapshot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ column: snapshot.column, position: snapshot.position }),
      });
      replaceTasks(data.tasks);
    } catch (err) {
      setError(err.message);
    }
  }

  if (error && !project) return <p className="error page-pad" aria-live="polite">{error}</p>;
  if (!project) return <p className="muted page-pad">Loading board…</p>;

  const listed = [...filtered].sort((a, b) => {
    const rank = { todo: 0, inprogress: 1, done: 2 };
    return rank[a.column] - rank[b.column] || a.position - b.position;
  });

  return (
    <section className="page board-page">
      <div className="page-head">
        <div>
          <div className="title-row">
            <h2>{project.name}</h2>
            <button type="button" className="text-btn" onClick={startEdit}>
              Edit
            </button>
            {String(project.owner?._id || project.owner) === String(user?.id) && (
              <button
                type="button"
                className="text-btn"
                onClick={toggleArchive}
              >
                {project.archived ? 'Restore' : 'Archive'}
              </button>
            )}
            <div className="activity-wrap" ref={activityRef}>
              <button
                type="button"
                className="text-btn"
                aria-expanded={activityOpen}
                onClick={() => setActivityOpen((value) => !value)}
              >
                Activity{activities.length > 0 ? ` · ${activities.length}` : ''}
              </button>
              {activityOpen && (
                <div className="activity-panel" role="region" aria-label="Recent activity">
                  <header>
                    <span>Recent activity</span>
                    <span>{activities.length}</span>
                  </header>
                  {activities.length === 0 ? (
                    <p className="activity-empty muted">No activity yet.</p>
                  ) : (
                    <ul className="activity-list">
                      {activities.map((item) => {
                        const name = item.actor?.name || '';
                        const text = activityText(item.message);
                        const named = name && text.startsWith(`${name} `);
                        return (
                          <li key={item._id} className="activity-item">
                            <Avatar name={name || 'Member'} size="sm" />
                            <div>
                              <p>
                                {named ? (
                                  <>
                                    <strong>{name}</strong> {text.slice(name.length + 1)}
                                  </>
                                ) : (
                                  text
                                )}
                              </p>
                              <time dateTime={item.createdAt}>{when(item.createdAt)}</time>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>
          <p className="muted lede">{project.description || 'No description yet.'}</p>
        </div>
        <form className="invite" onSubmit={invite}>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Invite by email"
            aria-label="Invite by email"
            required
          />
          <button className="btn btn-small" type="submit">
            Invite
          </button>
        </form>
      </div>
      {undo && (
        <p className="undo-bar" role="status">
          Moved “{undo.title}”.{' '}
          <button type="button" className="text-btn" onClick={undoMove}>
            Undo
          </button>
        </p>
      )}
      <div className="filters">
        <div className="member-row">
          {project.members.map((member) => {
            const isOwner = String(member._id) === ownerId;
            return (
              <span key={member._id} className="member">
                <Avatar name={member.name} size="sm" />
                {member.name}
                {isOwner && <em>Owner</em>}
              </span>
            );
          })}
        </div>
        <div className="filter-tools">
          <label className="search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              value={filters.q}
              onChange={(event) => setFilter('q', event.target.value)}
              placeholder="Search cards"
              aria-label="Search cards"
            />
          </label>
          <button
            type="button"
            className="filter-toggle"
            aria-expanded={showFilterFields}
            onClick={() => setFiltersOpen((value) => !value)}
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Filters{activeFilterCount > 0 ? ` · ${activeFilterCount}` : ''}
          </button>
          {filtering && (
            <button type="button" className="text-btn" onClick={clearFilters}>
              Clear
            </button>
          )}
          {filtering && <span className="muted filter-meta">{filtered.length} shown</span>}
          <div className="view-toggle" role="group" aria-label="Board layout">
            <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}>
              <LayoutGrid size={16} aria-hidden="true" /> Board
            </button>
            <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <List size={16} aria-hidden="true" /> List
            </button>
          </div>
        </div>
      </div>
      {showFilterFields && (
        <div className="filter-fields">
          <select aria-label="Filter by person" value={filters.assignee} onChange={(event) => setFilter('assignee', event.target.value)}>
            <option value="">Anyone</option>
            <option value="me">Me</option>
            {project.members.map((member) => (
              <option key={member._id} value={member._id}>
                {member.name}
              </option>
            ))}
          </select>
          <select aria-label="Filter by priority" value={filters.priority} onChange={(event) => setFilter('priority', event.target.value)}>
            <option value="">Any priority</option>
            {PRIORITIES.map((priority) => (
              <option key={priority.id} value={priority.id}>
                {priority.label}
              </option>
            ))}
          </select>
          <select aria-label="Filter by due date" value={filters.due} onChange={(event) => setFilter('due', event.target.value)}>
            <option value="">Any due date</option>
            <option value="overdue">Overdue</option>
            <option value="week">Next 7 days</option>
            <option value="none">No date</option>
          </select>
          <select aria-label="Filter by label" value={filters.label} onChange={(event) => setFilter('label', event.target.value)}>
            <option value="">Any label</option>
            {labelOptions.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}
      {error && <p className="error" aria-live="polite">{error}</p>}
      {view === 'board' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={(event) => {
            skipOpen.current = true;
            setDragId(String(event.active.id));
          }}
          onDragCancel={() => {
            skipOpen.current = false;
            setDragId(null);
          }}
          onDragEnd={onDragEnd}
        >
          <div className="board">
            {COLUMNS.map((column, columnIndex) => (
              <Column
                key={column.id}
                column={column}
                columnIndex={columnIndex}
                tasks={filtered.filter((task) => task.column === column.id).sort((a, b) => a.position - b.position)}
                onOpen={openTask}
                skipOpenRef={skipOpen}
                onCreate={(title) => createTask(title, column.id)}
                filtering={filtering}
              />
            ))}
          </div>
          <DragOverlay
            dropAnimation={
              window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? null
                : { duration: 180, easing: MOVE_EASE }
            }
          >
            {(() => {
              const dragging = tasks.find((task) => String(task._id) === dragId);
              if (!dragging) return null;
              return (
                <article className="card card-overlay">
                  <div className="card-open">
                    <CardFace task={dragging} />
                  </div>
                </article>
              );
            })()}
          </DragOverlay>
        </DndContext>
      ) : (
        <div className="list-wrap">
          <AddCard onCreate={createTask} />
          {listed.length === 0 ? (
            <p className="muted">{filtering ? 'No cards match these filters.' : 'Nothing here yet.'}</p>
          ) : (
            <ListView tasks={listed} onOpen={openTask} onPatch={saveTask} />
          )}
        </div>
      )}
      {active && (
        <TaskDialog
          key={active._id}
          task={active}
          members={project.members}
          liveComment={liveComment}
          onClose={closeTask}
          onTasks={replaceTasks}
          onDeleted={(next) => {
            replaceTasks(next);
            closeTask();
            refreshProjects();
          }}
          onComment={noteComment}
        />
      )}
      {editing && (
        <div className={`dialog-back${editEntered ? ' open' : ''}`} onMouseDown={() => setEditing(false)}>
          <div ref={editDialogRef} className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-project-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="dialog-close icon-btn" aria-label="Close" onClick={() => setEditing(false)}>
              <X size={18} />
            </button>
            <header className="dialog-head">
              <h2 id="edit-project-title">Edit project</h2>
              <p>The name and description show on the board and in the project list.</p>
            </header>
            <form className="dialog-form" onSubmit={saveDetails}>
              <label>
                Name
                <input value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} required autoFocus />
              </label>
              <label>
                Description
                <textarea
                  value={draft.description}
                  onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                  placeholder="What this project is for"
                />
              </label>
              {editError && <p className="error" aria-live="polite">{editError}</p>}
              <div className="dialog-actions">
                <button className="btn-small" type="button" onClick={() => setEditing(false)}>
                  Cancel
                </button>
                <button className="btn" type="submit" disabled={editBusy}>
                  {editBusy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
