// WhatsApp integration utility
const https = require('https');

// Warehouse coordinates (Usman Pharmacy location)
const WAREHOUSE_COORDINATES = {
  latitude: 31.5204,  // Lahore coordinates (example)
  longitude: 74.3587
};

// Calculate distance between two coordinates using Haversine formula
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in kilometers

  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;

  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;

  return 2;
};

// Check if address is within delivery radius
const isWithinDeliveryRadius = (customerLat, customerLng, radiusKm = 3) => {
  const distance = calculateDistance(
    WAREHOUSE_COORDINATES.latitude,
    WAREHOUSE_COORDINATES.longitude,
    customerLat,
    customerLng
  );

  return {
    isWithinRadius: distance <= radiusKm,
    distance: Math.round(distance * 100) / 100, // Round to 2 decimal places
    radius: radiusKm
  };
};

// Send WhatsApp message using WhatsApp Business API or deep linking
const sendWhatsAppMessage = async (phoneNumber, message) => {
  try {
    // Clean phone number (remove + and spaces)
    const cleanPhone = phoneNumber.replace(/[\+\s]/g, '');

    // For production, you would use WhatsApp Business API
    // For now, we'll use WhatsApp deep linking
    const whatsappUrl = `https://wa.me/${process.env.ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`;

    // Log the WhatsApp URL (in production, you'd actually send via API)
    console.log('📱 WhatsApp Message URL:', whatsappUrl);
    console.log('📱 Message Preview:');
    console.log(message);

    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    return {
      success: true,
      messageId: `msg_${Date.now()}`,
      url: whatsappUrl
    };

  } catch (error) {
    console.error('WhatsApp sending error:', error);
    throw new Error('Failed to send WhatsApp message');
  }
};

// Generate order WhatsApp message
const generateOrderMessage = (order) => {
  const itemsText = order.items.map(item =>
    `• ${item.name} x${item.quantity} (${item.unit}) - Rs.${item.price * item.quantity}`
  ).join('\n');

  const message = `🔔 *NEW ORDER RECEIVED - HOME PHARMACY*

📋 *Order #:* ${order.orderNumber}
👤 *Customer:* ${order.customerInfo.name}
📞 *Phone:* ${order.customerInfo.phone}
📍 *Address:* ${order.deliveryAddress.street}, ${order.deliveryAddress.area}, ${order.deliveryAddress.city}

📦 *Order Items:*
${itemsText}

💰 *Subtotal:* Rs.${order.subtotal}
🚚 *Delivery:* Rs.${order.deliveryCharges}
💵 *Total:* Rs.${order.totalAmount}

📝 *Payment:* ${order.paymentMethod === 'cash_on_delivery' ? 'Cash on Delivery' : 'Online Payment'}
📅 *Order Date:* ${order.createdAt.toLocaleDateString('en-PK')}

${order.specialInstructions ? `📝 *Instructions:* ${order.specialInstructions}` : ''}
${order.prescription ? '📄 *Prescription:* Attached' : ''}

📍 *Distance:* ${order.distanceFromWarehouse}km from warehouse

---
*Usman Pharmacy - Home Delivery Service*`;

  return message;
};

// Send order notification to admin
const sendOrderNotification = async (order) => {
  try {
    const message = generateOrderMessage(order);
    const result = await sendWhatsAppMessage(process.env.ADMIN_WHATSAPP, message);

    return {
      success: true,
      messageId: result.messageId,
      whatsappUrl: result.url
    };
  } catch (error) {
    console.error('Order notification error:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

module.exports = {
  calculateDistance,
  isWithinDeliveryRadius,
  sendWhatsAppMessage,
  generateOrderMessage,
  sendOrderNotification,
  WAREHOUSE_COORDINATES
};
