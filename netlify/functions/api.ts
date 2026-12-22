process.env.SERVERLESS = 'true';

import {
  handleHealthCheck,
  handleGetPublicSettings,
  handleUpdatePlatformSettings,
  handleGetAgencySettings,
  handleUpdateAgencySettings,
  handleGetPublicPlans,
  handleUpdatePlanSettings,
  handleAuthSync,
  handleDeleteOwnAccount,
  handleGetInvites,
  handleCreateInvite,
  handleRevokeInvite,
  handleGetInvite,
  handleAcceptInvite,
  handleCreateInviteRequest,
  handleCreateAuditLog,
  handleGetInviteRequests,
  handleApproveInviteRequest,
  handleDeclineInviteRequest,
  handleUpdateUserPlan,
  handleUpdateUserRole,
  handleAdminUserAction,
  handleGetUserTeams,
  handleSwitchTeam,
  handleCreateTeam,
  handleRenameTeam,
  handleDeleteTeam,
  handleGetTeam,
  handleCreateTeamInvite,
  handleAcceptTeamInvite,
  handleDeclineTeamInvite,
  handleRevokeTeamInvite,
  handleRemoveTeamMember,
  handleTransferOwnership,
  handleLeaveTeam,
  handleAdminGetOrganizations,
  handleAdminUpdateOrgSeatLimit,
  handleAdminRemoveOrgMember,
  handleAdminRecalculateOrgUsage,
  handleAdminRecalculateAllUsage,
  authorizeBrandRulesOwner,
  MAX_BRAND_DOC_BYTES,
  BRAND_FILE_TOO_LARGE_MSG,
  handleSummarizeBrandRules,
  handleSaveBrandRules,
  handleRemoveBrandRules,
  handleGeminiGenerate,
  getCorsHeaders,
} from '../../server';

export default async (req: Request): Promise<Response> => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  // Handle CORS Preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  const url = new URL(req.url);
  let pathname = url.pathname;

  // Normalize path if routed via /.netlify/functions/api
  if (pathname.startsWith('/.netlify/functions/api')) {
    pathname = pathname.replace('/.netlify/functions/api', '/api');
  }
  // Remove trailing slashes
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }

  const authHeader = req.headers.get('authorization') ?? undefined;
  const method = req.method.toUpperCase();

  try {
    // 1. Health check
    if (method === 'GET' && pathname === '/api/health') {
      const result = await handleHealthCheck();
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 1b. Public platform settings
    if (method === 'GET' && pathname === '/api/settings') {
      const result = await handleGetPublicSettings();
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 1c. Super admin update platform settings
    if (method === 'POST' && pathname === '/api/admin/settings') {
      const body = await req.json().catch(() => ({}));
      const result = await handleUpdatePlatformSettings(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 1c-2. Super admin get & update agency settings (House Style Guide)
    if (method === 'GET' && pathname === '/api/admin/agency-settings') {
      const result = await handleGetAgencySettings(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/admin/agency-settings') {
      const body = await req.json().catch(() => ({}));
      const result = await handleUpdateAgencySettings(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 1d. Public dynamic plan limits & pricing
    if (method === 'GET' && pathname === '/api/plans') {
      const result = await handleGetPublicPlans();
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 1e. Super admin update dynamic plan limits & pricing
    if (method === 'POST' && pathname === '/api/admin/plans') {
      const body = await req.json().catch(() => ({}));
      const result = await handleUpdatePlanSettings(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 2. Auth sync
    if (method === 'POST' && pathname === '/api/auth/sync') {
      const result = await handleAuthSync(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 2b. Self-service account deletion
    if (method === 'POST' && pathname === '/api/account/delete') {
      const result = await handleDeleteOwnAccount(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 3. List invites (super admins only)
    if (method === 'GET' && pathname === '/api/invites') {
      const result = await handleGetInvites(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 4. Create invite (super admins only)
    if (method === 'POST' && pathname === '/api/invites') {
      const body = await req.json().catch(() => ({}));
      const result = await handleCreateInvite(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 5. Revoke invite: /api/invites/:id/revoke
    const revokeMatch = pathname.match(/^\/api\/invites\/([^/]+)\/revoke$/);
    if (method === 'POST' && revokeMatch) {
      const inviteId = decodeURIComponent(revokeMatch[1]);
      const result = await handleRevokeInvite(authHeader, inviteId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 6. Accept invite: /api/invites/:id/accept
    const acceptMatch = pathname.match(/^\/api\/invites\/([^/]+)\/accept$/);
    if (method === 'POST' && acceptMatch) {
      const inviteId = decodeURIComponent(acceptMatch[1]);
      const result = await handleAcceptInvite(authHeader, inviteId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 7. Get single invite: /api/invites/:id
    const getInviteMatch = pathname.match(/^\/api\/invites\/([^/]+)$/);
    if (method === 'GET' && getInviteMatch) {
      const inviteId = decodeURIComponent(getInviteMatch[1]);
      const result = await handleGetInvite(inviteId, authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 7b. Landing page invite requests: /api/invite-requests
    if (method === 'POST' && pathname === '/api/invite-requests') {
      const body = await req.json().catch(() => ({}));
      const clientIp = req.headers.get('x-nf-client-connection-ip')?.trim() || 'unknown';
      const result = await handleCreateInviteRequest(body, clientIp);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 7c. Server-only audit log endpoint: /api/audit
    if (method === 'POST' && pathname === '/api/audit') {
      const body = await req.json().catch(() => ({}));
      const result = await handleCreateAuditLog(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'GET' && pathname === '/api/invite-requests') {
      const result = await handleGetInviteRequests(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const approveReqMatch = pathname.match(/^\/api\/invite-requests\/([^/]+)\/approve$/);
    if (method === 'POST' && approveReqMatch) {
      const requestId = decodeURIComponent(approveReqMatch[1]);
      const result = await handleApproveInviteRequest(authHeader, requestId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const declineReqMatch = pathname.match(/^\/api\/invite-requests\/([^/]+)\/decline$/);
    if (method === 'POST' && declineReqMatch) {
      const requestId = decodeURIComponent(declineReqMatch[1]);
      const result = await handleDeclineInviteRequest(authHeader, requestId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 8. Super admin update user plan: /api/admin/users/:userId/plan
    const userPlanMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/plan$/);
    if (method === 'POST' && userPlanMatch) {
      const userId = decodeURIComponent(userPlanMatch[1]);
      const body = await req.json().catch(() => ({}));
      const result = await handleUpdateUserPlan(authHeader, userId, body?.planId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9. Super admin update user role: /api/admin/users/:userId/role
    const userRoleMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
    if (method === 'POST' && userRoleMatch) {
      const userId = decodeURIComponent(userRoleMatch[1]);
      const body = await req.json().catch(() => ({}));
      const result = await handleUpdateUserRole(authHeader, userId, body?.role);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9b. Super admin privileged user action: /api/admin/users/:userId/action
    const userActionMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/action$/);
    if (method === 'POST' && userActionMatch) {
      const userId = decodeURIComponent(userActionMatch[1]);
      const body = await req.json().catch(() => ({}));
      const result = await handleAdminUserAction(authHeader, userId, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9c. Multi-team management endpoints
    if (method === 'GET' && pathname === '/api/teams') {
      const result = await handleGetUserTeams(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/team/switch') {
      const body = await req.json().catch(() => ({}));
      const result = await handleSwitchTeam(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/team/create') {
      const body = await req.json().catch(() => ({}));
      const result = await handleCreateTeam(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/team/rename') {
      const body = await req.json().catch(() => ({}));
      const result = await handleRenameTeam(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/team/delete') {
      const body = await req.json().catch(() => ({}));
      const result = await handleDeleteTeam(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Team management: GET /api/team
    if (method === 'GET' && pathname === '/api/team') {
      const orgIdParam = url.searchParams.get('organizationId') ?? undefined;
      const result = await handleGetTeam(authHeader, orgIdParam);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9d. Create team invite: POST /api/team/invites
    if (method === 'POST' && pathname === '/api/team/invites') {
      const body = await req.json().catch(() => ({}));
      const result = await handleCreateTeamInvite(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Accept team invite: POST /api/team/invites/:inviteId/accept
    const acceptTeamInviteMatch = pathname.match(/^\/api\/team\/invites\/([^/]+)\/accept$/);
    if (method === 'POST' && acceptTeamInviteMatch) {
      const inviteId = decodeURIComponent(acceptTeamInviteMatch[1]);
      const result = await handleAcceptTeamInvite(authHeader, inviteId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Decline team invite: POST /api/team/invites/:inviteId/decline
    const declineTeamInviteMatch = pathname.match(/^\/api\/team\/invites\/([^/]+)\/decline$/);
    if (method === 'POST' && declineTeamInviteMatch) {
      const inviteId = decodeURIComponent(declineTeamInviteMatch[1]);
      const result = await handleDeclineTeamInvite(authHeader, inviteId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9e. Revoke team invite: POST /api/team/invites/:inviteId/revoke
    const revokeTeamInviteMatch = pathname.match(/^\/api\/team\/invites\/([^/]+)\/revoke$/);
    if (method === 'POST' && revokeTeamInviteMatch) {
      const inviteId = decodeURIComponent(revokeTeamInviteMatch[1]);
      const body = await req.json().catch(() => ({}));
      const orgIdParam = typeof body?.organizationId === 'string' ? body.organizationId : undefined;
      const result = await handleRevokeTeamInvite(authHeader, inviteId, orgIdParam);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9f. Remove team member: POST /api/team/members/:memberId/remove
    const removeTeamMemberMatch = pathname.match(/^\/api\/team\/members\/([^/]+)\/remove$/);
    if (method === 'POST' && removeTeamMemberMatch) {
      const memberId = decodeURIComponent(removeTeamMemberMatch[1]);
      const body = await req.json().catch(() => ({}));
      const orgIdParam = typeof body?.organizationId === 'string' ? body.organizationId : undefined;
      const result = await handleRemoveTeamMember(authHeader, memberId, orgIdParam);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9g. Transfer ownership: POST /api/team/transfer-ownership
    if (method === 'POST' && pathname === '/api/team/transfer-ownership') {
      const body = await req.json().catch(() => ({}));
      const result = await handleTransferOwnership(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9h. Leave team: POST /api/team/leave
    if (method === 'POST' && pathname === '/api/team/leave') {
      const body = await req.json().catch(() => ({}));
      const result = await handleLeaveTeam(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9i. Super admin list organizations: GET /api/admin/organizations
    if (method === 'GET' && pathname === '/api/admin/organizations') {
      const result = await handleAdminGetOrganizations(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9i-2. Super admin recalculate usage for all organizations: POST /api/admin/organizations/recalculate-usage
    if (method === 'POST' && pathname === '/api/admin/organizations/recalculate-usage') {
      const result = await handleAdminRecalculateAllUsage(authHeader);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9i-3. Super admin recalculate usage for a single organization: POST /api/admin/organizations/:orgId/recalculate-usage
    const orgRecalcMatch = pathname.match(/^\/api\/admin\/organizations\/([^/]+)\/recalculate-usage$/);
    if (method === 'POST' && orgRecalcMatch) {
      const orgId = decodeURIComponent(orgRecalcMatch[1]);
      const result = await handleAdminRecalculateOrgUsage(authHeader, orgId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9j. Super admin update org seat limit: POST /api/admin/organizations/:orgId/seat-limit
    const orgSeatLimitMatch = pathname.match(/^\/api\/admin\/organizations\/([^/]+)\/seat-limit$/);
    if (method === 'POST' && orgSeatLimitMatch) {
      const orgId = decodeURIComponent(orgSeatLimitMatch[1]);
      const body = await req.json().catch(() => ({}));
      const result = await handleAdminUpdateOrgSeatLimit(authHeader, orgId, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9k. Super admin remove org member: POST /api/admin/organizations/:orgId/members/:memberId/remove
    const adminRemoveOrgMemberMatch = pathname.match(/^\/api\/admin\/organizations\/([^/]+)\/members\/([^/]+)\/remove$/);
    if (method === 'POST' && adminRemoveOrgMemberMatch) {
      const orgId = decodeURIComponent(adminRemoveOrgMemberMatch[1]);
      const memberId = decodeURIComponent(adminRemoveOrgMemberMatch[2]);
      const result = await handleAdminRemoveOrgMember(authHeader, orgId, memberId);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 9l. Workspace Brand Guidelines & Talking Points (owner-only, no generation credit used)
    if (method === 'POST' && pathname === '/api/brand-rules/summarize') {
      // Verify Firebase ID token and team ownership BEFORE reading/parsing the upload body
      let authCtx;
      try {
        const requestedOrgId = url.searchParams.get('organizationId')?.trim() || undefined;
        authCtx = await authorizeBrandRulesOwner(authHeader, requestedOrgId);
      } catch (authErr: any) {
        const status =
          typeof authErr?.status === 'number'
            ? authErr.status
            : authErr?.code === 'auth/id-token-expired'
            ? 401
            : 401;
        const message =
          status === 401 && !authErr?.message
            ? 'Unauthorized: Please sign in again.'
            : authErr?.message || 'Unauthorized: Please sign in again.';
        return new Response(JSON.stringify({ error: message }), {
          status,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      try {
        const formData = await req.formData();
        const readOptionalFile = async (fieldName: string) => {
          const entry = formData.get(fieldName);
          if (!entry || typeof entry === 'string') return null;
          if (entry.size > MAX_BRAND_DOC_BYTES) {
            throw new Error(BRAND_FILE_TOO_LARGE_MSG);
          }
          const ab = await entry.arrayBuffer();
          return {
            fileName: entry.name || fieldName,
            mimeType: entry.type || '',
            buffer: Buffer.from(ab),
          };
        };

        const allFileEntries = Array.from(formData.entries()).filter(
          ([, v]) => typeof v !== 'string'
        );
        if (allFileEntries.length > 2) {
          return new Response(
            JSON.stringify({ error: 'You can upload up to 2 files ("Brand guidelines" and "Talking points").' }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }
        const unexpectedField = allFileEntries.find(
          ([k]) => k !== 'guidelinesFile' && k !== 'talkingPointsFile'
        );
        if (unexpectedField) {
          return new Response(
            JSON.stringify({ error: 'Unexpected file field. Upload files as "Brand guidelines" or "Talking points".' }),
            { status: 400, headers: { 'Content-Type': 'application/json', ...corsHeaders } }
          );
        }

        const guidelinesFile = await readOptionalFile('guidelinesFile');
        const talkingPointsFile = await readOptionalFile('talkingPointsFile');
        const orgIdVal = formData.get('organizationId');
        const guidelinesTextVal = formData.get('guidelinesText');
        const talkingPointsTextVal = formData.get('talkingPointsText');
        const replaceVal = formData.get('replaceExisting');

        const result = await handleSummarizeBrandRules(
          authHeader,
          {
            organizationId: typeof orgIdVal === 'string' ? orgIdVal.trim() : undefined,
            guidelinesFile,
            talkingPointsFile,
            guidelinesText: typeof guidelinesTextVal === 'string' ? guidelinesTextVal : undefined,
            talkingPointsText: typeof talkingPointsTextVal === 'string' ? talkingPointsTextVal : undefined,
            replaceExisting: typeof replaceVal === 'string' && replaceVal === 'true',
          },
          authCtx
        );
        return new Response(JSON.stringify(result.data), {
          status: result.status,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      } catch (uploadErr: any) {
        const msg = uploadErr?.message || 'Unable to process brand guidelines upload.';
        const status = msg === BRAND_FILE_TOO_LARGE_MSG ? 413 : 400;
        return new Response(JSON.stringify({ error: msg }), {
          status,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
    }

    if (method === 'POST' && pathname === '/api/brand-rules/save') {
      const body = await req.json().catch(() => ({}));
      const result = await handleSaveBrandRules(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    if (method === 'POST' && pathname === '/api/brand-rules/remove') {
      const body = await req.json().catch(() => ({}));
      const result = await handleRemoveBrandRules(authHeader, body);
      return new Response(JSON.stringify(result.data), {
        status: result.status,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // 10. Gemini generate: /api/gemini/generate
    if (method === 'POST' && pathname === '/api/gemini/generate') {
      try {
        const body = await req.json().catch(() => ({}));
        const result = await handleGeminiGenerate(authHeader, body);

        if (result.errorStatus) {
          return new Response(JSON.stringify(result.errorData), {
            status: result.errorStatus,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
          });
        }

        return new Response(result.stream, {
          status: 200,
          headers: {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'X-Accel-Buffering': 'no',
            ...corsHeaders,
          },
        });
      } catch (genErr: any) {
        console.error('[Netlify Gemini Route Error]:', genErr?.stack || genErr?.message || genErr);
        return new Response(
          JSON.stringify({ error: 'Something went wrong. No credit was used. Please try again.' }),
          {
            status: 500,
            headers: { 'Content-Type': 'application/json', ...corsHeaders },
          }
        );
      }
    }

    return new Response(JSON.stringify({ error: `Not found: ${method} ${pathname}` }), {
      status: 404,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err: any) {
    console.error('[Netlify API Error]:', err);
    return new Response(JSON.stringify({ error: 'Something went wrong. Please try again.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
};
