const defaultOsUrl = 'https://deploy-autonomous-os.vercel.app';
const osBaseUrl = import.meta.env.VITE_DEPLOY_OS_URL ||
  (import.meta.env.DEV ? 'http://localhost:3005' : defaultOsUrl);

export const discoveryUrl = new URL('/discovery/start', osBaseUrl).href;
