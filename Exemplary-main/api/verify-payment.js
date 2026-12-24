const crypto = require('crypto');
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) return res.status(400).json({ verified: false, error: 'Missing payment verification details.' });
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return res.status(500).json({ verified: false, error: 'Payment verification is not configured.' });
  const expected = crypto.createHmac('sha256', secret).update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(String(razorpay_signature), 'utf8');
  const verified = a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!verified) return res.status(400).json({ verified: false, error: 'Payment signature did not match.' });
  return res.status(200).json({ verified: true, payment_id: razorpay_payment_id, note: 'Signature verified. Confirm captured payment status before fulfilment.' });
};
