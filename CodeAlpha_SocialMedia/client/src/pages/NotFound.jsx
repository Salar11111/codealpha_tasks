import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <section className="empty">
      <h1>This page is not here</h1>
      <p className="muted">The link may be old, or the post may have been removed.</p>
      <Link to="/" className="btn">
        Back to Lumen
      </Link>
    </section>
  );
}
