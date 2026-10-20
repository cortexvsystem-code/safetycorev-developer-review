import { assertCarrierAccess, postgresRestConfigured, readR8State, upsertR8State } from '../../server/postgresRest.js';
import { verifyFirebaseAuthorization } from '../../server/firebaseToken.js';

function carrierFromKey(key: string) {
  return key.match(/^scv\.r8\.[^.]+\.([^.]+)/)?.[1] || null;
}

function statusOf(error: any) {
  return Number(error?.status || 500);
}

export default async function handler(req: any, res: any) {
  try {
    if (req.method === 'GET') {
      const key = String(req.query?.key || '');
      if (!key.startsWith('scv.r8.')) return res.status(400).json({ error: 'Invalid R8 state key' });
      if (!postgresRestConfigured()) return res.status(200).json({ configured: false, payload: null });
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      await assertCarrierAccess(user.uid, carrierFromKey(key));
      const row = await readR8State(key);
      return res.status(200).json({ configured: true, payload: row?.payload ?? null, updatedAt: row?.updated_at ?? null });
    }

    if (req.method === 'POST') {
      const { key, value } = req.body || {};
      if (typeof key !== 'string' || !key.startsWith('scv.r8.')) return res.status(400).json({ error: 'Invalid R8 state key' });
      const match = key.match(/^scv\.r8\.([^.]+)\.([^.]+)/);
      const domain = match?.[1] || 'unknown';
      const carrierId = match?.[2] || null;
      if (!postgresRestConfigured()) return res.status(202).json({ configured: false, durable: false });
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      await assertCarrierAccess(user.uid, carrierId);
      await upsertR8State({ state_key: key, carrier_id: carrierId, domain, payload: value });
      return res.status(200).json({ configured: true, durable: true });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (error: any) {
    console.error('R8 PostgreSQL API error:', error);
    return res.status(statusOf(error)).json({ error: error?.message || 'Unknown database error' });
  }
}
