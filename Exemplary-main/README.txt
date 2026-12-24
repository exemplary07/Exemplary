EXEMPLARY STORE UPDATE

Included:
- index.html: new home page
- shop.html: separate product page with 4 products
- styles.css: responsive black/silver brand styling
- api/create-order.js: server-side Razorpay order creation with fixed prices
- api/verify-payment.js: Razorpay signature verification

PRODUCT PRICES (INR)
Classic Black: Rs 599
Metallic Black: Rs 799
Metallic Premium: Rs 899
Signature Collection: Rs 999

VERCEL SETUP
1. Upload/replace the contents of this folder in the existing GitHub project folder currently configured as Vercel Root Directory (Exemplary-main).
2. Keep the existing Vercel environment variables RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET. Do not paste secrets into files or GitHub.
3. PRODUCT_PRICE_PAISE is no longer used; prices are defined server-side in api/create-order.js.
4. Commit to main and wait for Vercel deployment to finish.
5. Test checkout in Razorpay Test Mode only.

IMPORTANT LIMITATIONS BEFORE LIVE SALES
- This starter verifies the Razorpay checkout signature but does not save customer orders to a database, send order emails, or manage refunds/fulfilment.
- A verified signature alone is not proof that the payment is captured. Check payment status via Razorpay API/webhooks before dispatching any product.
- The product artwork is illustrative CSS mock-up artwork. Do not claim a specific material or finish until a supplier confirms the actual product and sample.
- Do not accept real customer orders until manufacturing, stock/availability, delivery charges, shipping timelines, returns/refunds and fulfilment are confirmed.
- Razorpay checkout methods shown (UPI/cards/netbanking etc.) depend on your Razorpay account activation and payment-method eligibility.
