import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { user, changePassword, logout } = useAuth();
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  return (
    <section className="page forge-page">
      <div className="view-toolbar">
        <div>
          <h2>Settings</h2>
          <p>Signed in as {user?.email}</p>
        </div>
      </div>
      <form
        className="settings-card"
        onSubmit={async (event) => {
          event.preventDefault();
          setNote('');
          setError('');
          try {
            await changePassword(password.currentPassword, password.newPassword);
            setPassword({ currentPassword: '', newPassword: '' });
            setNote('Password updated.');
          } catch (err) {
            setError(err.message);
          }
        }}
      >
        <h2>Password</h2>
        <label>
          Current password
          <input
            type="password"
            autoComplete="current-password"
            value={password.currentPassword}
            onChange={(event) => setPassword((current) => ({ ...current, currentPassword: event.target.value }))}
            required
          />
        </label>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            minLength={6}
            value={password.newPassword}
            onChange={(event) => setPassword((current) => ({ ...current, newPassword: event.target.value }))}
            required
          />
        </label>
        {note && <p className="muted">{note}</p>}
        {error && <p className="error">{error}</p>}
        <div className="row">
          <button className="btn" type="submit">Update password</button>
          <button className="text-btn" type="button" onClick={logout}>Log out</button>
        </div>
      </form>
    </section>
  );
}
