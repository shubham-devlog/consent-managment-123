import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiUrl } from '../api';
import { useConsentTransaction } from '../hooks/useConsentTransaction';

export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { getTransactionId, markSubmitted } = useConsentTransaction(isLogin ? 'login' : 'register');

  const updateField = (field, value) => setForm({ ...form, [field]: value });

  const handleSubmit = async (event, mode) => {
    event.preventDefault();
    const transactionId = getTransactionId(event.currentTarget);
    setError('');

    if (!form.email || !form.password) {
      setError('Email and password are required');
      return;
    }
    if (mode === 'register' && !form.name) {
      setError('Name is required');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(apiUrl(`/api/auth/${mode}`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, transactionId }),
      });
      const data = await res.json();
      if (res.ok) {
        markSubmitted(transactionId);
        login(data);
        navigate('/');
      } else {
        setError(data.message || 'Something went wrong');
      }
    } catch {
      setError('Network error. Please try again.');
    }
    setLoading(false);
  };

  const switchForm = () => {
    setIsLogin(!isLogin);
    setError('');
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        {isLogin ? (
          <form key="login" onSubmit={event => handleSubmit(event, 'login')}>
            <h1>Welcome back</h1>
            <p>Sign in to your AquaStore account.</p>

            <div className="form-group">
              <label htmlFor="login-email">Email</label>
              <input id="login-email" type="email" value={form.email} onChange={event => updateField('email', event.target.value)} placeholder="you@email.com" />
            </div>
            <div className="form-group">
              <label htmlFor="login-password">Password</label>
              <input id="login-password" type="password" value={form.password} onChange={event => updateField('password', event.target.value)} placeholder="••••••••" />
            </div>
            <div className="form-group">
              <input type="checkbox" da-trigger="we_are_taking_your_email" />
              <label htmlFor="loginConsent">I agree to the collection and processing of my email address to sign in to my account.</label>
            </div>

            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>{loading ? '…' : 'Sign In'}</button>
            <div className="auth-switch">
              Don't have an account? <button type="button" onClick={switchForm}>Register</button>
            </div>
          </form>
        ) : (
          <form key="register" onSubmit={event => handleSubmit(event, 'register')}>
            <h1>Create account</h1>
            <p>Join AquaStore and start shopping.</p>

            <div className="form-group">
              <label htmlFor="signup-name">Full Name</label>
              <input id="signup-name" value={form.name} onChange={event => updateField('name', event.target.value)} placeholder="Your full name" />
            </div>
            <div className="form-group">
              <label htmlFor="signup-email">Email</label>
              <input id="signup-email" type="email" value={form.email} onChange={event => updateField('email', event.target.value)} placeholder="you@email.com" />
            </div>
            <div className="form-group">
              <label htmlFor="signup-password">Password</label>
              <input id="signup-password" type="password" value={form.password} onChange={event => updateField('password', event.target.value)} placeholder="••••••••" />
            </div>
            <div className="form-group">
              <input type="checkbox" da-trigger="we_are_taking_your_email_and_name" />
              <label htmlFor="signupConsent">
                We are taking your email and name to create an account for you. By signing up, you agree to our <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a> and <a href="/terms-of-service" target="_blank" rel="noreferrer">Terms of Service</a>.
              </label>
            </div>

            {error && <div className="error" style={{ marginBottom: 12 }}>{error}</div>}
            <button className="btn btn-primary btn-full" type="submit" disabled={loading}>{loading ? '…' : 'Create Account'}</button>
            <div className="auth-switch">
              Already have an account? <button type="button" onClick={switchForm}>Sign In</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
