const API_BASE = process.env.REACT_APP_API_URL || 'https://consent-managment-production.up.railway.app';

export const apiUrl = (path) => `${API_BASE}${path}`;
