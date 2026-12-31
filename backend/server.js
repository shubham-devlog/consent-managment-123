require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

// Routes
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/consent', require('./routes/consent'));
app.use('/api/contact', require('./routes/contact'));
app.use('/api/privacy-center', require('./routes/privacyCenter'));
// Register this public HTTPS URL with DA: /api/webhooks/digital-anumati
app.use('/api/webhooks/digital-anumati', require('./routes/daWebhooks'));

// Health check
app.get('/', (req, res) => res.json({ status: 'AquaStore API running' }));

require('./da-consent').logConfig();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/aquastore';

async function seedIfEmpty() {
  const Product = require('./models/Product');
  const User = require('./models/User');
  if ((await Product.countDocuments()) === 0) {
    await Product.insertMany([
      { name: 'Alpine Steel Bottle', description: 'Double-wall insulated stainless steel for all-day hydration.', price: 599, capacity: '1L', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop' },
      { name: 'Glacier Glass Bottle', description: 'Borosilicate glass with bamboo lid — pure taste every sip.', price: 449, capacity: '750ml', image: 'https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=400&fit=crop' },
      { name: 'Trek Pro Bottle', description: 'Leak-proof flip cap, perfect for outdoor adventures.', price: 349, capacity: '500ml', image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=400&fit=crop' },
      { name: 'Urban Sipper', description: 'Compact and stylish. Fits every bag, suits every outfit.', price: 299, capacity: '500ml', image: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop' },
      { name: 'Giant Hydrator', description: 'For serious hydrators. Carries your daily water goal in one go.', price: 799, capacity: '2L', image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop' },
      { name: 'Copper Wellness Bottle', description: 'Traditional copper bottle for Ayurvedic wellness benefits.', price: 699, capacity: '1L', image: 'https://images.unsplash.com/photo-1612540139150-4b1e0b0e0b0e?w=400&h=400&fit=crop' },
    ]);
    console.log('Seeded 6 sample products');
  }
  if (!(await User.findOne({ email: 'admin@aquastore.in' }))) {
    await User.create({ name: 'Admin', email: 'admin@aquastore.in', password: 'admin123', role: 'admin' });
    console.log('Seeded default admin: admin@aquastore.in / admin123');
  }
}

async function start() {
  let uri = MONGO_URI;
  if (process.env.USE_IN_MEMORY_MONGO === 'true') {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
    uri = mongod.getUri();
    console.log('Started local in-memory MongoDB');
  }
  await mongoose.connect(uri);
  console.log('MongoDB connected');
  if (process.env.USE_IN_MEMORY_MONGO === 'true') {
    await seedIfEmpty();
  }
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

start().catch(err => console.error('MongoDB connection error:', err));
