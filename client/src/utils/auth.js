// Authentication token management
// Stores JWT token in localStorage for cross-domain authentication

import { clearLeaguesSnapshot, clearRememberedLeagueId } from './leaguesSnapshot'
import { clearCurrentUserSnapshot } from './currentUserSnapshot'

export const TOKEN_KEY = 'fantasy_predictor_token';

export const SESSION_EXPIRED_FLASH = {
    type: 'error',
    text: 'Your session expired. Please log in again.',
};

/**
 * Clear the session and open the login screen.
 * `next` is a same-origin path (including query) to return to after login.
 */
export const redirectToLogin = (history, { next } = {}) => {
    const returnTo = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//')
        ? next
        : '';
    removeToken();
    history.replace({
        pathname: '/login',
        search: returnTo ? `?next=${encodeURIComponent(returnTo)}` : '',
        state: { flash: SESSION_EXPIRED_FLASH },
    });
};

export const saveToken = (token) => {
    if (token) {
        localStorage.setItem(TOKEN_KEY, token);
    }
};

export const getToken = () => {
    return localStorage.getItem(TOKEN_KEY);
};

export const removeToken = () => {
    localStorage.removeItem(TOKEN_KEY);
    clearLeaguesSnapshot();
    clearRememberedLeagueId();
    clearCurrentUserSnapshot();
};

export const getAuthHeaders = () => {
    const token = getToken();
    if (token) {
        return {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };
    }
    return {
        'Content-Type': 'application/json'
    };
};
