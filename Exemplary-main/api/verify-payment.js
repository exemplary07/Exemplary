
const crypto = require('crypto');
const Razorpay = require('razorpay');

const PRODUCTS = {
  'classic-black': { name: 'Classic Black', amount: 59900 },
  'metallic-black': { name: 'Metallic Black', amount: 79900 },
  'metallic-premium': { name: 'Metallic Premium', amount: 89900 },
  'signature-collection': { name: 'Signature Collection', amount: 99900 }
};

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({
      verified: false,
      error: 'Method not allowed.'
    });
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    productId,
    shippingAddress
  } = req.body || {};

  const product = PRODUCTS[productId];

  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature ||
    !product ||
    !shippingAddress?.trim()
  ) {
    return res.status(400).json({
      verified: false,
      error: 'Invalid payment or delivery details.'
    });
  }

  const key_id = process.env.RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!key_id || !key_secret || !supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      verified: false,
      error: 'Payment or database configuration incomplete.'
    });
  }

  try {
    // Verify Razorpay signature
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

    // Fetch actual Razorpay payment and order
    const razorpay = new Razorpay({ key_id, key_secret });

    const [payment, order] = await Promise.all([
      razorpay.payments.fetch(razorpay_payment_id),
      razorpay.orders.fetch(razorpay_order_id)
    ]);

    if (
      payment.order_id !== razorpay_order_id ||
      order.id !== razorpay_order_id ||
      order.notes?.product_id !== productId ||
      order.amount !== product.amount ||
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

    // Get customer details from the Razorpay order
    const customerName = order.notes?.customer_name;
    const customerEmail = order.notes?.customer_email;
    const customerPhone = order.notes?.customer_phone;

    if (!customerName || !customerEmail || !customerPhone) {
      return res.status(400).json({
        verified: false,
        error: 'Customer details are missing from the order.'
      });
    }

    // Save verified order and customer delivery details
    const databaseResponse = await fetch(
      `${supabaseUrl.replace(/\/$/, '')}/rest/v1/orders?on_conflict=razorpay_payment_id`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Prefer': 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify({
          razorpay_order_id,
          razorpay_payment_id,
          product_id: productId,
          product_name: product.name,
          amount: product.amount,
          currency: 'INR',
          order_status: 'paid',
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          shipping_address: shippingAddress.trim()
        })
      }
    );

    if (!databaseResponse.ok) {
      const errorDetails = await databaseResponse.text();
      console.error('Supabase order save failed:', errorDetails);

      return res.status(500).json({
        verified: false,
        error: 'Payment verified but order saving failed. Contact support.'
      });
    }

    return res.status(200).json({
      verified: true,
      payment_id: razorpay_payment_id,
      order_id: razorpay_order_id
    });

  } catch (error) {
    console.error('Payment verification failed:', error);

    return res.status(500).json({
      verified: false,
      error: 'Unable to verify payment.'
    });
  }
};
