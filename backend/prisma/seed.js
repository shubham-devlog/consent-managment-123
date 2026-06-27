require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  // Create 60 dummy products
  const products = [];
  for (let i = 1; i <= 60; i++) {
    products.push({
      name: `Water Bottle ${i}`,
      description: `High quality insulated water bottle — model ${i}.`,
      price: Math.round((200 + Math.random() * 1800) * 100) / 100,
      capacity: `${[250,330,500,750,1000][Math.floor(Math.random() * 5)]}ml`,
      image: `https://picsum.photos/seed/wb${i}/400/300`
    });
  }

  // Upsert products (avoid duplicates on repeated seeds)
  for (const p of products) {
    await prisma.product.create({ data: p });
  }

  // Create some contact messages
  const contacts = [
    { name: 'Alice Kumar', email: 'alice@example.com', message: 'I have a question about bulk orders.' },
    { name: 'Rahul Sharma', email: 'rahul@example.com', message: 'Do you ship internationally?' },
    { name: 'Priya Singh', email: 'priya@example.com', message: 'I found a defect in my bottle.' }
  ];

  for (const c of contacts) {
    await prisma.contact.create({ data: c });
  }

  console.log('Seed completed: created', products.length, 'products and', contacts.length, 'contacts');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
