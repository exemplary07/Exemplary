const crypto = require('crypto');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(v => typeof v === 'string' && v.length > 0)) {
    return res.status(400).json({ verified: false, error: 'Missing payment verification fields.' });
  }

  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(500).json({ verified: false, error: 'Payment verification is not configured.' });

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuffer = Buffer.from(expected, 'utf8');
  const receivedBuffer = Buffer.from(razorpay_signature, 'utf8');
  const valid = expectedBuffer.length === receivedBuffer.length && crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

  if (!valid) return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });

  // A valid signature authenticates the checkout response. Confirm capture/payment status
  // with a Razorpay webhook or the Payments API before fulfilling an order.
  return res.status(200).json({ verified: true, message: 'Payment signature verified.' });
};
