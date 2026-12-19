/**
 * Frontend configuration. No secrets belong here: this file is shipped to the browser.
 * "/api" is forwarded to the FastAPI backend by proxy.conf.json during development.
 */
export const environment = {
  apiBaseUrl: '/api',
};
