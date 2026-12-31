import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useConsentTransaction } from '../hooks/useConsentTransaction';
import Toast from '../components/Toast';
import { apiUrl } from '../api';

export default function Cart() {
  const { user } = useAuth();
  const { cart, updateQty, removeFromCart, clearCart, total } = useCart();
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', phone: '', address: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [toast, setToast] = useState(null);
  const modalRef = useRef(null);
  const navigate = useNavigate();
  const { getTransactionId, markSubmitted } = useConsentTransaction(showModal ? 'checkout' : 'cart');

  useEffect(() => {
    if (user) {
      setForm(prev => ({
        ...prev,
        name: prev.name || user.name || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) e.email = 'Enter a valid email address';
    if (!/^\d{10}$/.test(form.phone)) e.phone = 'Enter valid 10-digit phone';
    if (!form.address.trim()) e.address = 'Address is required';
    return e;
  };

  const handleOrder = async () => {
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    const transactionId = getTransactionId(modalRef.current || document);
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/orders'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          transactionId,
          items: cart.map(i => ({ product: i._id, name: i.name, price: i.price, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (res.ok) { markSubmitted(transactionId); clearCart(); setShowModal(false); setSuccess(true); }
      else setToast(data.message || 'Order failed');
    } catch {
      setToast('Network error. Please try again.');
    }
    setLoading(false);
  };

  if (success) return (
    <div className="page success-screen">
      <div className="icon">🎉</div>
      <h2>Order Placed!</h2>
      <p style={{ color: 'var(--ink-soft)', marginBottom: 24 }}>Thank you! Your water bottles are on their way.</p>
      <button className="btn btn-primary" onClick={() => navigate('/products')}>Continue Shopping</button>
    </div>
  );

  if (!cart.length) return (
    <div className="page">
      <div className="empty-state">
        <div className="icon">🛒</div>
        <h2>Your cart is empty</h2>
        <p style={{ marginBottom: 20 }}>Add some bottles to get started.</p>
        <button className="btn btn-primary" onClick={() => navigate('/products')}>Browse Products</button>
      </div>
    </div>
  );

  return (
    <div className="page">
      <h1 className="section-title">Your Cart</h1>
      <p className="section-sub">{cart.length} item{cart.length !== 1 ? 's' : ''} in your cart</p>

      <div style={{ background: 'white', borderRadius: 'var(--radius)', border: '1px solid var(--border)', overflow: 'hidden' }}>
        <table className="cart-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Price</th>
              <th>Quantity</th>
              <th>Subtotal</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cart.map(item => (
              <tr key={item._id}>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 48, height: 48, background: 'var(--water-light)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', flexShrink: 0 }}>
                      {item.image ? <img src={item.image} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} /> : '💧'}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600 }}>{item.name}</div>
                      {item.capacity && <div style={{ fontSize: '0.78rem', color: 'var(--water)', fontWeight: 600 }}>{item.capacity}</div>}
                    </div>
                  </div>
                </td>
                <td>₹{item.price}</td>
                <td>
                  <div className="qty-control">
                    <button className="qty-btn" onClick={() => updateQty(item._id, item.quantity - 1)}>−</button>
                    <span className="qty-val">{item.quantity}</span>
                    <button className="qty-btn" onClick={() => updateQty(item._id, item.quantity + 1)}>+</button>
                  </div>
                </td>
                <td style={{ fontWeight: 600 }}>₹{item.price * item.quantity}</td>
                <td>
                  <button className="btn btn-danger btn-sm" onClick={() => removeFromCart(item._id)}>Remove</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="cart-summary">
        <h3>Order Summary</h3>
        <div className="summary-row"><span>Subtotal</span><span>₹{total}</span></div>
        <div className="summary-row"><span>Delivery</span><span>{total >= 499 ? <span style={{ color: 'var(--success)' }}>Free</span> : '₹49'}</span></div>
        <div className="summary-row total">
          <span>Total</span>
          <span>₹{total >= 499 ? total : total + 49}</span>
        </div>
        <button className="btn btn-primary btn-full" style={{ marginTop: 16 }} onClick={() => setShowModal(true)}>
          Proceed to Checkout
        </button>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" ref={modalRef} onClick={e => e.stopPropagation()}>
            <h2>Delivery Details</h2>

            <div className="form-group">
              <label>Full Name</label>
              <input
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Your name"
              />
              {errors.name && <div className="error">{errors.name}</div>}
            </div>

            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="you@email.com"
              />
              {errors.email && <div className="error">{errors.email}</div>}
            </div>

            <div className="form-group">
              <label>Phone Number</label>
              <input
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile number"
                maxLength={10}
              />
              {errors.phone && <div className="error">{errors.phone}</div>}
            </div>

            <div className="form-group">
              <label>Delivery Address</label>
              <textarea
                rows={3}
                value={form.address}
                onChange={e => setForm({ ...form, address: e.target.value })}
                placeholder="House no., street, city, pincode"
              />
              {errors.address && <div className="error">{errors.address}</div>}
            </div>

            <div className="form-group">
              <input
                type="checkbox"
                id="deliveryDetail"
                da-trigger="382ea23d-5b91-4c8f-8431-9990cbd112b0"
              />

              <label htmlFor="deliveryDetail">
                I consent to the collection and processing of my Full Name,
                Phone Number, and Delivery Address for fulfilling and managing
                my delivery request.
              </label>
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button className="btn btn-outline" style={{ flex: 1 }} onClick={() => setShowModal(false)}>Cancel</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={handleOrder} disabled={loading}>
                {loading ? 'Placing…' : 'Place Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
