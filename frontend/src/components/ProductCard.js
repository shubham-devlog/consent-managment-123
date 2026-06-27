import React from 'react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product, onAdded }) {
  const { addToCart } = useCart();

  const handleAdd = () => {
    addToCart(product);
    if (onAdded) onAdded(product.name);
  };

  return (
    <div className="product-card">
      <div className="product-img-wrap">
        {product.image
          ? <img src={product.image} alt={product.name} />
          : <span className="product-img-placeholder">💧</span>
        }
      </div>
      <div className="product-body">
        {product.capacity && <div className="product-capacity">{product.capacity}</div>}
        <div className="product-name">{product.name}</div>
        <div className="product-desc">{product.description || 'Premium quality water bottle'}</div>
        <div className="product-footer">
          <span className="product-price">₹{product.price}</span>
          <button className="btn btn-primary btn-sm" onClick={handleAdd}>Add to Cart</button>
        </div>
      </div>
    </div>
  );
}
