require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('./models/Product');

const MONGO = process.env.MONGO_URI || process.env.DATABASE_URL || 'mongodb://localhost:27017/aquastore';

async function main() {
  await mongoose.connect(MONGO, { useNewUrlParser: true, useUnifiedTopology: true });
  console.log('Connected to Mongo for seeding');

  // Clear existing products
  await Product.deleteMany({});

  const products = [];
  const capacities = ['250ml','330ml','500ml','750ml','1L'];
  for (let i = 1; i <= 60; i++) {
    products.push({
      name: `Water Bottle ${i}`,
      description: `High quality insulated water bottle — model ${i}.`,
      price: Math.round((199 + Math.random() * 1800) * 100) / 100,
      capacity: capacities[Math.floor(Math.random() * capacities.length)],
      image: `https://picsum.photos/seed/wb${i}/400/300`,
      stock: Math.floor(Math.random() * 200) + 1,
    });
  }

  const res = await Product.insertMany(products);
  console.log(`Inserted ${res.length} products`);

  // Seed contacts collection directly
  const ContactSchema = new mongoose.Schema({ name: String, email: String, message: String, createdAt: { type: Date, default: Date.now } });
  const Contact = mongoose.model('Contact', ContactSchema);

  await Contact.deleteMany({});
  const contacts = [
    { name: 'Alice Kumar', email: 'alice@example.com', message: 'I have a question about bulk orders.' },
    { name: 'Rahul Sharma', email: 'rahul@example.com', message: 'Do you ship internationally?' },
    { name: 'Priya Singh', email: 'priya@example.com', message: 'I found a defect in my bottle.' }
  ];
  const cres = await Contact.insertMany(contacts);
  console.log(`Inserted ${cres.length} contacts`);

  await mongoose.disconnect();
  console.log('Seeding complete.');
}

main().catch(err => {
  console.error('Seeding error:', err);
  process.exit(1);
});
