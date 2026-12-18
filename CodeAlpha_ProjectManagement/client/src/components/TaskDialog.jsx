import { useEffect, useRef, useState } from 'react';
import { AlignLeft, Calendar, CheckSquare, Tag, Trash2, User, X } from 'lucide-react';
import { api } from '../api/client';
import { COLUMNS, dateInputValue, PRIORITIES, labelColor, when } from '../utils';
import Avatar from './Avatar';

export default function TaskDialog({ task, members, liveComment, onClose, onTasks, onDeleted, onComment }) {
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [labelDraft, setLabelDraft] = useState('');
  const [checkDraft, setCheckDraft] = useState('');
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedNote, setSavedNote] = useState('');
  const chain = useRef(Promise.resolve());
  const [entered, setEntered] = useState(false);
  const dialogRef = useRef(null);
  const [view, setView] = useState(task);
  const pending = useRef(0);
  const taskRef = useRef(task);
  taskRef.current = task;
  const labels = view.labels || [];
  const checklist = view.checklist || [];
  const checkDone = checklist.filter((item) => item.done).length;
  const checkPct = checklist.length ? Math.round((checkDone / checklist.length) * 100) : 0;
  const columnLabel = COLUMNS.find((column) => column.id === view.column)?.label || view.column;

  useEffect(() => {
    if (pending.current === 0) setView(task);
  }, [task]);

  useEffect(() => {
    api(`/projects/${task.project}/tasks/${task._id}/comments`)
      .then((data) => setComments(data.comments))
      .catch((err) => setError(err.message));
  }, [task._id, task.project]);

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') closeDialog();
      if (event.key !== 'Tab') return;
      const dialog = dialogRef.current;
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
  }, [onClose, title, description, task.title, task.description]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!liveComment || String(liveComment.taskId) !== String(task._id)) return;
    setComments((current) =>
      current.some((item) => item._id === liveComment.comment._id) ? current : [...current, liveComment.comment]
    );
  }, [liveComment, task._id]);

  function patch(partial) {
    pending.current += 1;
    setView((current) => {
      const next = { ...current, ...partial };
      if (partial.assigneeIds) {
        next.assignees = partial.assigneeIds
          .map((id) => members.find((member) => String(member._id) === String(id)))
          .filter(Boolean);
      }
      return next;
    });
    const run = chain.current
      .then(async () => {
        setError('');
        const data = await api(`/projects/${task.project}/tasks/${task._id}`, {
          method: 'PATCH',
          body: JSON.stringify(partial),
        });
        onTasks(data.tasks);
        return true;
      })
      .catch((err) => {
        setView(taskRef.current);
        setError(err.message);
        return false;
      })
      .finally(() => {
        pending.current -= 1;
      });
    chain.current = run.then(
      () => {},
      () => {}
    );
    return run;
  }

  const detailsDirty = title.trim() !== view.title || description !== (view.description || '');

  function closeDialog() {
    if (title.trim() && detailsDirty) patch({ title: title.trim(), description });
    onClose();
  }

  async function saveDetails(event) {
    event?.preventDefault?.();
    if (!title.trim()) {
      setError('Task title is required');
      return;
    }
    if (!detailsDirty) return;
    setBusy(true);
    const saved = await patch({ title: title.trim(), description });
    setBusy(false);
    if (saved) {
      setSavedNote('Saved');
      window.setTimeout(() => setSavedNote(''), 1600);
    }
  }

  function toggleAssignee(id) {
    const key = String(id);
    const current = (view.assignees || []).map((person) => String(person._id));
    const assigneeIds = current.includes(key) ? current.filter((item) => item !== key) : [...current, key];
    patch({ assigneeIds });
  }

  async function addLabel(event) {
    event.preventDefault();
    const next = labelDraft.trim().replace(/\s+/g, ' ');
    if (!next) return;
    if (labels.length >= 4) {
      setError('A card can have up to 4 labels');
      return;
    }
    const saved = await patch({ labels: [...labels, next] });
    if (saved) setLabelDraft('');
  }

  function removeLabel(label) {
    patch({ labels: labels.filter((item) => item !== label) });
  }

  async function addComment(event) {
    event.preventDefault();
    setError('');
    try {
      const data = await api(`/projects/${task.project}/tasks/${task._id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setComments((current) => (current.some((item) => item._id === data.comment._id) ? current : [...current, data.comment]));
      setText('');
      onComment?.({ taskId: task._id, comment: data.comment });
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove() {
    if (!window.confirm('Delete this card?')) return;
    setError('');
    try {
      const data = await api(`/projects/${task.project}/tasks/${task._id}`, { method: 'DELETE' });
      onDeleted(data.tasks);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className={`drawer-back${entered ? ' open' : ''}`} onMouseDown={closeDialog}>
      <div
        ref={dialogRef}
        className={`card-modal${entered ? ' open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-heading"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="card-modal-close icon-btn" aria-label="Close" onClick={closeDialog}>
          <X size={18} />
        </button>

        <div className="card-modal-grid">
          <div className="card-modal-main">
            {labels.length > 0 && (
              <div className="card-modal-labels">
                {labels.map((label) => (
                  <span key={label} className="chip" style={{ background: labelColor(label) }}>
                    {label}
                    <button type="button" aria-label={`Remove ${label}`} onClick={() => removeLabel(label)}>
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <form className="card-title-form" onSubmit={saveDetails}>
              <input
                id="task-heading"
                className="card-title-input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                onBlur={saveDetails}
                required
                aria-label="Card title"
              />
              <p className="card-list-meta">
                <span className={`pill ${view.column}`}>{columnLabel}</span>
              </p>
              <label className="card-section">
                <span className="card-section-title">
                  <AlignLeft size={16} aria-hidden="true" />
                  Description
                </span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  onBlur={saveDetails}
                  placeholder="Add a more detailed description…"
                  rows={4}
                />
              </label>
              <div className="card-save-row">
                <button className="btn btn-small" type="submit" disabled={busy || !detailsDirty}>
                  {busy ? 'Saving…' : 'Save'}
                </button>
                {savedNote && <span className="saved-note" role="status">{savedNote}</span>}
              </div>
            </form>

            <div className="card-section">
              <span className="card-section-title">
                <CheckSquare size={16} aria-hidden="true" />
                Checklist
                {checklist.length > 0 && (
                  <em className="check-progress-label">
                    {checkDone}/{checklist.length}
                  </em>
                )}
              </span>
              {checklist.length > 0 && (
                <div className="check-bar" aria-hidden="true">
                  <i style={{ width: `${checkPct}%` }} />
                </div>
              )}
              <ul className="check-list">
                {checklist.map((item, index) => (
                  <li key={`${item.text}-${index}`} className="check-item">
                    <label className={item.done ? 'check done' : 'check'}>
                      <input
                        type="checkbox"
                        checked={Boolean(item.done)}
                        onChange={() =>
                          patch({
                            checklist: checklist.map((entry, entryIndex) =>
                              entryIndex === index ? { ...entry, done: !entry.done } : entry
                            ),
                          })
                        }
                      />
                      <span>{item.text}</span>
                    </label>
                    <button
                      type="button"
                      className="icon-btn check-remove"
                      aria-label={`Remove ${item.text}`}
                      onClick={() => patch({ checklist: checklist.filter((_, entryIndex) => entryIndex !== index) })}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
              <form
                className="comment-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  const next = checkDraft.trim();
                  if (!next) return;
                  patch({ checklist: [...checklist, { text: next, done: false }] }).then((saved) => {
                    if (saved) setCheckDraft('');
                  });
                }}
              >
                <input value={checkDraft} onChange={(event) => setCheckDraft(event.target.value)} placeholder="Add an item" aria-label="Checklist item" maxLength={120} />
                <button className="btn btn-small" type="submit" disabled={!checkDraft.trim()}>
                  Add
                </button>
              </form>
            </div>

            <div className="comments card-section">
              <h3 className="card-section-title">Comments</h3>
              {comments.length === 0 && <p className="muted empty-note">No comments yet.</p>}
              {comments.map((comment) => (
                <article key={comment._id} className="comment">
                  <Avatar name={comment.author?.name} size="sm" />
                  <div>
                    <strong>{comment.author?.name || 'Member'}</strong>
                    <time dateTime={comment.createdAt}>{when(comment.createdAt)}</time>
                    <p>{comment.text}</p>
                  </div>
                </article>
              ))}
              <form className="comment-row" onSubmit={addComment}>
                <input
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  placeholder="Write a comment…"
                  aria-label="Write a comment"
                  maxLength={500}
                />
                <button className="btn btn-small" type="submit" disabled={!text.trim()}>
                  Send
                </button>
              </form>
            </div>
          </div>

          <aside className="card-modal-side">
            <section className="side-block">
              <h3>
                <User size={15} aria-hidden="true" /> People
              </h3>
              <div className="member-picks">
                {members.map((member) => (
                  <label key={member._id} className="member-pick">
                    <input
                      type="checkbox"
                      checked={(view.assignees || []).some((person) => String(person._id) === String(member._id))}
                      onChange={() => toggleAssignee(member._id)}
                    />
                    <Avatar name={member.name} size="sm" />
                    <span>{member.name}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className="side-block">
              <h3>
                <Tag size={15} aria-hidden="true" /> Labels
              </h3>
              <form className="comment-row" onSubmit={addLabel}>
                <input
                  value={labelDraft}
                  onChange={(event) => setLabelDraft(event.target.value)}
                  placeholder="New label"
                  aria-label="New label"
                  maxLength={24}
                />
                <button className="btn btn-small" type="submit" disabled={!labelDraft.trim() || labels.length >= 4}>
                  Add
                </button>
              </form>
              {labels.length >= 4 && <p className="muted empty-note">Four labels is the limit.</p>}
            </section>

            <label className="side-field">
              <span>
                <Calendar size={15} aria-hidden="true" /> Due date
              </span>
              <input
                type="date"
                value={dateInputValue(view.dueDate)}
                onChange={(event) => patch({ dueDate: event.target.value || null })}
              />
            </label>

            <label className="side-field">
              <span>Priority</span>
              <select aria-label="Priority" value={view.priority || 'none'} onChange={(event) => patch({ priority: event.target.value })}>
                {PRIORITIES.map((priority) => (
                  <option key={priority.id} value={priority.id}>
                    {priority.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="side-field">
              <span>Move to</span>
              <select aria-label="Move to" value={view.column} onChange={(event) => patch({ column: event.target.value })}>
                {COLUMNS.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.label}
                  </option>
                ))}
              </select>
            </label>

            <button className="side-danger" type="button" onClick={remove}>
              <Trash2 size={15} aria-hidden="true" />
              Delete card
            </button>
          </aside>
        </div>
        {error && <p className="error card-modal-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}
