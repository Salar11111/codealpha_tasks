import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="page">
      <div className="empty">
        <h1>This board is not here</h1>
        <p className="muted">The project may have been archived, or the link is wrong.</p>
        <Link to="/projects" className="btn">
          All projects
        </Link>
      </div>
    </section>
  );
}
