import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../context/AuthContext';

const loginSchema = z.object({
  email: z.string().email('A valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,20}$/, 'Username must be 3-20 letters, numbers, or underscores'),
  email: z.string().email('A valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const NOTES = [
  {
    name: 'Avery Cole',
    handle: '@avery',
    text: 'Testing a quieter feed. Drop a comment if the layout holds up on a small screen.',
  },
  {
    name: 'Demo Reader',
    handle: '@demo',
    text: 'First note from the demo account. Looking for people worth following.',
  },
  {
    name: 'Mina Park',
    handle: '@mina',
    text: 'Posted a week of desk sketches. Say hello if you want them in your feed.',
  },
];

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const schema = isLogin ? loginSchema : registerSchema;
  const {
    register: field,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', username: '', email: '', password: '' } });

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(values) {
    if (isLogin) await login(values.email, values.password);
    else await register(values.name, values.username, values.email, values.password);
    navigate('/');
  }

  return (
    <section className="gate">
      <div className="gate-stage">
        <div>
          <p className="gate-mark">Lumen</p>
          <h1>{isLogin ? 'Come back to the feed.' : 'Claim a username.'}</h1>
          <p className="gate-lede">Posts, comments, likes, and follows stay with your account.</p>
        </div>
        <ol className="gate-notes">
          {NOTES.map((note) => (
            <li key={note.handle}>
              <p className="gate-who">
                <strong>{note.name}</strong>
                <span>{note.handle}</span>
              </p>
              <p>{note.text}</p>
            </li>
          ))}
        </ol>
      </div>
      <form className="gate-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {!isLogin && (
          <>
            <label>
              Name
              <input {...field('name')} autoComplete="name" aria-invalid={errors.name ? 'true' : undefined} />
              {errors.name && <span className="error">{errors.name.message}</span>}
            </label>
            <label>
              Username
              <input {...field('username')} autoComplete="username" aria-invalid={errors.username ? 'true' : undefined} />
              {errors.username && <span className="error">{errors.username.message}</span>}
            </label>
          </>
        )}
        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            aria-invalid={errors.email ? 'true' : undefined}
            {...field('email')}
          />
          {errors.email && <span className="error">{errors.email.message}</span>}
        </label>
        <label>
          Password
          <input
            type="password"
            autoComplete={isLogin ? 'current-password' : 'new-password'}
            aria-invalid={errors.password ? 'true' : undefined}
            {...field('password')}
          />
          {errors.password && <span className="error">{errors.password.message}</span>}
        </label>
        {isLogin && (
          <p className="gate-demo">
            Demo <span>demo@codealpha.dev</span> · password123
          </p>
        )}
        {errors.root && <p className="error" aria-live="polite">{errors.root.message}</p>}
        <button className="btn" type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
        </button>
        <p className="gate-switch">
          {isLogin ? (
            <>
              New here? <Link to="/register">Join Lumen</Link>
            </>
          ) : (
            <>
              Already joined? <Link to="/login">Log in</Link>
            </>
          )}
        </p>
      </form>
    </section>
  );
}
