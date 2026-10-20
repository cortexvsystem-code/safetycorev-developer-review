import { verifyFirebaseAuthorization } from './firebaseToken.js';
import { beginRuntimeRequest, toPublicRuntimeError } from './runtimeCorrelation.js';
import {
  beginRecruiterReview, commitHire, createCommunicationRequest, createConditionalOffer, ensureHiringCycle,
  initializeScreening, listHiringCommand, readHiringWorkspace, recordSafetyDecision,
  returnApplicationForCorrection, sendToSafety, transitionHiringStage, updateApplicationReviewIssue, updateHirePrerequisite, updateScreeningItem, recordHiringComplianceEvidence, authorizeDispatchRelease,
} from './hiringTransaction.js';

export async function handleHiringRequest(req: any, res: any) {
  const runtime = beginRuntimeRequest(req, res);
  try {
    const action = String(req.query?.action || req.body?.action || '');
    const user = await verifyFirebaseAuthorization(req.headers?.authorization);
    if (action === 'ensure' && req.method === 'POST') return res.status(200).json({ hiringCycleId: await ensureHiringCycle(user, String(req.body.carrierId || ''), String(req.body.applicationId || '')) });
    if (action === 'workspace' && req.method === 'GET') return res.status(200).json(await readHiringWorkspace(user, String(req.query.carrierId || ''), String(req.query.driverId || ''), String(req.query.applicationId || '')));
    if (action === 'command-list' && req.method === 'GET') return res.status(200).json(await listHiringCommand(user, String(req.query.carrierId || ''), Number(req.query.page || 1), Number(req.query.pageSize || 100)));
    if (action === 'transition' && req.method === 'POST') return res.status(200).json(await transitionHiringStage(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), Number(req.body.expectedVersion), String(req.body.toStage || ''), String(req.body.reason || '')));
    if (action === 'recruiter-review-begin' && req.method === 'POST') return res.status(200).json(await beginRecruiterReview(user, String(req.body.carrierId || ''), String(req.body.applicationId || '')));
    if (action === 'return-correction' && req.method === 'POST') return res.status(200).json(await returnApplicationForCorrection(user, String(req.body.carrierId || ''), String(req.body.applicationId || ''), req.body.issues));
    if (action === 'review-issue-update' && req.method === 'POST') return res.status(200).json(await updateApplicationReviewIssue(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), String(req.body.applicationId || ''), String(req.body.issueId || ''), Number(req.body.reviewedRevision), String(req.body.status || ''), String(req.body.detail || '')));
    if (action === 'screening-init' && req.method === 'POST') return res.status(200).json(await initializeScreening(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || '')));
    if (action === 'screening-update' && req.method === 'POST') return res.status(200).json(await updateScreeningItem(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), String(req.body.itemId || ''), String(req.body.status || ''), req.body.sourceReference, req.body.evidenceReference));
    if (action === 'send-safety' && req.method === 'POST') return res.status(200).json(await sendToSafety(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || '')));
    if (action === 'safety-decision' && req.method === 'POST') return res.status(200).json(await recordSafetyDecision(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), req.body));
    if (action === 'offer-create' && req.method === 'POST') return res.status(200).json(await createConditionalOffer(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), req.body));
    if (action === 'prerequisite-update' && req.method === 'POST') return res.status(200).json(await updateHirePrerequisite(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), String(req.body.itemId || ''), req.body));
    if (action === 'evidence-record' && req.method === 'POST') return res.status(200).json(await recordHiringComplianceEvidence(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), req.body));
    if (action === 'dispatch-release' && req.method === 'POST') return res.status(200).json(await authorizeDispatchRelease(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || '')));
    if (action === 'commit-hire' && req.method === 'POST') return res.status(200).json(await commitHire(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), req.body));
    if (action === 'communication-request' && req.method === 'POST') return res.status(200).json(await createCommunicationRequest(user, String(req.body.carrierId || ''), String(req.body.hiringCycleId || ''), req.body));
    return res.status(405).json({ error: 'Unsupported hiring action', requestId: runtime.requestId });
  } catch (error: any) {
    const controlled = toPublicRuntimeError('Hiring', runtime, error, 'Hiring transaction failed');
    return res.status(controlled.status).json(controlled.body);
  }
}
