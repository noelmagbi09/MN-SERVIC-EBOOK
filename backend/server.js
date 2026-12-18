const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

const booksRoutes = require('./routes/books');
const ordersRoutes = require('./routes/orders');
const paymentsRoutes = require('./routes/payments');
const downloadsRoutes = require('./routes/downloads');

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Info API & Health check
app.get('/', (req, res) => {
  res.json({
    name: 'MN SERVIC EBOOK API',
    version: '1.0.0',
    contact: {
      owner: 'Noel Magbi',
      phone: '+225 05 46 42 88 48',
      email: 'noelmagbi09@gmail.com'
    },
    status: 'ONLINE',
    endpoints: [
      '/api/books',
      '/api/orders',
      '/api/payments',
      '/api/downloads'
    ]
  });
});

// Enregistrement des routes
app.use('/api/books', booksRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/downloads', downloadsRoutes);

// Démarrage du serveur
app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚀 MN SERVIC EBOOK Backend démarré sur le port ${PORT}`);
  console.log(`📡 URL API : http://localhost:${PORT}`);
  console.log(`📱 Contact Support : +225 05 46 42 88 48`);
  console.log(`====================================================`);
});
