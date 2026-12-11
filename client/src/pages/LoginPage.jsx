import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' }); const [error, setError] = useState(''); const [busy, setBusy] = useState(false); const { login } = useAuth(); const navigate = useNavigate(); const location = useLocation();
  async function submit(e) { e.preventDefault(); setError(''); setBusy(true); try { const result = await api('/auth/login', { method: 'POST', body: JSON.stringify(form) }); login(result); navigate(location.state?.from?.pathname || '/', { replace: true }); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <main className="auth-page"><form className="auth-card" onSubmit={submit}><span className="eyebrow">Welcome back</span><h1>Sign in to your shelf.</h1><p className="muted">Pick up where your next great read begins.</p>{error && <div className="form-error">{error}</div>}<label>Email address<input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}/></label><label>Password<input type="password" required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}/></label><button className="button button-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button><p className="auth-switch">New to EthNas? <Link to="/register">Create an account</Link></p></form></main>;
}
