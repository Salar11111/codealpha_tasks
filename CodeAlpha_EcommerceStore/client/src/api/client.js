import { createApiClient } from '../../../../shared/api-client.js';

export const { api, toQuery, hasSession, setSession, clearSession } = createApiClient({
  signInBackground: '#1c1a16',
  fallbackMessage: 'Something went wrong. Please try again.',
});
