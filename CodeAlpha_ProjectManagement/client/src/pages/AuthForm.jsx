import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useAuth } from '../context/AuthContext';

const loginSchema = z.object({
  email: z.string().email('A valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = loginSchema.extend({
  name: z.string().trim().min(1, 'Name is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const COLUMNS = [
  {
    name: 'To do',
    tone: 'todo',
    cards: ['Write the homepage', 'Collect two testimonials'],
  },
  {
    name: 'In progress',
    tone: 'progress',
    cards: ['Design the board layout'],
  },
  {
    name: 'Done',
    tone: 'done',
    cards: ['Publish the launch note'],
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
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } });

  if (user) return <Navigate to="/" replace />;

  async function onSubmit(values) {
    try {
      if (isLogin) await login(values.email, values.password);
      else await register(values.name, values.email, values.password);
      navigate('/');
    } catch (err) {
      setError('root', { message: err.message || 'Something went wrong. Try again.' });
    }
  }

  return (
    <section className="gate">
      <div className="gate-board" aria-hidden="true">
        <p className="gate-project">Website launch</p>
        <div className="gate-columns">
          {COLUMNS.map((column) => (
            <div className="gate-col" key={column.name}>
              <p className="gate-col-name">
                <span className={`gate-dot gate-dot-${column.tone}`} />
                {column.name}
              </p>
              {column.cards.map((title) => (
                <p className="gate-card" key={title}>{title}</p>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="gate-pane">
        <form className="gate-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <p className="gate-mark">Keel</p>
          <h1>{isLogin ? 'Open your boards.' : 'Start a shared board.'}</h1>
          <p className="gate-lede">Projects, assigned cards, comments, and live updates.</p>
          {!isLogin && (
            <label>
              Name
              <input {...field('name')} autoComplete="name" required aria-invalid={errors.name ? 'true' : undefined} />
              {errors.name && <span className="error">{errors.name.message}</span>}
            </label>
          )}
          <label>
            Email
            <input
              type="email"
              autoComplete="email"
              required
              aria-invalid={errors.email ? 'true' : undefined}
              {...field('email')}
            />
            {errors.email && <span className="error">{errors.email.message}</span>}
          </label>
          <label>
            Password
            <input
              type="password"
              minLength={6}
              autoComplete={isLogin ? 'current-password' : 'new-password'}
              required
              aria-invalid={errors.password ? 'true' : undefined}
              {...field('password')}
            />
            {errors.password && <span className="error">{errors.password.message}</span>}
          </label>
          {isLogin && (
            <p className="gate-demo">
              <span>demo@codealpha.dev</span> or <span>avery@codealpha.dev</span>
              <br />
              password123
            </p>
          )}
          {errors.root && <p className="error" aria-live="polite">{errors.root.message}</p>}
          <button className="btn" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
          </button>
          <p className="gate-switch">
            {isLogin ? (
              <>
                New here? <Link to="/register">Create an account</Link>
              </>
            ) : (
              <>
                Already have a board? <Link to="/login">Log in</Link>
              </>
            )}
          </p>
        </form>
      </div>
    </section>
  );
}
