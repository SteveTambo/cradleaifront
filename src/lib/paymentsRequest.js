import axios from "axios";

// Points at ivanaserver's public /webthree endpoints — check-aml-eligibility
// and verify-payment, specifically. These take no auth beyond the intentId
// itself (see ivanaserver's payment-order-intent schema notes), so this is
// a plain axios instance, not the cookie-carrying `apiRequest` used for
// Cradle's own backend.
const paymentsRequest = axios.create({
  baseURL:
    import.meta.env.VITE_PAYMENTS_API_URL ||
    "https://ivanatenantserver.onrender.com/api",
});

export default paymentsRequest;
