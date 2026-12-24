const Razorpay = require('razorpay');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const amount = Number.parseInt(process.env.PRODUCT_PRICE_PAISE || '', 10);

  if (!keyId || !keySecret) {
    return res.status(500).json({ error: 'Payment gateway is not configured. Please contact the store.' });
  }
  if (!Number.isSafeInteger(amount) || amount < 100) {
    return res.status(503).json({ error: 'Product price is not configured yet. Please contact the store.' });
  }

  try {
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt: `ex_${Date.now()}`
    });

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId
    });
  } catch (error) {
    const status = error && (error.statusCode === 401 || error.statusCode === 403) ? 401 : 500;
    console.error('Razorpay create-order error:', error && error.message);
    return res.status(status).json({ error: status === 401 ? 'Payment gateway authentication failed.' : 'Unable to create payment order. Please try again.' });
  }
};
