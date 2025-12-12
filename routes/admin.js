const express = require('express');
const {
  adminLogin,
  getDashboardStats,
  getAllUsers,
  updateUserStatus,
  getAllProducts,
  getAllOrders,
  createProduct,
  updateProduct,
  deleteProduct,
  updateOrderStatus,
  createAdmin
} = require('../controllers/adminController');

const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Public routes (temporary for setup)
router.post('/create-admin', createAdmin);
router.post('/login', adminLogin);

// Protected admin routes
router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/users', getAllUsers);
router.put('/users/:id', updateUserStatus);
router.get('/products', getAllProducts);
router.post('/products', createProduct);
router.put('/products/:id', updateProduct);
router.delete('/products/:id', deleteProduct);
router.get('/orders', getAllOrders);
router.put('/orders/:id/status', updateOrderStatus);

module.exports = router;
