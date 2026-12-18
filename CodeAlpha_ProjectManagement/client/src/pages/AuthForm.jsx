import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMOS = [
  { name: 'Demo Lead', email: 'demo@codealpha.dev', initials: 'DL' },
  { name: 'Avery Cole', email: 'avery@codealpha.dev', initials: 'AC' },
  { name: 'Mina Shah', email: 'mina@codealpha.dev', initials: 'MS' },
];

const loginSchema = z.object({
  email: z.string().email('A valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = loginSchema.extend({
  name: z.string().trim().min(1, 'Name is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const COLUMNS = [
  { name: 'To do', tone: 'todo', cards: ['Write the homepage', 'Collect two testimonials'] },
  { name: 'In progress', tone: 'progress', cards: ['Design the board layout'] },
  { name: 'Done', tone: 'done', cards: ['Publish the launch note'] },
];

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const schema = isLogin ? loginSchema : registerSchema;
  const [showPassword, setShowPassword] = useState(false);
  const {
    register: field,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '' } });

  function fillDemo(email) {
    setValue('email', email, { shouldValidate: true });
    setValue('password', 'password123', { shouldValidate: true });
  }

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
      <div className="gate-hero">
        <p className="brand-lockup"><span>K</span> Keith</p>
        <h1>Plan the work. <em>Ship the thing.</em></h1>
        <p>Projects, boards, and the people on them, in one calm workspace. Move a card and the rest of the team sees it.</p>
        <ul>
          <li>Live kanban board</li>
          <li>Team workload</li>
          <li>Delivery roadmap</li>
        </ul>
        <div className="gate-board" aria-hidden="true">
          <p className="gate-project">Website launch</p>
          <div className="gate-columns">
            {COLUMNS.map((column) => (
              <div className="gate-col" key={column.name}>
                <p className="gate-col-name"><span className={`gate-dot gate-dot-${column.tone}`} />{column.name}</p>
                {column.cards.map((title) => (
                  <p className="gate-card" key={title}>{title}</p>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="gate-pane">
        <form className="gate-form" onSubmit={handleSubmit(onSubmit)} noValidate>
          <header className="gate-form-head">
            <h2>{isLogin ? 'Sign in to Keith' : 'Start with Keith'}</h2>
            <p>{isLogin ? 'Pick up where the team left off.' : 'A board is ready as soon as you are.'}</p>
          </header>
          {!isLogin && (
            <label>
              Name
              <input {...field('name')} autoComplete="name" required aria-invalid={errors.name ? 'true' : undefined} />
              {errors.name && <span className="error">{errors.name.message}</span>}
            </label>
          )}
          <label>
            Email
            <input type="email" autoComplete="email" placeholder="you@company.com" required aria-invalid={errors.email ? 'true' : undefined} {...field('email')} />
            {errors.email && <span className="error">{errors.email.message}</span>}
          </label>
          <label>
            Password
            <span className="gate-password">
              <input type={showPassword ? 'text' : 'password'} minLength={6} autoComplete={isLogin ? 'current-password' : 'new-password'} required aria-invalid={errors.password ? 'true' : undefined} {...field('password')} />
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
            {errors.password ? <span className="error">{errors.password.message}</span> : !isLogin && <span className="hint">At least 6 characters.</span>}
          </label>
          {errors.root && <p className="error" aria-live="polite">{errors.root.message}</p>}
          <button className="btn btn-wide" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
          </button>
          {isLogin && (
            <div className="gate-demo">
              <p>Or open a demo board. The password is <strong>password123</strong>.</p>
              {DEMOS.map((person) => (
                <button type="button" key={person.email} onClick={() => fillDemo(person.email)}>
                  <b><i>{person.initials}</i>{person.name}</b>
                  <span>{person.email}</span>
                </button>
              ))}
            </div>
          )}
          <p className="gate-switch">
            {isLogin ? <>New here? <Link to="/register">Create an account</Link></> : <>Already have a board? <Link to="/login">Log in</Link></>}
          </p>
        </form>
      </div>
    </section>
  );
}
