import { postgresRestConfigured, postgresRestEnvironmentPresence } from '../../server/postgresRest.js';

export default function handler(_req: any, res: any) {
  return res.status(200).json({
    firebaseAuth: true,
    postgresR8Bridge: true,
    postgresConfigured: postgresRestConfigured(),
    postgresEnvironmentPresence: postgresRestEnvironmentPresence(),
    persistenceMode: postgresRestConfigured() ? 'POSTGRESQL' : 'BROWSER_CACHE_FALLBACK',
  });
}
