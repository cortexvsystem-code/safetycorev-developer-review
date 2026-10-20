import { verifyFirebaseAuthorization } from './firebaseToken.js';
import { beginRuntimeRequest, toPublicRuntimeError } from './runtimeCorrelation.js';
import {
  exchangeApplicantInvitation, readApplicantApplication,
  readCurrentStaffApplication, readStaffApplication, resolveApplication,
  saveApplicantApplication, saveStaffApplication, listStaffApplications, searchDriverIdentityCandidates,
  captureApplicantProtectedSsn, submitApplicantApplication, readApplicantConditionalOffer, respondApplicantConditionalOffer,
} from './applicationTransaction.js';
import { createApplicantInvitationCorrection02, reissueApplicantAccessCorrection02 } from './applicationInvitationCorrection02.js';
import {
  attachCarrierApplicationProfile, listAccessibleApplicationCarriers, readCarrierApplicationProfile, upsertCarrierApplicationProfile,
} from './carrierApplicationProfile.js';

export function parseCookies(cookieHeader?: string) {
  return Object.fromEntries(String(cookieHeader || '').split(';').map(v => v.trim()).filter(Boolean).map(v => {
    const i = v.indexOf('='); return i < 0 ? [v, ''] : [v.slice(0, i), decodeURIComponent(v.slice(i + 1))];
  }));
}
export function applicantCookie(session: string, maxAgeSeconds: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `scv_app_session=${encodeURIComponent(session)}; Path=/; HttpOnly${secure}; SameSite=Lax; Max-Age=${Math.max(60, maxAgeSeconds)}`;
}

export async function handleApplicationRequest(req: any, res: any) {
  const runtime = beginRuntimeRequest(req, res);
  try {
    const action = String(req.query?.action || req.body?.action || '');
    if (action === 'staff-resolve' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await attachCarrierApplicationProfile(await resolveApplication(user, req.body)));
    }
    if (action === 'staff-application-center-carriers' && req.method === 'GET') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await listAccessibleApplicationCarriers(user));
    }
    if (action === 'staff-carrier-application-profile' && req.method === 'GET') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await readCarrierApplicationProfile(user, String(req.query.carrierId || '')));
    }
    if (action === 'staff-carrier-application-profile-upsert' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await upsertCarrierApplicationProfile(user, String(req.body.carrierId || ''), req.body.profile || {}, runtime.requestId));
    }
    if (action === 'staff-list' && req.method === 'GET') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await listStaffApplications(
        user,
        String(req.query.carrierId || ''),
        Number(req.query.page || 1),
        Number(req.query.pageSize || 100),
      ));
    }
    if (action === 'staff-identity-search' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await searchDriverIdentityCandidates(user, req.body || {}));
    }
    if (action === 'staff-read' && req.method === 'GET') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await attachCarrierApplicationProfile(await readStaffApplication(user, String(req.query.applicationId || ''), String(req.query.carrierId || ''))));
    }
    if (action === 'staff-read-current' && req.method === 'GET') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await attachCarrierApplicationProfile(await readCurrentStaffApplication(user, String(req.query.driverId || ''), String(req.query.carrierId || ''))));
    }
    if (action === 'staff-save' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await attachCarrierApplicationProfile(await saveStaffApplication(user, String(req.body.applicationId || ''), String(req.body.carrierId || ''), Number(req.body.expectedRevision), req.body.payload, String(req.body.source || 'STAFF_REVIEW'))));
    }
    if (action === 'invite-create' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await createApplicantInvitationCorrection02(user, String(req.body.applicationId || ''), String(req.body.carrierId || ''), Number(req.body.expiresHours || 72)));
    }
    if (action === 'invite-reissue' && req.method === 'POST') {
      const user = await verifyFirebaseAuthorization(req.headers?.authorization);
      return res.status(200).json(await reissueApplicantAccessCorrection02(user, String(req.body.applicationId || ''), String(req.body.carrierId || ''), Number(req.body.expiresHours || 72)));
    }
    if (action === 'applicant-exchange' && req.method === 'POST') {
      const result = await exchangeApplicantInvitation(String(req.body.token || ''));
      const maxAge = Math.floor((new Date(result.sessionExpiresAt).getTime() - Date.now()) / 1000);
      res.setHeader('Set-Cookie', applicantCookie(result.session, maxAge));
      return res.status(200).json({ applicationId: result.applicationId, driverId: result.driverId, sessionExpiresAt: result.sessionExpiresAt });
    }
    if (action === 'applicant-read' && req.method === 'GET') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await attachCarrierApplicationProfile(await readApplicantApplication(session)));
    }
    if (action === 'applicant-save' && req.method === 'POST') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await attachCarrierApplicationProfile(await saveApplicantApplication(session, Number(req.body.expectedRevision), req.body.payload)));
    }
    if (action === 'applicant-protected-ssn' && req.method === 'POST') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await captureApplicantProtectedSsn(session, req.body.ssn));
    }
    if (action === 'applicant-submit' && req.method === 'POST') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await attachCarrierApplicationProfile(await submitApplicantApplication(session, Number(req.body.expectedRevision), req.body.payload)));
    }
    if (action === 'applicant-offer-read' && req.method === 'GET') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await readApplicantConditionalOffer(session));
    }
    if (action === 'applicant-offer-respond' && req.method === 'POST') {
      const session = parseCookies(req.headers?.cookie).scv_app_session || '';
      return res.status(200).json(await respondApplicantConditionalOffer(session, String(req.body.offerId || ''), req.body.response, req.body.candidateName));
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Unsupported application action', requestId: runtime.requestId });
  } catch (error: any) {
    const controlled = toPublicRuntimeError('Application', runtime, error, 'Application transaction failed');
    return res.status(controlled.status).json(controlled.body);
  }
}
