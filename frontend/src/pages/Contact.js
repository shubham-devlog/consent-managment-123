import React, { useState } from 'react';
import Toast from '../components/Toast';
import { apiUrl } from '../api';

export default function Contact() {
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [toast, setToast] = useState(null);

  const handleSubmit = () => {
    if (!form.name || !form.email || !form.message) {
      setToast('Please fill in all fields.');
      return;
    }
    // send to backend
    fetch(apiUrl('/api/contact'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
      .then(res => res.json())
      .then(data => {
        if (data && data.message) setToast(data.message);
        else setToast('Message sent! We\'ll get back to you soon.');
        setForm({ name: '', email: '', message: '' });
      })
      .catch(() => setToast('Network error. Please try again.'));
  };

  return (
    <div className="page">
      <div className="contact-grid">
        <div className="contact-info">
          <h2 className="section-title">Get in Touch</h2>
          <p>Have a question or feedback? We'd love to hear from you. Send us a message and we'll respond within 24 hours.</p>

          {[
            { icon: '📍', label: 'Address', value: '42 Hydration Lane, New Delhi, 110001' },
            { icon: '📞', label: 'Phone', value: '+91 98765 43210' },
            { icon: '✉️', label: 'Email', value: 'support@aquastore.in' },
            { icon: '🕐', label: 'Hours', value: 'Mon–Sat, 9 AM – 6 PM IST' },
          ].map(d => (
            <div className="contact-detail" key={d.label}>
              <span className="icon">{d.icon}</span>
              <div>
                <span>{d.label}</span>
                <p>{d.value}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="contact-form-card">
          <h3 style={{ marginBottom: 20, fontWeight: 600 }}>Send a Message</h3>
          <div className="form-group">
            <label>Name</label>
            <input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your name" />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@email.com" />
          </div>
          <div className="form-group">
            <label>Message</label>
            <textarea rows={4} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="How can we help?" />
          </div>
          <button className="btn btn-primary btn-full" onClick={handleSubmit}>Send Message</button>
        </div>
      </div>

      {toast && <Toast message={toast} type="success" onClose={() => setToast(null)} />}
    </div>
  );
}
