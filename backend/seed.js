require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');
const User = require('./models/User');

const products = [
  {
    name: 'Alpine Steel Bottle',
    description: 'Double-wall insulated stainless steel for all-day hydration.',
    price: 599,
    capacity: '1L',
    image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=400&h=400&fit=crop',
  },
  {
    name: 'Glacier Glass Bottle',
    description: 'Borosilicate glass with bamboo lid — pure taste every sip.',
    price: 449,
    capacity: '750ml',
    image: 'https://images.unsplash.com/photo-1560472354-b33ff0c44a43?w=400&h=400&fit=crop',
  },
  {
    name: 'Trek Pro Bottle',
    description: 'Leak-proof flip cap, perfect for outdoor adventures.',
    price: 349,
    capacity: '500ml',
    image: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&h=400&fit=crop',
  },
  {
    name: 'Urban Sipper',
    description: 'Compact and stylish. Fits every bag, suits every outfit.',
    price: 299,
    capacity: '500ml',
    image: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop',
  },
  {
    name: 'Giant Hydrator',
    description: 'For serious hydrators. Carries your daily water goal in one go.',
    price: 799,
    capacity: '2L',
    image: 'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&h=400&fit=crop',
  },
  {
    name: 'Copper Wellness Bottle',
    description: 'Traditional copper bottle for Ayurvedic wellness benefits.',
    price: 699,
    capacity: '1L',
    image: 'https://images.unsplash.com/photo-1612540139150-4b1e0b0e0b0e?w=400&h=400&fit=crop',
  },
];

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/aquastore');
  await Product.deleteMany({});
  await Product.insertMany(products);
  console.log(`✅ Seeded ${products.length} products`);

  // Create admin user
  const existing = await User.findOne({ email: 'admin@aquastore.in' });
  if (!existing) {
    await User.create({ name: 'Admin', email: 'admin@aquastore.in', password: 'admin123', role: 'admin' });
    console.log('✅ Admin created → admin@aquastore.in / admin123');
  }

  mongoose.disconnect();
}

seed().catch(console.error);
