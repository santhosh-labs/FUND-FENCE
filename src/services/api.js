import axios from 'axios';
import { store } from '../store';
import { logout } from '../authentication/authSlice';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add token
api.interceptors.request.use((config) => {
    const token = store.getState().auth.token;
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
}, (error) => {
    return Promise.reject(error);
});

// Response interceptor to handle errors (e.g. 401)
api.interceptors.response.use((response) => response, (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
        // Optionally redirect or refresh token
        store.dispatch(logout()); // Clean up state
        // Redirect logic might be here or handled in component
    }
    return Promise.reject(error);
});

export default api;
