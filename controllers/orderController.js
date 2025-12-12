const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { sendOrderNotification, isWithinDeliveryRadius } = require('../utils/whatsapp');
const { uploadToCloudinary } = require('../utils/cloudinary');

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const createOrder = async (req, res) => {
  try {
    // Check if user is authenticated
    if (!req.user || !req.user._id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }
    // Parse order data from FormData or direct JSON
    let orderData;
    try {
      if (req.body.data) {
        // Data sent as JSON string in FormData
        orderData = JSON.parse(req.body.data);
      } else {
        // Direct JSON request
        orderData = req.body;
      }
    } catch (parseError) {
      console.error('Error parsing order data:', parseError);
      return res.status(400).json({
        success: false,
        message: 'Invalid order data format'
      });
    }


    const {
      items,
      deliveryAddress,
      paymentMethod,
      specialInstructions
    } = orderData;

    // Validate required fields
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Order must contain at least one item'
      });
    }

    if (!deliveryAddress || !deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.area) {
      return res.status(400).json({
        success: false,
        message: 'Complete delivery address is required'
      });
    }

    // Check delivery radius if coordinates provided
    let distanceInfo = { isWithinRadius: true, distance: 0 };
    
    if (deliveryAddress.coordinates) {
      distanceInfo = isWithinDeliveryRadius(
        deliveryAddress.coordinates.latitude,
        deliveryAddress.coordinates.longitude
      );
      if (!distanceInfo.isWithinRadius) {
        return res.status(400).json({
          success: false,
          message: `Delivery address is ${distanceInfo.distance}km away. Currently we only deliver within ${distanceInfo.radius}km radius. Expanding soon!`
        });
      }
    }

    // Validate and calculate order items
    let subtotal = 0;
    const orderItems = [];

    for (const item of items) {
      const product = await Product.findById(item.product);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product with ID ${item.product} not found`
        });
      }

      if (!product.isActive) {
        return res.status(400).json({
          success: false,
          message: `Product ${product.name} is not available`
        });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}. Available: ${product.stock}`
        });
      }

      const itemTotal = product.price * item.quantity;
      subtotal += itemTotal;

      orderItems.push({
        product: product._id,
        name: product.name,
        price: product.price,
        quantity: item.quantity,
        unit: product.unit
      });
    }

    // Calculate delivery charges (free for orders over Rs. 500, otherwise Rs. 50)
    const deliveryCharges = subtotal >= 500 ? 0 : 50;
    const totalAmount = subtotal + deliveryCharges;

    // Handle prescription upload
    let prescriptionData = null;
    if (req.file) {
      try {
        const uploadResult = await uploadToCloudinary(req.file.buffer, 'prescriptions');
        prescriptionData = {
          url: uploadResult.url,
          publicId: uploadResult.public_id,
          uploadedAt: new Date(),
          fileName: req.file.originalname
        };
      } catch (uploadError) {
        console.error('Prescription upload error:', uploadError);
        // Don't fail the order creation, just log the error
        // prescriptionData remains null
      }
    }

    // Get customer info
    const customer = await User.findById(req.user._id);

    // Create order
    console.log('Saving prescription data to order:', prescriptionData);
    const order = await Order.create({
      customer: req.user._id,
      customerInfo: {
        name: customer.name,
        email: customer.email,
        phone: customer.phone
      },
      items: orderItems,
      subtotal,
      deliveryCharges,
      totalAmount,
      deliveryAddress,
      paymentMethod: paymentMethod || 'cash_on_delivery',
      specialInstructions: specialInstructions || '',
      prescription: prescriptionData,
      distanceFromWarehouse: distanceInfo.distance,
      isWithinDeliveryRadius: distanceInfo.isWithinRadius
    });

    // Update product stock
    for (const item of orderItems) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: -item.quantity }
      });
    }

    // Add order to user's orders
    await User.findByIdAndUpdate(req.user._id, {
      $push: { orders: order._id }
    });

    // Send WhatsApp notification to admin
    try {
      const whatsappResult = await sendOrderNotification(order);
      if (whatsappResult.success) {
        order.whatsappMessageSent = true;
        order.whatsappMessageId = whatsappResult.messageId;
        await order.save();
      }
    } catch (whatsappError) {
      console.error('WhatsApp notification failed:', whatsappError);
      // Continue with order creation even if WhatsApp fails
    }

    // Populate product details for response
    await order.populate('items.product', 'name images category');


    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: {
        order: {
          id: order._id,
          orderNumber: order.orderNumber,
          items: order.items,
          subtotal: order.subtotal,
          deliveryCharges: order.deliveryCharges,
          totalAmount: order.totalAmount,
          orderStatus: order.orderStatus,
          paymentMethod: order.paymentMethod,
          estimatedDeliveryTime: order.estimatedDeliveryTime,
          createdAt: order.createdAt
        }
      }
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating order'
    });
  }
};

// @desc    Get user's orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const orders = await Order.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('items.product', 'name images category unit')
      .select('-__v');

    const total = await Order.countDocuments({ customer: req.user._id });

    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: orders
    });
  } catch (error) {
    console.error('Get my orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching orders'
    });
  }
};

// @desc    Get single order
// @route   GET /api/orders/:id
// @access  Private
const getOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('items.product', 'name images category unit description')
      .populate('customer', 'name email phone');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user owns this order or is admin
    if (order.customer._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this order'
      });
    }

    res.status(200).json({
      success: true,
      data: order
    });
  } catch (error) {
    console.error('Get order error:', error);

    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid order ID'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error while fetching order'
    });
  }
};

// @desc    Cancel order (User only, if not preparing/ready for delivery)
// @route   PUT /api/orders/:id/cancel
// @access  Private
const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user owns this order
    if (order.customer.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to cancel this order'
      });
    }

    // Check if order can be cancelled
    if (!['pending', 'confirmed'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled at this stage'
      });
    }

    // Restore product stock
    for (const item of order.items) {
      await Product.findByIdAndUpdate(item.product, {
        $inc: { stock: item.quantity }
      });
    }

    // Update order
    order.orderStatus = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelReason = req.body.reason || 'Cancelled by customer';
    await order.save();

    res.status(200).json({
      success: true,
      message: 'Order cancelled successfully',
      data: order
    });
  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while cancelling order'
    });
  }
};

// @desc    Get all orders (Admin only)
// @route   GET /api/orders
// @access  Private/Admin
const getAllOrders = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    // Build filter
    let filter = {};

    if (req.query.status) {
      filter.orderStatus = req.query.status;
    }

    if (req.query.paymentStatus) {
      filter.paymentStatus = req.query.paymentStatus;
    }

    if (req.query.dateFrom || req.query.dateTo) {
      filter.createdAt = {};
      if (req.query.dateFrom) filter.createdAt.$gte = new Date(req.query.dateFrom);
      if (req.query.dateTo) filter.createdAt.$lte = new Date(req.query.dateTo);
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('customer', 'name email phone')
      .populate('items.product', 'name category unit');

    const total = await Order.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: orders.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      data: orders
    });
  } catch (error) {
    console.error('Get all orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching orders'
    });
  }
};

// @desc    Update order status (Admin only)
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = async (req, res) => {
  try {
    const { status, estimatedDeliveryTime } = req.body;

    const validStatuses = ['pending', 'confirmed', 'preparing', 'ready_for_delivery', 'delivered', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid order status'
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Update status
    order.orderStatus = status;

    if (status === 'delivered') {
      order.deliveredAt = new Date();
    }

    if (estimatedDeliveryTime) {
      order.estimatedDeliveryTime = new Date(estimatedDeliveryTime);
    }

    await order.save();

    res.status(200).json({
      success: true,
      message: 'Order status updated successfully',
      data: order
    });
  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating order status'
    });
  }
};

module.exports = {
  createOrder,
  getMyOrders,
  getOrder,
  cancelOrder,
  getAllOrders,
  updateOrderStatus
};
