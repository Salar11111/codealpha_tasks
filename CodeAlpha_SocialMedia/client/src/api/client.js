import { createApiClient } from '../../../../shared/api-client.js';

export const { api, toQuery, hasSession, setSession, clearSession } = createApiClient();
