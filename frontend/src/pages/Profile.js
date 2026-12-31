import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PrivacyCenterWidget from '../components/PrivacyCenterWidget';

const menuItems = [
  { id: 'profile', icon: '👤', label: 'Profile Details' },
  { id: 'orders', icon: '🛍️', label: 'My Orders' },
  { id: 'consent', icon: '📋', label: 'Consent Preferences' },
  { id: 'address', icon: '📍', label: 'Addresses' },
];

export default function Profile() {
  const { user } = useAuth();
  const [activeItem, setActiveItem] = useState('profile');

  if (!user) return <Navigate to="/login" replace />;

  const initial = user.name?.charAt(0)?.toUpperCase() || 'U';

  return (
    <main className="page profile-page">
      <aside className="profile-sidebar">
        <div className="profile-user-summary">
          <div className="profile-avatar">{initial}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
        </div>

        <nav className="profile-menu" aria-label="Account navigation">
          <p>My Account</p>
          {menuItems.map(item => (
            <button
              key={item.id}
              className={activeItem === item.id ? 'active' : ''}
              onClick={() => setActiveItem(item.id)}
            >
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </button>
          ))}
        </nav>
      </aside>

      <section className="profile-content">
        {activeItem === 'profile' && <>
          <div className="profile-heading">
            <div>
              <p className="eyebrow">MY ACCOUNT</p>
              <h1>Profile Details</h1>
              <p>Manage the details associated with your AquaStore account.</p>
            </div>
            <button className="btn btn-outline btn-sm">Edit Details</button>
          </div>
          <div className="profile-card">
            <div className="profile-card-avatar">{initial}</div>
            <dl className="profile-details">
              <div><dt>Name</dt><dd>{user.name}</dd></div>
              <div><dt>Email</dt><dd>{user.email}</dd></div>
              <div><dt>Account type</dt><dd>{user.role === 'admin' ? 'Administrator' : 'Customer'}</dd></div>
            </dl>
          </div>
        </>}

        {activeItem === 'orders' && <AccountPlaceholder title="My Orders" text="Your completed and active orders will appear here." />}
        {activeItem === 'consent' && (
          <div>
            <div className="profile-heading">
              <div>
                <p className="eyebrow">DPDP PRIVACY CENTER</p>
                <h1>Consent Preferences</h1>
                <p>Review your granted consents, audit history, and privacy rights for {user.email}.</p>
              </div>
            </div>
            <PrivacyCenterWidget key={user.email} referenceId={user.email} />
          </div>
        )}
        {activeItem === 'address' && <AccountPlaceholder title="Addresses" text="Saved delivery addresses will appear here." />}
      </section>
    </main>
  );
}

function AccountPlaceholder({ title, text }) {
  return <div className="profile-empty"><h1>{title}</h1><p>{text}</p></div>;
}
