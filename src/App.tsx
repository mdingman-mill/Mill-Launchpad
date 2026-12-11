/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  User,
  Organization,
  SavedOutput,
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
import { APP_CONFIG } from './config';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentOrganization, setCurrentOrganization] = useState<Organization | null>(() =>
    dataService.getCachedOrganization()
  );
  const [teams, setTeams] = useState<TeamSummary[]>(() => dataService.getCachedTeams());
  const [pendingTeamInvites, setPendingTeamInvites] = useState<TeamInvite[]>(() =>
    dataService.getCachedPendingTeamInvites()
  );
  const [activeView, setActiveView] = useState<'tools' | 'library' | 'history' | 'account' | 'admin'>('tools');
  const [accountTabRequest, setAccountTabRequest] = useState<
    { tab: 'plan' | 'teams' | 'activity' | 'profile' | 'billing' | 'team' | 'danger'; edit?: boolean; key: number } | undefined
  >(undefined);
  const [adminTabRequest, setAdminTabRequest] = useState<
    {
      tab:
        | 'dashboard'
        | 'users'
        | 'organizations'
        | 'invites'
        | 'billing'
        | 'access'
        | 'plans'
        | 'tools'
        | 'audit'
        | 'settings';
      key: number;
    } | undefined
  >(undefined);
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
  const [currentInviteId, setCurrentInviteId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path.startsWith('/invite/')) {
        return path.split('/invite/')[1]?.split('/')[0]?.split('?')[0] || null;
      }
    }
    return null;
  });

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
    const handlePopState = () => {
      const path = window.location.pathname;
      if (path.startsWith('/invite/')) {
        setCurrentInviteId(path.split('/invite/')[1]?.split('/')[0]?.split('?')[0] || null);
      } else {
        setCurrentInviteId(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    dataService.fetchPlatformSettings().then(setPlatformSettings);
    dataService.fetchPlansConfig().catch(() => {});

    const unsubscribe = authService.onAuthChange((user) => {
      setCurrentUser(user);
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

        const isOwnerOfActiveOrg = activeOrg ? activeOrg.ownerId === user.id : user.orgRole !== 'member';
        const isPersonalWorkspace = !user.organizationId || user.organizationId === `org_${user.id}`;
        if (!user.organizationProfile && isOwnerOfActiveOrg && isPersonalWorkspace) {
          setOnboardingOpen(true);
        }
      } else {
        setCurrentOrganization(null);
        setTeams([]);
        setPendingTeamInvites([]);
      }
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUser || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    const adminTabParam = params.get('adminTab');
    if (viewParam === 'admin' && currentUser.role === 'super_admin') {
      const validTabs = new Set([
        'dashboard',
        'users',
        'organizations',
        'invites',
        'billing',
        'access',
        'plans',
        'tools',
        'audit',
        'settings',
      ]);
      if (adminTabParam && validTabs.has(adminTabParam)) {
        setAdminTabRequest({ tab: adminTabParam as any, key: Date.now() });
      }
      setOnboardingOpen(false);
      setActiveView('admin');
      params.delete('view');
      params.delete('adminTab');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [currentUser]);

  const handleGoogleSignIn = async () => {
    try {
      setIsSigningIn(true);
      setSignInError(null);
      const user = await authService.signIn();
      setCurrentUser(user);
      const cachedOrg = dataService.getCachedOrganization();
      if (cachedOrg) {
        setCurrentOrganization(cachedOrg);
      }
      setTeams(dataService.getCachedTeams());
      setPendingTeamInvites(dataService.getCachedPendingTeamInvites());

      const isOwnerOfActiveOrg = cachedOrg ? cachedOrg.ownerId === user.id : user.orgRole !== 'member';
      const isPersonalWorkspace = !user.organizationId || user.organizationId === `org_${user.id}`;
      if (!user.organizationProfile && isOwnerOfActiveOrg && isPersonalWorkspace) {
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
    setOnboardingOpen(false);
    setAccountTabRequest({ tab: 'teams', key: Date.now() });
    setActiveView('account');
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
          setOnboardingOpen(false);
          setActiveView(view);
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
          setOnboardingOpen(false);
          setAccountTabRequest({ tab, key: Date.now() });
          setActiveView('account');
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
              const cachedOrg = dataService.getCachedOrganization();
              if (cachedOrg) setCurrentOrganization(cachedOrg);
            }}
            onContinueToApp={() => {
              setCurrentInviteId(null);
              window.history.pushState({}, '', '/');
              setActiveView('tools');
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
                    onRequireUpgrade={() => {
                      if (platformSettings.inviteOnlyMode) return;
                      setUpgradeReason('upgrade_click');
                      setUpgradeModalOpen(true);
                    }}
                    onEditProfile={() => {
                      setAccountTabRequest({ tab: 'profile', edit: true, key: Date.now() });
                      setActiveView('account');
                    }}
                    onViewProfile={() => {
                      setAccountTabRequest({ tab: 'profile', key: Date.now() });
                      setActiveView('account');
                    }}
                    onSavedToLibrary={() => {}}
                    onToolCompleted={handleToolCompleted}
                  />
                ))}

            {activeView === 'library' && (
              <LibraryView
                user={currentUser}
                organization={currentOrganization}
                onOpenToolWithInputs={(toolId, inputs) => {
                  setPendingToolLaunch({ toolId, inputs, key: Date.now() });
                  setActiveView('tools');
                }}
                onNavigateToTools={() => setActiveView('tools')}
              />
            )}

            {activeView === 'history' && (
              <HistoryView
                user={currentUser}
                organization={currentOrganization}
                onRerun={(toolId, inputs) => {
                  setPendingToolLaunch({ toolId, inputs, key: Date.now() });
                  setActiveView('tools');
                }}
                onNavigateToTools={() => setActiveView('tools')}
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
                onNavigateToTools={() => setActiveView('tools')}
                onNavigateToLibrary={() => setActiveView('library')}
              />
            )}

            {activeView === 'admin' && currentUser.role === 'super_admin' && (
              <AdminPanel
                currentUser={currentUser}
                inviteOnlyMode={platformSettings.inviteOnlyMode}
                requestedTab={adminTabRequest}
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
