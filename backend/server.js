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
app.use('/api/contact', require('./routes/contact'));
app.use('/api/privacy-center', require('./routes/privacyCenter'));
// Register this public HTTPS URL with DA: /api/webhooks/digital-anumati
app.use('/api/webhooks/digital-anumati', require('./routes/daWebhooks'));

// Health check
app.get('/', (req, res) => res.json({ status: 'AquaStore API running' }));

require('./da-consent').logConfig();

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/aquastore';

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch(err => console.error('MongoDB connection error:', err));
