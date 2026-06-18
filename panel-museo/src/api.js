/**
 * API Client Utilities
 *
 * Provides API base URL configuration, request headers helper (JWT token insertion),
 * unified fetching wrapping (apiFetch), and display helpers for museum pieces.
 */

/**
 * Base URL of the backend API server.
 * Uses environment variable VITE_API_URL or defaults to localhost:3000.
 * @type {string}
 */
export const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Generates headers for HTTP requests, automatically appending the JWT token if available.
 * @param {Object} [extra={}] - Additional headers to append
 * @returns {Object} Combined headers object
 */
export function authHeaders(extra = {}) {
  const token = localStorage.getItem('token_museo');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

/**
 * Standard fetch wrapper that inserts authorization headers and handles automatic
 * logout redirection if the session token is expired or unauthorized (401).
 * @param {string} path - Endpoint path (e.g. '/api/usuarios')
 * @param {Object} [options={}] - Standard Fetch API options
 * @returns {Promise<Response>} Fetch Response promise
 */
export async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...options.headers,
    },
  });

  // If unauthorized and not trying to login or dev endpoints, clear credentials and force reload
  if (res.status === 401 && !path.includes('/login') && !path.includes('/api/dev/')) {
    localStorage.removeItem('token_museo');
    localStorage.removeItem('admin_nombre');
    window.location.reload();
  }

  return res;
}

/**
 * Resolves a readable display name for a room/hall ID
 * @param {number|string} salaId - The room identifier
 * @returns {string} Human-readable room name
 */
export function nombreSala(salaId) {
  const id = Number(salaId);
  if (id === 1) return 'Auditorio Principal';
  if (id === 2) return 'Salón de Talleres';
  if (id === 3) return 'Salón Innovación';
  return 'General';
}
