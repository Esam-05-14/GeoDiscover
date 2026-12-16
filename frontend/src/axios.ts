import Axios from 'axios';

export const apiOrigin = import.meta.env.VITE_API_URL ?? (import.meta.env.DEV ? 'http://localhost:8000' : '');

const axios = Axios.create({
    baseURL: apiOrigin,
    headers: {
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json'
    },
    // CRITICAL: This tells Axios to ALWAYS send and receive secure cookies
    withCredentials: true, 
    withXSRFToken: true,
});

export default axios;
