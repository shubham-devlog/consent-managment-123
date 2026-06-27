import React, { useEffect, useState } from 'react';
import ProductCard from '../components/ProductCard';
import Toast from '../components/Toast';
import { apiUrl } from '../api';

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetch(apiUrl('/api/products'))
      .then(r => r.json())
      .then(data => { setProducts(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="page">
      <h1 className="section-title">All Products</h1>
      <p className="section-sub">Find the perfect bottle for your lifestyle.</p>

      {loading && <p style={{ color: 'var(--ink-soft)' }}>Loading products…</p>}

      {!loading && products.length === 0 && (
        <div className="empty-state">
          <div className="icon">💧</div>
          <h2>No products yet</h2>
          <p>Products will appear here once added via the admin API.</p>
        </div>
      )}

      <div className="product-grid">
        {products.map(p => (
          <ProductCard key={p._id} product={p} onAdded={name => setToast(name)} />
        ))}
      </div>

      {toast && <Toast message={`${toast} added to cart!`} type="success" onClose={() => setToast(null)} />}
    </div>
  );
}
