
const crypto = require('crypto');
const Razorpay = require('razorpay');

const PRODUCTS = {
  'classic-black': 59900,
  'metallic-black': 79900,
  'metallic-premium': 89900,
  'signature-collection': 99900
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ verified: false });
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    productId
  } = req.body || {};

  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature ||
    !productId ||
    !PRODUCTS[productId]
  ) {
    return res.status(400).json({
      verified: false,
      error: 'Invalid payment details.'
    });
  }

  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!key_id || !key_secret) {
    return res.status(500).json({
      verified: false,
      error: 'Payment configuration incomplete.'
    });
  }

  try {
    const expected = crypto
      .createHmac('sha256', key_secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(String(razorpay_signature), 'hex');

    if (
      a.length !== b.length ||
      !crypto.timingSafeEqual(a, b)
    ) {
      return res.status(400).json({
        verified: false,
        error: 'Invalid payment signature.'
      });
    }

    const razorpay = new Razorpay({
      key_id,
      key_secret
    });

    const [payment, order] = await Promise.all([
      razorpay.payments.fetch(razorpay_payment_id),
      razorpay.orders.fetch(razorpay_order_id)
    ]);

    if (
      payment.order_id !== razorpay_order_id ||
      order.id !== razorpay_order_id ||
      order.notes?.product_id !== productId ||
      order.amount !== PRODUCTS[productId] ||
      payment.amount !== order.amount ||
      payment.currency !== 'INR' ||
      order.currency !== 'INR' ||
      payment.status !== 'captured'
    ) {
      return res.status(400).json({
        verified: false,
        error: 'Payment could not be confirmed.'
      });
    }

    return res.status(200).json({
      verified: true,
      payment_id: payment.id,
      order_id: order.id
    });

  } catch (error) {
    console.error('Payment verification failed:', error);

    return res.status(500).json({
      verified: false,
      error: 'Unable to verify payment.'
    });
  }
};
