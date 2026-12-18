import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  FolderKanban,
  Kanban,
  LayoutDashboard,
  Menu,
  Milestone,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Users,
} from 'lucide-react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { when } from '../utils';
import Avatar from './Avatar';

const WorkspaceContext = createContext(null);

export function useWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('Workspace is unavailable');
  return value;
}

const PAGES = [
  { id: 'dashboard', name: 'Dashboard', title: 'Dashboard', subtitle: 'Today’s work', icon: LayoutDashboard, to: '/' },
  { id: 'projects', name: 'Projects', title: 'Projects', subtitle: 'Manage and organize your projects', icon: FolderKanban, to: '/projects' },
  { id: 'board', name: 'Board', title: 'Board', subtitle: 'Drag tasks between columns to update status', icon: Kanban },
  { id: 'team', name: 'Team', title: 'Team', subtitle: 'Team members and workload', icon: Users, to: '/team' },
  { id: 'roadmap', name: 'Roadmap', title: 'Roadmap', subtitle: 'Due dates and delivery windows', icon: Milestone, to: '/roadmap' },
];

function pageFor(pathname) {
  if (pathname.startsWith('/projects/')) return PAGES[2];
  if (pathname.startsWith('/projects')) return PAGES[1];
  if (pathname.startsWith('/team')) return PAGES[3];
  if (pathname.startsWith('/roadmap')) return PAGES[4];
  if (pathname.startsWith('/settings')) return { title: 'Settings', subtitle: 'Account and password' };
  return PAGES[0];
}

export default function Layout({ children }) {
  const { user, loading, logout } = useAuth();
  const socket = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const bellRef = useRef(null);
  const menuRef = useRef(null);
  const [notes, setNotes] = useState([]);
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [projects, setProjects] = useState([]);
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('keith-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const refreshProjects = useCallback(async () => {
    try {
      const data = await api('/projects');
      setProjects(data.projects);
    } catch {
      setProjects([]);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('keith-theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  useEffect(() => {
    if (!user) {
      setProjects([]);
      return;
    }
    refreshProjects();
  }, [user, location.pathname, refreshProjects]);

  useEffect(() => {
    setNavOpen(false);
    setMenuOpen(false);
    if (!location.pathname.startsWith('/projects/')) setSearch('');
  }, [location.pathname]);

  useEffect(() => {
    if (!user) return undefined;
    api('/notifications')
      .then((data) => setNotes(data.notifications))
      .catch(() => setNotes([]));
  }, [user]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNote = (note) => setNotes((current) => [note, ...current.filter((item) => item._id !== note._id)]);
    socket.on('notification:new', onNote);
    return () => socket.off('notification:new', onNote);
  }, [socket]);

  useEffect(() => {
    if (!open && !menuOpen) return undefined;
    function onDoc(event) {
      if (open && !bellRef.current?.contains(event.target)) setOpen(false);
      if (menuOpen && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open, menuOpen]);

  const boardId = location.pathname.match(/^\/projects\/([^/]+)/)?.[1] || projects[0]?._id;
  const page = pageFor(location.pathname);
  const unread = notes.filter((note) => !note.read).length;

  const workspace = useMemo(
    () => ({
      projects,
      refreshProjects,
      search,
      setTitle: () => {},
    }),
    [projects, refreshProjects, search]
  );

  async function openNote(note) {
    if (!note.read) {
      const data = await api(`/notifications/${note._id}/read`, { method: 'PATCH' });
      setNotes((current) => current.map((item) => (item._id === note._id ? data.notification : item)));
    }
    setOpen(false);
    const projectId = note.project?._id || note.project;
    const taskId = note.task?._id || note.task;
    navigate(taskId ? `/projects/${projectId}?task=${taskId}` : `/projects/${projectId}`);
  }

  async function readAll() {
    await api('/notifications/read-all', { method: 'POST' });
    setNotes((current) => current.map((note) => ({ ...note, read: true })));
  }

  function applySearch(value) {
    setSearch(value);
    if (location.pathname.startsWith('/projects/')) {
      const next = new URLSearchParams(location.search);
      if (value) next.set('q', value);
      else next.delete('q');
      navigate({ pathname: location.pathname, search: next.toString() }, { replace: true });
    }
  }

  if (loading) return <p className="muted page-pad">Loading your workspace…</p>;

  if (!user) {
    return (
      <div className="shell auth-shell">
        <a className="skip-link" href="#main-content">Skip to content</a>
        <main id="main-content">{children}</main>
      </div>
    );
  }

  return (
    <WorkspaceContext.Provider value={workspace}>
      <div className="shell">
        {navOpen && <button type="button" className="scrim" aria-label="Close menu" onClick={() => setNavOpen(false)} />}
        <aside className={navOpen ? 'sidebar open' : 'sidebar'}>
          <Link to="/" className="brand-lockup">
            <span>K</span>
            Keith
          </Link>
          <nav className="side-nav" aria-label="Main">
            {PAGES.map((item) => {
              const to = item.id === 'board' ? (boardId ? `/projects/${boardId}` : '/projects') : item.to;
              const active = item.id === 'board'
                ? location.pathname.startsWith('/projects/')
                : item.id === 'projects'
                  ? location.pathname === '/projects'
                  : location.pathname === item.to;
              return (
                <NavLink key={item.id} to={to} className={active ? 'side-link active' : 'side-link'} aria-current={active ? 'page' : undefined}>
                  <item.icon size={18} aria-hidden="true" />
                  {item.name}
                </NavLink>
              );
            })}
          </nav>
        </aside>
        <div className={location.pathname === '/' ? 'workspace home' : 'workspace'}>
          <header className="topbar">
            <button type="button" className="icon-btn menu-btn" aria-label="Open menu" onClick={() => setNavOpen(true)}>
              <Menu size={18} />
            </button>
            <div className="top-title">
              <h1>{page.title}</h1>
              <p>{page.subtitle}</p>
            </div>
            <label className="top-search">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                value={search}
                placeholder="Search tasks, projects..."
                aria-label="Search"
                onChange={(event) => applySearch(event.target.value)}
              />
            </label>
            <div className="top-actions">
              <div className="menu-wrap" ref={menuRef}>
                <button type="button" className="btn btn-small" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
                  <Plus size={16} aria-hidden="true" /> New <ChevronDown size={14} aria-hidden="true" />
                </button>
                {menuOpen && (
                  <div className="menu-panel">
                    <button type="button" onClick={() => navigate('/projects?new=1')}>New project</button>
                    <button type="button" onClick={() => navigate(boardId ? `/projects/${boardId}` : '/projects')}>New task</button>
                    <button type="button" onClick={() => navigate('/team')}>New member</button>
                  </div>
                )}
              </div>
              <div className="bell-wrap" ref={bellRef}>
                <button type="button" className="icon-btn" aria-label="Notifications" onClick={() => setOpen((value) => !value)}>
                  <Bell size={18} />
                  {unread > 0 && <em className="badge">{unread}</em>}
                </button>
                {open && (
                  <div className="bell-panel">
                    <header>
                      <strong>Notifications</strong>
                      {unread > 0 && <button type="button" className="text-btn" onClick={readAll}>Mark all read</button>}
                    </header>
                    {notes.length === 0 && <p className="muted">Nothing new.</p>}
                    {notes.map((note) => (
                      <button type="button" key={note._id} className={note.read ? 'note' : 'note unread'} onClick={() => openNote(note)}>
                        <span>{note.message}</span>
                        <small className="muted">{when(note.createdAt)}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <NavLink to="/settings" className={({ isActive }) => (isActive ? 'icon-btn active' : 'icon-btn')} aria-label="Settings">
                <Settings size={18} aria-hidden="true" />
              </NavLink>
              <button type="button" className="icon-btn" aria-label="Toggle theme" onClick={() => setTheme((value) => (value === 'dark' ? 'light' : 'dark'))}>
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
              <button type="button" className="avatar-btn" aria-label="Log out" onClick={logout}>
                <Avatar name={user.name} size="sm" />
              </button>
            </div>
          </header>
          <a className="skip-link" href="#main-content">Skip to content</a>
          <main id="main-content">{children}</main>
          <footer className="app-footer">
            <span>Keith</span>
            <span>Boards, team, and deadlines in one workspace</span>
          </footer>
        </div>
      </div>
    </WorkspaceContext.Provider>
  );
}
