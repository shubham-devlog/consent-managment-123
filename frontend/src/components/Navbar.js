import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { count } = useCart();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/'); };

  return (
    <nav>
      <div className="nav-inner">
        <NavLink to="/" className="nav-logo">Aqua<span>Store</span></NavLink>
        <div className="nav-links">
          <NavLink to="/">Home</NavLink>
          <NavLink to="/products">Products</NavLink>
          <NavLink to="/contact">Contact</NavLink>
          <NavLink to="/privacy-center">Privacy Center</NavLink>
          {user ? (
            <>
              <NavLink to="/profile" className="account-link" aria-label="Open your profile">
                <span className="account-avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
                <span>Hi, {user.name.split(' ')[0]}</span>
              </NavLink>
              <button onClick={handleLogout} className="btn btn-outline btn-sm">Logout</button>
            </>
          ) : (
            <NavLink to="/login">Login</NavLink>
          )}
          <NavLink to="/cart" className="cart-badge">
            🛒 {count > 0 ? count : ''}
          </NavLink>
        </div>
      </div>
    </nav>
  );
}
