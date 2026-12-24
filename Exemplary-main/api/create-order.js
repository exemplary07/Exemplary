const Razorpay = require('razorpay');
const PRODUCTS = {
  'classic-black': { name: 'Classic Black', amount: 59900 },
  'metallic-black': { name: 'Metallic Black', amount: 79900 },
  'metallic-premium': { name: 'Metallic Premium', amount: 89900 },
  'signature-collection': { name: 'Signature Collection', amount: 99900 }
};
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { productId } = req.body || {};
  const product = PRODUCTS[productId];
  if (!product) return res.status(400).json({ error: 'Please select a valid product.' });
  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  if (!key_id || !key_secret) return res.status(500).json({ error: 'Payment setup is incomplete. Please contact support.' });
  try {
    const razorpay = new Razorpay({ key_id, key_secret });
    const order = await razorpay.orders.create({ amount: product.amount, currency: 'INR', receipt: `ex-${productId}-${Date.now()}`, notes: { product_id: productId, product_name: product.name } });
    return res.status(200).json({ order_id: order.id, amount: order.amount, currency: order.currency, key_id });
  } catch (error) {
    console.error('Razorpay order creation failed:', error);
    return res.status(500).json({ error: 'Unable to start payment. Please try again later.' });
  }
};
