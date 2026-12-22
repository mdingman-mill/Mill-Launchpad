export type AppView = 'tools' | 'library' | 'history' | 'account' | 'admin';

export type AccountTabKey =
  | 'plan'
  | 'teams'
  | 'activity'
  | 'profile'
  | 'billing'
  | 'team'
  | 'danger';

export type AdminTabKey =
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

export const ACCOUNT_TABS: ReadonlySet<AccountTabKey> = new Set([
  'plan',
  'teams',
  'activity',
  'profile',
  'billing',
  'team',
  'danger',
]);

export const ADMIN_TABS: ReadonlySet<AdminTabKey> = new Set([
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

export type ParsedAppRoute =
  | { kind: 'invite'; inviteId: string }
  | { kind: 'root' }
  | {
      kind: 'app';
      view: AppView;
      toolId?: string | null;
      libraryItemId?: string | null;
      accountTab?: AccountTabKey;
      adminTab?: AdminTabKey;
    }
  | { kind: 'unknown' };

export function normalizePathname(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '');
  return cleaned || '/';
}

export function parseAppRoute(
  pathname: string,
  validToolIds: ReadonlySet<string>,
  search: string = ''
): ParsedAppRoute {
  const normalized = normalizePathname(pathname);

  if (normalized.startsWith('/invite/')) {
    const inviteId = decodeURIComponent(normalized.slice('/invite/'.length).split('/')[0] || '');
    if (inviteId) {
      return { kind: 'invite', inviteId };
    }
    return { kind: 'unknown' };
  }

  // Legacy query-parameter deep links (e.g. ?view=admin&adminTab=invites from emails)
  if (search) {
    const params = new URLSearchParams(search);
    const viewParam = params.get('view');
    const adminTabParam = params.get('adminTab') as AdminTabKey | null;
    if (viewParam === 'admin') {
      return {
        kind: 'app',
        view: 'admin',
        adminTab: adminTabParam && ADMIN_TABS.has(adminTabParam) ? adminTabParam : 'dashboard',
      };
    }
  }

  if (normalized === '/') {
    return { kind: 'root' };
  }

  const parts = normalized.slice(1).split('/');
  const head = parts[0];

  if (head === 'tools') {
    if (parts.length === 1) {
      return { kind: 'app', view: 'tools', toolId: null };
    }
    if (parts.length === 2) {
      const toolId = decodeURIComponent(parts[1]);
      if (validToolIds.has(toolId)) {
        return { kind: 'app', view: 'tools', toolId };
      }
    }
    return { kind: 'unknown' };
  }

  if (head === 'library') {
    if (parts.length === 1) {
      return { kind: 'app', view: 'library', libraryItemId: null };
    }
    if (parts.length === 2) {
      const libraryItemId = decodeURIComponent(parts[1]);
      if (libraryItemId) {
        return { kind: 'app', view: 'library', libraryItemId };
      }
    }
    return { kind: 'unknown' };
  }

  if (head === 'history' && parts.length === 1) {
    return { kind: 'app', view: 'history' };
  }

  if (head === 'account') {
    if (parts.length === 1) {
      return { kind: 'app', view: 'account', accountTab: 'plan' };
    }
    if (parts.length === 2) {
      const tab = decodeURIComponent(parts[1]) as AccountTabKey;
      if (ACCOUNT_TABS.has(tab)) {
        return { kind: 'app', view: 'account', accountTab: tab };
      }
    }
    return { kind: 'unknown' };
  }

  if (head === 'admin') {
    if (parts.length === 1) {
      return { kind: 'app', view: 'admin', adminTab: 'dashboard' };
    }
    if (parts.length === 2) {
      const tab = decodeURIComponent(parts[1]) as AdminTabKey;
      if (ADMIN_TABS.has(tab)) {
        return { kind: 'app', view: 'admin', adminTab: tab };
      }
    }
    return { kind: 'unknown' };
  }

  return { kind: 'unknown' };
}

export function buildAppPath(params: {
  view: AppView;
  toolId?: string | null;
  libraryItemId?: string | null;
  accountTab?: AccountTabKey;
  adminTab?: AdminTabKey;
}): string {
  switch (params.view) {
    case 'tools':
      return params.toolId ? `/tools/${encodeURIComponent(params.toolId)}` : '/tools';
    case 'library':
      return params.libraryItemId ? `/library/${encodeURIComponent(params.libraryItemId)}` : '/library';
    case 'history':
      return '/history';
    case 'account':
      return params.accountTab ? `/account/${params.accountTab}` : '/account';
    case 'admin':
      return params.adminTab ? `/admin/${params.adminTab}` : '/admin';
    default:
      return '/tools';
  }
}
