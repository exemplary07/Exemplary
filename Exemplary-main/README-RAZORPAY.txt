EXEMPLARY + RAZORPAY STANDARD CHECKOUT (VERCEL)

This project is a static HTML site with Vercel Node.js serverless functions in /api.

FILES
- api/create-order.js: creates a Razorpay order using the server-side product price.
- api/verify-payment.js: verifies the Razorpay checkout HMAC signature.
- index.html: adds a Buy button and Razorpay Standard Checkout modal.
- package.json: installs the Razorpay Node SDK during Vercel deployment.
- .env.example: lists required environment variables (no real credentials).
- .gitignore: excludes .env and node_modules.

BEFORE TESTING
1. Generate a NEW Razorpay TEST key pair because the previous secret was exposed.
2. In Vercel > Project > Settings > Environment Variables, add:
   RAZORPAY_KEY_ID = your new test key ID
   RAZORPAY_KEY_SECRET = your new test secret
   PRODUCT_PRICE_PAISE = your confirmed selling price in paise (e.g. INR 499 = 49900)
3. Add the variables to Preview and Production as appropriate, then redeploy.
4. Do not set a live key until Razorpay has approved your merchant account and you are ready to accept real orders.
5. Test on the deployed HTTPS site with Razorpay test mode.

The API deliberately refuses to create an order until PRODUCT_PRICE_PAISE is configured to at least 100 paise. The amount is set on the server, not trusted from the browser.

IMPORTANT LIMITATION
A valid checkout signature verifies the checkout response but does not, by itself, establish that a payment has been captured or that an order is ready for fulfilment. Before shipping products, add a Razorpay webhook and/or server-side payment-status check, and reconcile the order. This starter has no database/order-management system.

Install locally with: npm install
Run locally with Vercel CLI: npx vercel dev
