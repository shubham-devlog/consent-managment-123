import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiUrl } from '../api';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async () => {
    setError('');
    if (!form.email || !form.password) { setError('Email and password are required'); return; }
    if (!isLogin && !form.name) { setError('Name is required'); return; }
    setLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/auth/${isLogin ? 'login' : 'register'}`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (res.ok) { login(data); navigate('/'); }
      else setError(data.message || 'Something went wrong');
    } catch {
      setError('Network error. Please try again.');
    }
    setLoading(false);
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1>{isLogin ? 'Welcome back' : 'Create account'}</h1>
        <p>{isLogin ? 'Sign in to your AquaStore account.' : 'Join AquaStore and start shopping.'}</p>

        {!isLogin && (
          <div className="form-group">
            <label>Full Name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your full name" />
          </div>
        )}
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@email.com" />
        </div>
        <div className="form-group">
          <label>Password</label>
          <input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••••"
            onKeyDown={e => e.key === 'Enter' && handleSubmit()} />
        </div>
        {/* <button da-trigger="b8a1da40-1a39-41d2-82a3-88d3275b14a1">
          Submit
        </button> */}

        {/* <!-- Works on any tag --> */}
        {/* <a href="/download" da-trigger="b8a1da40-1a39-41d2-82a3-88d3275b14a1">
          Download the whitepaper
        </a> */}

        {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
        {isLogin ? (
          <div className="form-group">
            <input
              type="checkbox"
              id="loginConsent"
              da-trigger="we_are_taking_your_email"
            />
            <label htmlFor="loginConsent">
              I agree to the collection and processing of my email address to sign in to my account.
            </label>
          </div>
        ) : (
          <div className="form-group">
            <input
              type="checkbox"
              id="signupConsent"
              da-trigger="we_are_taking_your_email_and_name"
            />
            <label htmlFor="signupConsent">
              We are taking your email and name to create an account for you. By signing up, you agree to our <a href="/privacy-policy" target="_blank">Privacy Policy</a> and <a href="/terms-of-service" target="_blank">Terms of Service</a>.
            </label>
          </div>
        )}

        <button className="btn btn-primary btn-full" onClick={handleSubmit} disabled={loading}>
          {loading ? '…' : isLogin ? 'Sign In' : 'Create Account'}
        </button>

        <div className="auth-switch">
          {isLogin ? "Don't have an account? " : 'Already have an account? '}
          <button onClick={() => { setIsLogin(!isLogin); setError(''); }}>
            {isLogin ? 'Register' : 'Sign In'}
          </button>
        </div>
      </div>
    </div>
  );
}
