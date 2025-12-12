const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  name: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  unit: {
    type: String,
    required: true
  }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: {
    type: String,
    unique: true,
    // required: true
  },
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  customerInfo: {
    name: String,
    email: String,
    phone: String
  },
  items: [orderItemSchema],
  subtotal: {
    type: Number,
    required: true,
    min: 0
  },
  deliveryCharges: {
    type: Number,
    default: 0,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  deliveryAddress: {
    street: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    area: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  paymentMethod: {
    type: String,
    enum: ['cash_on_delivery', 'online'],
    default: 'cash_on_delivery'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'failed'],
    default: 'pending'
  },
  orderStatus: {
    type: String,
    enum: ['pending', 'confirmed', 'preparing', 'ready_for_delivery', 'delivered', 'cancelled'],
    default: 'pending'
  },
  prescription: {
    url: String,
    publicId: String,
    uploadedAt: Date,
    fileName: String
  },
  specialInstructions: {
    type: String,
    maxlength: [200, 'Instructions cannot be more than 200 characters']
  },
  estimatedDeliveryTime: {
    type: Date
  },
  deliveredAt: {
    type: Date
  },
  cancelledAt: {
    type: Date
  },
  cancelReason: {
    type: String
  },
  whatsappMessageSent: {
    type: Boolean,
    default: false
  },
  whatsappMessageId: {
    type: String
  },
  distanceFromWarehouse: {
    type: Number, // in kilometers
    required: true
  },
  isWithinDeliveryRadius: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Generate unique order number before saving
orderSchema.pre('save', async function(req,res,next) {
  if (this.isNew && !this.orderNumber) {
    const date = new Date();
    const year = date.getFullYear().toString().slice(-2);
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');

    // Find the last order of the day
    const lastOrder = await mongoose.model('Order').findOne({
      createdAt: {
        $gte: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
        $lt: new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
      }
    }).sort({ createdAt: -1 });

    const sequence = lastOrder ? parseInt(lastOrder.orderNumber.slice(-4)) + 1 : 1;
    this.orderNumber = `HP${year}${month}${day}${sequence.toString().padStart(4, '0')}`;
  }
  // next();
});

// Virtual for order age
orderSchema.virtual('orderAge').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60)); // hours
});

// Index for efficient queries
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ 'deliveryAddress.coordinates': '2dsphere' });

// Static method to get orders by status
orderSchema.statics.getByStatus = function(status, limit = 50) {
  return this.find({ orderStatus: status })
    .populate('customer', 'name email phone')
    .sort({ createdAt: -1 })
    .limit(limit);
};

// Static method to get customer orders
orderSchema.statics.getCustomerOrders = function(customerId, limit = 20) {
  return this.find({ customer: customerId })
    .sort({ createdAt: -1 })
    .limit(limit);
};

// Method to calculate total items
orderSchema.methods.getTotalItems = function() {
  return this.items.reduce((total, item) => total + item.quantity, 0);
};

// Method to generate WhatsApp message
orderSchema.methods.generateWhatsAppMessage = function() {
  const itemsText = this.items.map(item =>
    `${item.name} x${item.quantity} (${item.unit}) - Rs.${item.price * item.quantity}`
  ).join('\n');

  return `🔔 *NEW ORDER RECEIVED*

📋 *Order #:* ${this.orderNumber}
👤 *Customer:* ${this.customerInfo.name}
📞 *Phone:* ${this.customerInfo.phone}
📍 *Address:* ${this.deliveryAddress.street}, ${this.deliveryAddress.area}, ${this.deliveryAddress.city}

📦 *Order Items:*
${itemsText}

💰 *Subtotal:* Rs.${this.subtotal}
🚚 *Delivery:* Rs.${this.deliveryCharges}
💵 *Total:* Rs.${this.totalAmount}

📝 *Payment:* ${this.paymentMethod === 'cash_on_delivery' ? 'Cash on Delivery' : 'Online Payment'}
📅 *Order Date:* ${this.createdAt.toLocaleDateString()}

${this.specialInstructions ? `📝 *Instructions:* ${this.specialInstructions}` : ''}
${this.prescription ? '📄 *Prescription:* Attached' : ''}`;
};

module.exports = mongoose.model('Order', orderSchema);
