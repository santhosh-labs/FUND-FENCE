// Central API URL configuration
// In production (Firebase Hosting), set VITE_API_URL to your deployed backend URL
// e.g. https://fund-fence-api.railway.app
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default API_BASE;
