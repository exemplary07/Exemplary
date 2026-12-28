
const crypto = require('crypto');
const Razorpay = require('razorpay');

const PRODUCTS = {
  'classic-black': { name: 'Classic Black', amount: 59900 },
  'metallic-black': { name: 'Metallic Black', amount: 79900 },
  'metallic-premium': { name: 'Metallic Premium', amount: 89900 },
  'signature-collection': { name: 'Signature Collection', amount: 99900 }
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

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

    // Get customer details from Razorpay order
    const customerName = order.notes?.customer_name;
    const customerEmail = order.notes?.customer_email;
    const customerPhone = order.notes?.customer_phone;

    if (!customerName || !customerEmail || !customerPhone) {
      return res.status(400).json({
        verified: false,
        error: 'Customer details are missing from the order.'
      });
    }

    // Save verified order to Supabase
    const databaseResponse = await fetch(
      `${supabaseUrl.replace(/\/$/, '')}/rest/v1/orders?on_conflict=razorpay_payment_id`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Prefer': 'resolution=ignore-duplicates,return=representation'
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

    const savedRows = await databaseResponse.json();
    const isNewOrder = Array.isArray(savedRows) && savedRows.length > 0;

    // Send a test confirmation email only for a newly saved order
    let emailSent = false;

    if (isNewOrder) {
      const resendKey = process.env.RESEND_API_KEY;
      const testEmail = process.env.RESEND_TEST_EMAIL;

      if (resendKey && testEmail) {
        try {
          const emailResponse = await fetch(
            'https://api.resend.com/emails',
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${resendKey}`,
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                from: 'EXEMPLARY <onboarding@resend.dev>',
                to: [testEmail],
                subject: 'EXEMPLARY - Test Order Confirmation',
                html: `
                  <div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222">
                    <h2>EXEMPLARY</h2>
                    <h3>Test order confirmation</h3>
                    <p>Hello,</p>
                    <p>Your test order confirmation email is working!</p>
                    <p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
                    <p><strong>Product:</strong> ${escapeHtml(product.name)}</p>
                    <p><strong>Amount:</strong> ₹${(product.amount / 100).toFixed(2)}</p>
                    <p><strong>Payment ID:</strong> ${escapeHtml(razorpay_payment_id)}</p>
                    <p><strong>Order ID:</strong> ${escapeHtml(razorpay_order_id)}</p>
                    <p>This is a test email sent to the store owner's email address.</p>
                    <p>Thank you,<br>EXEMPLARY</p>
                  </div>
                `,
                text: `EXEMPLARY Test Order Confirmation

Your test email is working!

Customer: ${customerName}
Product: ${product.name}
Amount: INR ${(product.amount / 100).toFixed(2)}
Payment ID: ${razorpay_payment_id}
Order ID: ${razorpay_order_id}

This is a test email sent to the store owner's email address.`
              })
            }
          );

          if (!emailResponse.ok) {
            const emailError = await emailResponse.text();
            console.error('Resend email failed:', emailError);
          } else {
            emailSent = true;
            console.log('Test confirmation email sent successfully.');
          }
        } catch (emailError) {
          console.error('Email notification failed:', emailError);
        }
      } else {
        console.error('Resend configuration is missing.');
      }
    }

    return res.status(200).json({
      verified: true,
      payment_id: razorpay_payment_id,
      order_id: razorpay_order_id,
      email_sent: emailSent
    });

  } catch (error) {
    console.error('Payment verification failed:', error);

    return res.status(500).json({
      verified: false,
      error: 'Unable to verify payment.'
    });
  }
};
