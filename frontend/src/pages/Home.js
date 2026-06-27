import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import Toast from '../components/Toast';
import { apiUrl } from '../api';

export default function Home() {
  const [products, setProducts] = useState([]);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetch(apiUrl('/api/products'))
      .then(r => r.json())
      .then(data => setProducts(Array.isArray(data) ? data.slice(0, 4) : []))
      .catch(() => {});
  }, []);

  return (
    <>
      <div className="hero">
        <h1>Hydration,<br />Elevated.</h1>
        <p>Premium water bottles crafted for every journey — from daily commutes to mountain treks.</p>
        <button className="btn" style={{ background: 'white', color: 'var(--water-dark)' }} onClick={() => navigate('/products')}>
          Shop Now →
        </button>
      </div>

      <div className="page">
        <div className="features">
          {[
            { icon: '🌊', title: 'BPA Free', desc: 'Safe, food-grade materials only' },
            { icon: '🧊', title: 'Stays Cold 24h', desc: 'Double-wall vacuum insulation' },
            { icon: '♻️', title: 'Eco-Friendly', desc: 'Reduce single-use plastic waste' },
            { icon: '🚚', title: 'Free Delivery', desc: 'On orders above ₹499' },
          ].map(f => (
            <div className="feature-card" key={f.title}>
              <div className="feature-icon">{f.icon}</div>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>

        {products.length > 0 && (
          <>
            <h2 className="section-title">Popular Picks</h2>
            <p className="section-sub">Our best-selling bottles, loved by thousands.</p>
            <div className="product-grid">
              {products.map(p => (
                <ProductCard key={p._id} product={p} onAdded={name => setToast(name)} />
              ))}
            </div>
            <div style={{ textAlign: 'center', marginTop: 32 }}>
              <button className="btn btn-outline" onClick={() => navigate('/products')}>View All Products</button>
            </div>
          </>
        )}
      </div>

      {toast && <Toast message={`${toast} added to cart!`} type="success" onClose={() => setToast(null)} />}
    </>
  );
}
