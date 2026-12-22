/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  User,
  Organization,
  Invoice,
  PlatformSettings,
  TeamSummary,
  TeamInvite,
} from './types';
import { authService } from './services/authService';
import { dataService } from './services/dataService';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { MarketingStudio } from './components/MarketingStudio';
import { LibraryView } from './components/LibraryView';
import { HistoryView } from './components/HistoryView';
import { AccountBillingView } from './components/AccountBillingView';
import { AdminPanel } from './components/AdminPanel';
import { OrganizationProfileForm } from './components/OrganizationProfileForm';
import { UpgradeModal } from './components/UpgradeModal';
import { ReceiptModal } from './components/ReceiptModal';
import { StrategyCallModal } from './components/StrategyCallModal';
import { InviteAcceptView } from './components/InviteAcceptView';
import { LandingPage } from './components/LandingPage';
import {
  AppView,
  AccountTabKey,
  AdminTabKey,
  normalizePathname,
  parseAppRoute,
  buildAppPath,
} from './utils/routing';

export default function App() {
  const validToolIds = useMemo(
    () => new Set(dataService.getTools().map((t) => t.id)),
    []
  );
  const navKeyRef = useRef(2);
  const currentUserRef = useRef<User | null>(null);

  const initialRoute = useMemo(() => {
    if (typeof window === 'undefined') {
      return { kind: 'root' as const };
    }
    return parseAppRoute(window.location.pathname, validToolIds, window.location.search);
  }, [validToolIds]);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(() =>
    dataService.getCachedOrganization()
  );
  const [teams, setTeams] = useState<TeamSummary[]>(() => dataService.getCachedTeams());
  const [pendingTeamInvites, setPendingTeamInvites] = useState<TeamInvite[]>(() =>
    dataService.getCachedPendingTeamInvites()
  );
  const [activeView, setActiveView] = useState<AppView>(() =>
    initialRoute.kind === 'app' ? initialRoute.view : 'tools'
  );
  const [selectedToolId, setSelectedToolId] = useState<string | null>(() =>
    initialRoute.kind === 'app' && initialRoute.view === 'tools' ? initialRoute.toolId ?? null : null
  );
  const [selectedLibraryItemId, setSelectedLibraryItemId] = useState<string | null>(() =>
    initialRoute.kind === 'app' && initialRoute.view === 'library'
      ? initialRoute.libraryItemId ?? null
      : null
  );
  const [accountTabRequest, setAccountTabRequest] = useState<
    { tab: AccountTabKey; edit?: boolean; key: number } | undefined
  >(() =>
    initialRoute.kind === 'app' && initialRoute.view === 'account' && initialRoute.accountTab
      ? { tab: initialRoute.accountTab, key: 1 }
      : undefined
  );
  const [adminTabRequest, setAdminTabRequest] = useState<
    { tab: AdminTabKey; key: number } | undefined
  >(() =>
    initialRoute.kind === 'app' && initialRoute.view === 'admin' && initialRoute.adminTab
      ? { tab: initialRoute.adminTab, key: 1 }
      : undefined
  );
  const [pendingToolLaunch, setPendingToolLaunch] = useState<{
    toolId: string;
    inputs: Record<string, string>;
    key: number;
  } | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() =>
    dataService.getPlatformSettings()
  );

  // Invite link routing
  const [currentInviteId, setCurrentInviteId] = useState<string | null>(() =>
    initialRoute.kind === 'invite' ? initialRoute.inviteId : null
  );

  // Modals state
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<'limit_reached' | 'upgrade_click' | 'feature_locked'>('upgrade_click');
  const [activeReceipt, setActiveReceipt] = useState<Invoice | null>(null);
  const [strategyModalOpen, setStrategyModalOpen] = useState(false);

  // Completed tools count tracker
  const [completedToolsCount, setCompletedToolsCount] = useState<number>(() => {
    return Number(localStorage.getItem('mla_completed_tools_count') || 0);
  });

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const applyParsedRouteForUser = useCallback(
    (
      user: User,
      rawPathname: string,
      rawSearch: string,
      options?: { updateHistory?: 'push' | 'replace' | 'none' }
    ) => {
      const updateHistory = options?.updateHistory ?? 'replace';
      const parsed = parseAppRoute(rawPathname, validToolIds, rawSearch);

      if (parsed.kind === 'invite') {
        setCurrentInviteId(parsed.inviteId);
        return parsed;
      }

      setCurrentInviteId(null);

      let nextView: AppView = 'tools';
      let nextToolId: string | null = null;
      let nextLibraryItemId: string | null = null;
      let nextAccountTab: AccountTabKey | undefined;
      let nextAdminTab: AdminTabKey | undefined;

      if (parsed.kind === 'app') {
        if (parsed.view === 'admin' && user.role !== 'super_admin') {
          nextView = 'tools';
          nextToolId = null;
        } else {
          nextView = parsed.view;
          nextToolId = parsed.view === 'tools' ? parsed.toolId ?? null : null;
          nextLibraryItemId = parsed.view === 'library' ? parsed.libraryItemId ?? null : null;
          nextAccountTab = parsed.accountTab;
          nextAdminTab = parsed.adminTab;
        }
      }

      setActiveView(nextView);
      setSelectedToolId(nextToolId);
      setSelectedLibraryItemId(nextLibraryItemId);
      setOnboardingOpen(false);

      if (nextView === 'account') {
        const nextKey = navKeyRef.current++;
        setAccountTabRequest({ tab: nextAccountTab || 'plan', key: nextKey });
      }
      if (nextView === 'admin') {
        const nextKey = navKeyRef.current++;
        setAdminTabRequest({ tab: nextAdminTab || 'dashboard', key: nextKey });
      }

      if (typeof window !== 'undefined' && updateHistory !== 'none') {
        const currentNormalized = normalizePathname(window.location.pathname);
        // Preserve /account or /admin without forcing default subtab when already at base path without search params
        const targetPath =
          nextView === 'account' &&
          nextAccountTab === 'plan' &&
          currentNormalized === '/account' &&
          !window.location.search
            ? '/account'
            : nextView === 'admin' &&
              nextAdminTab === 'dashboard' &&
              currentNormalized === '/admin' &&
              !window.location.search
            ? '/admin'
            : buildAppPath({
                view: nextView,
                toolId: nextToolId,
                libraryItemId: nextLibraryItemId,
                accountTab: nextView === 'account' && nextAccountTab && nextAccountTab !== 'plan' ? nextAccountTab : nextAccountTab === 'plan' && currentNormalized === '/account/plan' ? 'plan' : undefined,
                adminTab: nextView === 'admin' && nextAdminTab && nextAdminTab !== 'dashboard' ? nextAdminTab : nextAdminTab === 'dashboard' && currentNormalized === '/admin/dashboard' ? 'dashboard' : undefined,
              });

        if (currentNormalized !== targetPath || window.location.search) {
          const nextUrl = `${targetPath}${window.location.hash || ''}`;
          if (updateHistory === 'push') {
            window.history.pushState({}, '', nextUrl);
          } else {
            window.history.replaceState({}, '', nextUrl);
          }
        }
      }

      return parsed;
    },
    [validToolIds]
  );

  const navigateTo = useCallback(
    (
      target: {
        view: AppView;
        toolId?: string | null;
        libraryItemId?: string | null;
        accountTab?: AccountTabKey;
        accountEdit?: boolean;
        adminTab?: AdminTabKey;
      },
      options?: { replace?: boolean; skipHistory?: boolean }
    ) => {
      const user = currentUserRef.current;
      let nextView = target.view;
      let nextToolId = nextView === 'tools' ? target.toolId ?? null : null;
      const nextLibraryItemId = nextView === 'library' ? target.libraryItemId ?? null : null;
      if (nextView === 'admin' && user && user.role !== 'super_admin') {
        nextView = 'tools';
        nextToolId = null;
      }

      setCurrentInviteId(null);
      setOnboardingOpen(false);
      setActiveView(nextView);
      setSelectedToolId(nextToolId);
      setSelectedLibraryItemId(nextLibraryItemId);

      if (nextView === 'account') {
        const tab = target.accountTab || 'plan';
        const nextKey = navKeyRef.current++;
        setAccountTabRequest({ tab, edit: target.accountEdit, key: nextKey });
      } else if (nextView === 'admin') {
        const tab = target.adminTab || 'dashboard';
        const nextKey = navKeyRef.current++;
        setAdminTabRequest({ tab, key: nextKey });
      }

      if (typeof window !== 'undefined' && !options?.skipHistory) {
        const targetPath = buildAppPath({
          view: nextView,
          toolId: nextToolId,
          libraryItemId: nextLibraryItemId,
          accountTab: nextView === 'account' ? target.accountTab : undefined,
          adminTab: nextView === 'admin' ? target.adminTab : undefined,
        });
        const currentNormalized = normalizePathname(window.location.pathname);
        if (currentNormalized !== targetPath || window.location.search) {
          if (options?.replace) {
            window.history.replaceState({}, '', targetPath);
          } else {
            window.history.pushState({}, '', targetPath);
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    const handlePopState = () => {
      const path = window.location.pathname;
      const search = window.location.search;
      const parsed = parseAppRoute(path, validToolIds, search);

      if (parsed.kind === 'invite') {
        setCurrentInviteId(parsed.inviteId);
        return;
      }

      setCurrentInviteId(null);

      const user = currentUserRef.current;
      if (!user) {
        return;
      }

      applyParsedRouteForUser(user, path, search, { updateHistory: 'replace' });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [validToolIds, applyParsedRouteForUser]);

  useEffect(() => {
    dataService.fetchPlatformSettings().then(setPlatformSettings);
    dataService.fetchPlansConfig().catch(() => {});

    const unsubscribe = authService.onAuthChange((user) => {
      setCurrentUser(user);
      currentUserRef.current = user;
      setPlatformSettings(dataService.getPlatformSettings());
      setTeams(dataService.getCachedTeams());
      setPendingTeamInvites(dataService.getCachedPendingTeamInvites());

      if (user) {
        const cachedOrg = dataService.getCachedOrganization();
        const activeOrg =
          cachedOrg && (!user.organizationId || cachedOrg.id === user.organizationId) ? cachedOrg : null;

        if (activeOrg) {
          setCurrentOrganization(activeOrg);
        } else if (user.organizationId) {
          dataService
            .getOrganization(user.organizationId)
            .then((org) => {
              if (org) setCurrentOrganization(org);
            })
            .catch(() => {});
        }

        dataService
          .fetchTeams()
          .then((res) => {
            setTeams(res.teams || []);
            setPendingTeamInvites(res.pendingInvites || []);
          })
          .catch(() => {});

        const parsed =
          typeof window !== 'undefined'
            ? applyParsedRouteForUser(user, window.location.pathname, window.location.search, {
                updateHistory: 'replace',
              })
            : { kind: 'root' as const };

        const isOwnerOfActiveOrg = activeOrg ? activeOrg.ownerId === user.id : user.orgRole !== 'member';
        const isPersonalWorkspace = !user.organizationId || user.organizationId === `org_${user.id}`;
        const shouldAllowOnboarding =
          parsed.kind === 'root' ||
          parsed.kind === 'unknown' ||
          (parsed.kind === 'app' && parsed.view === 'tools' && !parsed.toolId);

        if (!user.organizationProfile && isOwnerOfActiveOrg && isPersonalWorkspace && shouldAllowOnboarding) {
          setOnboardingOpen(true);
        }
      } else {
        setCurrentOrganization(null);
        setTeams([]);
        setPendingTeamInvites([]);
      }
    });

    return () => unsubscribe();
  }, [applyParsedRouteForUser]);

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setSignInError(null);
      const user = await authService.signIn();
      setCurrentUser(user);
      currentUserRef.current = user;
      const cachedOrg = dataService.getCachedOrganization();
      if (cachedOrg) {
        setCurrentOrganization(cachedOrg);
      }
      setTeams(dataService.getCachedTeams());
      setPendingTeamInvites(dataService.getCachedPendingTeamInvites());

      const parsed =
        typeof window !== 'undefined'
          ? applyParsedRouteForUser(user, window.location.pathname, window.location.search, {
              updateHistory: 'replace',
            })
          : { kind: 'root' as const };

      const isOwnerOfActiveOrg = cachedOrg ? cachedOrg.ownerId === user.id : user.orgRole !== 'member';
      const isPersonalWorkspace = !user.organizationId || user.organizationId === `org_${user.id}`;
      const shouldAllowOnboarding =
        parsed.kind === 'root' ||
        parsed.kind === 'unknown' ||
        (parsed.kind === 'app' && parsed.view === 'tools' && !parsed.toolId);

      if (!user.organizationProfile && isOwnerOfActiveOrg && isPersonalWorkspace && shouldAllowOnboarding) {
        setOnboardingOpen(true);
      }
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        console.error('Sign-in error:', err);
        if (err?.code === 'auth/unauthorized-domain') {
          setSignInError(
            `This domain (${window.location.hostname}) is not authorized for Google Sign-In. Add it in Firebase Console → Authentication → Settings → Authorized domains.`
          );
        } else {
          setSignInError(err?.message || 'Authentication failed. Please try again.');
        }
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSwitchTeam = async (organizationId: string) => {
    const res = await dataService.switchTeam(organizationId);
    setCurrentUser(res.user);
    setCurrentOrganization(res.organization);
    setTeams(res.teams);
    setPendingTeamInvites(res.pendingTeamInvites);
  };

  const handleCreateTeam = async (name: string, switchActive = true) => {
    const res = await dataService.createTeam(name, switchActive);
    setCurrentUser(res.user);
    if (switchActive) {
      setCurrentOrganization(res.organization);
    }
    setTeams(res.teams);
    setPendingTeamInvites(res.pendingTeamInvites);
  };

  const handleAcceptTeamInvite = async (inviteId: string) => {
    const res = await dataService.acceptTeamInvite(inviteId);
    setCurrentUser(res.user);
    setTeams(res.teams);
    setPendingTeamInvites(res.pendingTeamInvites);
  };

  const handleDeclineTeamInvite = async (inviteId: string) => {
    const res = await dataService.declineTeamInvite(inviteId);
    setTeams(res.teams);
    setPendingTeamInvites(res.pendingTeamInvites);
  };

  const handleOpenManageTeams = () => {
    navigateTo({ view: 'account', accountTab: 'teams' });
  };

  const handleToolCompleted = () => {
    const nextCount = completedToolsCount + 1;
    setCompletedToolsCount(nextCount);
    localStorage.setItem('mla_completed_tools_count', String(nextCount));

    // One-time prompt offering free 30-minute strategy call after 3 tools
    const hasSeenStrategyModal = localStorage.getItem('mla_seen_strategy_modal');
    if (nextCount >= 3 && !hasSeenStrategyModal) {
      localStorage.setItem('mla_seen_strategy_modal', 'true');
      setTimeout(() => {
        setStrategyModalOpen(true);
      }, 1200);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-rose-500 selection:text-white">
      {/* Header */}
      <Header
        currentUser={currentUser}
        currentOrganization={currentOrganization}
        teams={teams}
        pendingTeamInvites={pendingTeamInvites}
        inviteOnlyMode={platformSettings.inviteOnlyMode}
        activeView={activeView}
        onChangeView={(view) => {
          navigateTo({ view, toolId: view === 'tools' ? null : undefined });
        }}
        onOpenSignIn={handleGoogleSignIn}
        onOpenUpgrade={() => {
          if (platformSettings.inviteOnlyMode) return;
          setUpgradeReason('upgrade_click');
          setUpgradeModalOpen(true);
        }}
        onSwitchTeam={handleSwitchTeam}
        onCreateTeam={(name) => handleCreateTeam(name, true)}
        onAcceptTeamInvite={handleAcceptTeamInvite}
        onDeclineTeamInvite={handleDeclineTeamInvite}
        onOpenManageTeams={handleOpenManageTeams}
        onOpenAccountTab={(tab) => {
          navigateTo({ view: 'account', accountTab: tab });
        }}
      />

      {/* Main Content Area */}
      {currentInviteId ? (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <InviteAcceptView
            inviteId={currentInviteId}
            currentUser={currentUser}
            onSignedIn={(user) => {
              setCurrentUser(user);
              currentUserRef.current = user;
              const cachedOrg = dataService.getCachedOrganization();
              if (cachedOrg) setCurrentOrganization(cachedOrg);
            }}
            onContinueToApp={() => {
              navigateTo({ view: 'tools', toolId: null });
            }}
          />
        </main>
      ) : (
        <main className={currentUser ? 'flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6' : 'flex-1 w-full'}>
          {currentUser ? (
            <>
              {activeView === 'tools' &&
                (onboardingOpen ? (
                  <div className="max-w-3xl mx-auto py-4 animate-in fade-in duration-200">
                    <OrganizationProfileForm
                      user={currentUser}
                      organization={currentOrganization}
                      inviteOnlyMode={platformSettings.inviteOnlyMode}
                      mode="onboarding"
                      onCancel={() => setOnboardingOpen(false)}
                      onComplete={(updatedUser) => {
                        setCurrentUser(updatedUser);
                        const cachedOrg = dataService.getCachedOrganization();
                        if (cachedOrg) setCurrentOrganization(cachedOrg);
                        setOnboardingOpen(false);
                      }}
                    />
                  </div>
                ) : (
                  <MarketingStudio
                    user={currentUser}
                    organization={currentOrganization}
                    inviteOnlyMode={platformSettings.inviteOnlyMode}
                    selectedToolId={selectedToolId}
                    onSelectToolId={(toolId) => {
                      setSelectedToolId(toolId);
                      const nextPath = buildAppPath({ view: 'tools', toolId });
                      if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== nextPath) {
                        window.history.pushState({}, '', nextPath);
                      }
                    }}
                    initialToolLaunch={pendingToolLaunch}
                    onClearInitialToolLaunch={() => setPendingToolLaunch(null)}
                    onUsageUpdated={(newOrgUsage, newMemberUsage, isSuccessfulGeneration = true, _planLimit, unlimitedGenerations) => {
                      if (currentUser) {
                        const baseTotal = currentUser.totalGenerations ?? currentUser.generationsUsedThisMonth ?? 0;
                        setCurrentUser({
                          ...currentUser,
                          generationsUsedThisMonth:
                            typeof newMemberUsage === 'number'
                              ? newMemberUsage
                              : isSuccessfulGeneration
                                ? (currentUser.generationsUsedThisMonth || 0) + 1
                                : currentUser.generationsUsedThisMonth || 0,
                          totalGenerations: isSuccessfulGeneration ? baseTotal + 1 : baseTotal,
                        });
                      }
                      if (currentOrganization) {
                        setCurrentOrganization({
                          ...currentOrganization,
                          generationsUsedThisMonth: newOrgUsage,
                          ...(typeof unlimitedGenerations === 'boolean' ? { unlimitedGenerations } : {}),
                        });
                      }
                    }}
                    onSocialPlatformsSaved={(platforms) => {
                      if (currentOrganization) {
                        setCurrentOrganization({
                          ...currentOrganization,
                          preferredSocialPlatforms: platforms,
                        });
                      }
                    }}
                    onRequireUpgrade={() => {
                      if (platformSettings.inviteOnlyMode) return;
                      setUpgradeReason('upgrade_click');
                      setUpgradeModalOpen(true);
                    }}
                    onEditProfile={() => {
                      navigateTo({ view: 'account', accountTab: 'profile', accountEdit: true });
                    }}
                    onViewProfile={() => {
                      navigateTo({ view: 'account', accountTab: 'profile' });
                    }}
                    onSavedToLibrary={() => {}}
                    onOpenLibraryItem={(itemId) => navigateTo({ view: 'library', libraryItemId: itemId })}
                    onToolCompleted={handleToolCompleted}
                  />
                ))}

            {activeView === 'library' && (
              <LibraryView
                user={currentUser}
                organization={currentOrganization}
                initialItemId={selectedLibraryItemId}
                onSelectItemId={(itemId) => {
                  setSelectedLibraryItemId(itemId);
                  const nextPath = buildAppPath({ view: 'library', libraryItemId: itemId });
                  if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== nextPath) {
                    window.history.pushState({}, '', nextPath);
                  }
                }}
                onOpenToolWithInputs={(toolId, inputs) => {
                  const key = navKeyRef.current++;
                  setPendingToolLaunch({ toolId, inputs, key });
                  navigateTo({ view: 'tools', toolId });
                }}
                onNavigateToTools={() => navigateTo({ view: 'tools', toolId: null })}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                user={currentUser}
                organization={currentOrganization}
                onRerun={(toolId, inputs) => {
                  const key = navKeyRef.current++;
                  setPendingToolLaunch({ toolId, inputs, key });
                  navigateTo({ view: 'tools', toolId });
                }}
                onOpenLibraryItem={(itemId) => navigateTo({ view: 'library', libraryItemId: itemId })}
                onNavigateToTools={() => navigateTo({ view: 'tools', toolId: null })}
              />
            )}

            {activeView === 'account' && (
              <AccountBillingView
                user={currentUser}
                organization={currentOrganization}
                teams={teams}
                pendingTeamInvites={pendingTeamInvites}
                requestedTab={accountTabRequest}
                inviteOnlyMode={platformSettings.inviteOnlyMode}
                onTabChange={(tab) => {
                  const nextPath = buildAppPath({ view: 'account', accountTab: tab });
                  if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== nextPath) {
                    window.history.pushState({}, '', nextPath);
                  }
                }}
                onOpenUpgrade={() => {
                  if (platformSettings.inviteOnlyMode) return;
                  setUpgradeReason('upgrade_click');
                  setUpgradeModalOpen(true);
                }}
                onViewReceipt={(inv) => setActiveReceipt(inv)}
                onUserUpdated={(u) => setCurrentUser(u)}
                onOrganizationUpdated={(org) => setCurrentOrganization(org)}
                onTeamsChanged={(nextTeams, nextInvites) => {
                  setTeams(nextTeams);
                  setPendingTeamInvites(nextInvites);
                }}
                onSwitchTeam={handleSwitchTeam}
                onCreateTeam={(name) => handleCreateTeam(name, true)}
                onAcceptTeamInvite={handleAcceptTeamInvite}
                onDeclineTeamInvite={handleDeclineTeamInvite}
                onNavigateToTools={() => navigateTo({ view: 'tools', toolId: null })}
                onNavigateToLibrary={() => navigateTo({ view: 'library' })}
              />
            )}

            {activeView === 'admin' && currentUser.role === 'super_admin' && (
              <AdminPanel
                currentUser={currentUser}
                inviteOnlyMode={platformSettings.inviteOnlyMode}
                requestedTab={adminTabRequest}
                onTabChange={(tab) => {
                  const nextPath = buildAppPath({ view: 'admin', adminTab: tab });
                  if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== nextPath) {
                    window.history.pushState({}, '', nextPath);
                  }
                }}
                onPlatformSettingsChanged={setPlatformSettings}
                onViewReceipt={(inv) => setActiveReceipt(inv)}
              />
            )}
          </>
        ) : (
          <LandingPage
            platformSettings={platformSettings}
            isSigningIn={isSigningIn}
            signInError={signInError}
            onGoogleSignIn={handleGoogleSignIn}
          />
        )}
      </main>
      )}

      {/* Footer */}
      <Footer />

      {/* =====================================================================
       * MODALS & OVERLAYS
       * ===================================================================== */}
      {/* Upgrade Modal */}
      {currentUser && !platformSettings.inviteOnlyMode && (
        <UpgradeModal
          user={currentUser}
          inviteOnlyMode={platformSettings.inviteOnlyMode}
          isOpen={upgradeModalOpen}
          onClose={() => setUpgradeModalOpen(false)}
          reason={upgradeReason}
          onSelectPlan={() => setUpgradeModalOpen(false)}
        />
      )}

      {/* Receipt Modal */}
      <ReceiptModal
        invoice={activeReceipt}
        isOpen={!!activeReceipt}
        onClose={() => setActiveReceipt(null)}
      />

      {/* Strategy Call Milestone Modal (Triggered after 3 tools) */}
      <StrategyCallModal
        isOpen={strategyModalOpen}
        onClose={() => setStrategyModalOpen(false)}
        orgName={currentUser?.organizationProfile?.orgName}
      />
    </div>
  );
}
