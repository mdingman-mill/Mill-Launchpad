import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import {
  User,
  OrganizationProfile,
  SavedOutput,
  GenerationHistoryItem,
  Invoice,
  AuditLogEntry,
  AccessRule,
  Plan,
  ToolDefinition,
  AgencySettings,
  PlatformSettings,
  Invite,
  Organization,
  TeamInvite,
  TeamState,
  TeamSummary,
  UserTeamsResponse,
  AdminOrganizationSummary,
  InviteRequest,
} from '../types';

/**
 * Calculates the first day of next month based on today's date (YYYY-MM-01).
 */
export function getNextMonthFirstDay(fromDate: Date = new Date()): string {
  const year = fromDate.getFullYear();
  const month = fromDate.getMonth();
  const nextMonth = new Date(year, month + 1, 1);
  const y = nextMonth.getFullYear();
  const m = String(nextMonth.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}-01`;
}

// Official Marketing Launchpad by Millennium Agency Plans
export const INITIAL_PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free Starter',
    price: 0,
    priceNonprofit: 0,
    generationLimit: 50,
    description: 'Essential marketing tools for bootstrapping your mission.',
    features: [
      '50 AI generations per month',
      'All 9 marketing tools',
      'Standard generation speed',
      'Saved outputs library',
      'Millennium Agency marketing guides',
    ],
  },
  {
    id: 'pro',
    name: 'Pro Growth',
    price: 49,
    priceNonprofit: 36.75,
    generationLimit: 500,
    popular: true,
    description: 'Empower active marketing campaigns with high-volume generation.',
    features: [
      '500 AI generations per month',
      'Priority generation processing',
      'Unlimited library storage & exports (.docx, text)',
      'Custom brand tone memory',
      'Direct review request with Millennium Agency',
    ],
  },
  {
    id: 'team',
    name: 'Agency Team',
    price: 149,
    priceNonprofit: 111.75,
    generationLimit: 2000,
    description: 'Collaborative marketing suite for growing teams and organizations.',
    features: [
      '2,000 AI generations per month',
      'Up to 5 team seats with shared workspace',
      'Shared organization library & brand asset repository',
      'Team usage analytics & seat management',
      'Dedicated quarterly strategy check-in with Millennium Agency',
    ],
  },
  {
    id: 'complimentary',
    name: 'Complimentary',
    price: 0,
    priceNonprofit: 0,
    generationLimit: 2000,
    description: 'Complimentary VIP access with full access to all tools and 2,000 generations/month.',
    features: [
      '2,000 AI generations per month',
      'Full access to all strategy, content, and specialized marketing tools',
      'VIP complimentary access granted by Millennium Agency super admin',
      'No credit card or payment required',
      'Saved deliverables library with full export capabilities',
    ],
  },
];

// Official Marketing Tools
export const INITIAL_TOOLS: ToolDefinition[] = [
  {
    id: 'brand-foundations',
    name: 'Brand Foundations',
    category: 'Strategy',
    description: 'Develop a rock-solid mission, strategic positioning statement, value proposition, and 3 audience personas.',
    whyThisMatters: 'Clear positioning saves thousands in wasted marketing spend and aligns your team on what makes you irreplaceable.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'primaryMissionFocus',
        label: 'Primary Mission / Core Differentiator',
        type: 'textarea',
        required: true,
        placeholder: 'What is the single most important change you want to make in the world or for your customers?',
      },
      {
        key: 'primaryCompetitorOrAlternative',
        label: 'Current Alternative or Competitor',
        type: 'text',
        placeholder: 'What do people use or do right now if they do not work with you?',
        helperText: 'Separate competitors with commas, e.g. Acme Co, Beta Labs.',
      },
    ],
  },
  {
    id: 'messaging-builder',
    name: 'Messaging Builder',
    category: 'Content',
    description: 'Generate tagline options, timed elevator pitches (15s, 30s, 60s), and 3 core messaging pillars with proof points.',
    whyThisMatters: 'Equips your team, board, and partners to speak with one unified, punchy, memorable voice.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'focusArea',
        label: 'Primary Campaign / Focus Theme',
        type: 'text',
        required: true,
        placeholder: 'e.g., General brand introduction, Q1 fundraising sprint, new product beta launch',
      },
      {
        key: 'desiredReaction',
        label: 'What should listeners think or feel immediately?',
        type: 'text',
        placeholder: 'e.g., "This changes everything", "Where do I sign up?", "I trust this team"',
      },
    ],
  },
  {
    id: '90-day-plan',
    name: '90-Day Marketing Plan',
    category: 'Strategy',
    description: 'A structured, week-by-week marketing plan matched to your goals and budget, prioritizing high-impact low-cost channels.',
    whyThisMatters: 'Eliminates marketing paralysis by giving your team exactly 3 high-priority tasks to focus on every week.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'primaryQuarterGoal',
        label: 'Single Most Critical Milestone for Next 90 Days',
        type: 'text',
        required: true,
        placeholder: 'e.g., Acquire 50 beta users, raise $25,000 for scholarship fund, sign 3 enterprise pilots',
      },
      {
        key: 'weeklyHoursDedicated',
        label: 'Weekly Team Hours Dedicated to Marketing',
        type: 'select',
        required: true,
        placeholder: 'Select dedicated weekly hours...',
        options: ['2-5 hours/week (Solo Founder)', '5-10 hours/week (Lean Team)', '15+ hours/week (Dedicated Team)'],
      },
    ],
  },
  {
    id: 'social-generator',
    name: 'Social Post Generator',
    category: 'Content',
    description: 'Craft tailored posts for the social platforms you choose, as a single set or a 4-week calendar.',
    whyThisMatters: 'Builds organic community traction and executive thought leadership without spending thousands on paid ads.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'platforms',
        label: 'Platforms',
        type: 'multiselect',
        required: true,
        placeholder: 'Select at least one platform...',
        options: ['Facebook', 'Instagram', 'TikTok', 'LinkedIn', 'X'],
        helperText: 'Select at least one platform. Saved to your workspace for next time.',
      },
      {
        key: 'socialLength',
        label: 'Length',
        type: 'select',
        required: true,
        placeholder: 'Select output length...',
        options: ['Single set', 'Full month'],
        defaultValue: 'Single set',
        helperText: 'Full month generates a 4-week calendar and uses 4 credits.',
      },
      {
        key: 'contentTopic',
        label: 'What story, milestone, or topic do you want to share?',
        type: 'textarea',
        required: true,
        placeholder: 'e.g., Behind-the-scenes look at our product build, a client breakthrough story, an industry insight',
      },
      {
        key: 'callToAction',
        label: 'Desired Call-to-Action',
        type: 'text',
        placeholder: 'e.g., Share your thoughts in comments, sign up for early access, share with a founder friend',
      },
    ],
  },
  {
    id: 'email-writer',
    name: 'Email Writer',
    category: 'Content',
    description: 'Draft compelling newsletters, welcome sequences, and announcement campaigns with optimized subject line variants.',
    whyThisMatters: 'Email generates the highest direct ROI of any digital channel and provides an owned audience you control.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'emailType',
        label: 'Campaign Type',
        type: 'select',
        required: true,
        placeholder: 'Select campaign sequence type...',
        options: [
          '3-Part Welcome Sequence',
          'Monthly Community Newsletter',
          'Urgent Campaign / Launch Announcement',
          'Re-engagement / Check-In Note',
        ],
      },
      {
        key: 'keyAnnouncement',
        label: 'Core Announcement or Value Offering',
        type: 'textarea',
        required: true,
        placeholder: 'What are you announcing or sharing in this email sequence?',
      },
      {
        key: 'ctaUrl',
        label: 'Call-to-action link',
        type: 'text',
        required: false,
        placeholder: 'https://yourwebsite.com',
        helperText: 'Optional. Defaults to the website on your brand profile.',
      },
      {
        key: 'senderName',
        label: 'Sender name',
        type: 'text',
        required: false,
        placeholder: 'e.g., Jordan Taylor',
        helperText: 'Optional. Defaults to your signed-in name.',
      },
    ],
  },
  {
    id: 'website-copy',
    name: 'Website Copy Builder',
    category: 'Content',
    description: 'Complete high-converting website copy for Homepage, About Us & Founder Story, and Products / Programs / Services with SEO meta descriptions.',
    whyThisMatters: 'Turns passive website visitors into active supporters, qualified leads, and brand believers.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'pageType',
        label: 'Page Copy to Generate',
        type: 'select',
        required: true,
        placeholder: 'Select page copy type...',
        options: ['Homepage Hero & Value Pillars', 'About Us & Founder Story', 'Products / Programs / Services'],
      },
      {
        key: 'primaryConversionGoal',
        label: 'Primary Button / Conversion Goal',
        type: 'text',
        required: true,
        placeholder: 'e.g., "Schedule Discovery Call", "Apply for Fellowship", "Start Free Trial"',
      },
      {
        key: 'pageSections',
        label: 'Sections on this page',
        type: 'multiselect',
        required: false,
        placeholder: 'Choose which sections to include...',
        options: ['Hero', 'About', 'Products / Programs / Services', 'Proof', 'FAQ', 'Call to Action'],
        helperText: 'Only the selected sections will be written.',
      },
      {
        key: 'targetLength',
        label: 'Target length',
        type: 'select',
        required: false,
        placeholder: 'Select target word count...',
        options: ['Short, about 300 words', 'Medium, about 600 words', 'Long, about 1,000 words'],
        defaultValue: 'Medium, about 600 words',
      },
      {
        key: 'founderName',
        label: 'Founder name',
        type: 'text',
        required: true,
        placeholder: 'e.g., Maya Patel',
        visibleForPageTypes: ['About Us & Founder Story'],
      },
      {
        key: 'founderTitle',
        label: 'Founder title',
        type: 'text',
        required: false,
        placeholder: 'e.g., Founder & CEO',
        visibleForPageTypes: ['About Us & Founder Story'],
      },
      {
        key: 'foundingStory',
        label: 'Founding story',
        type: 'textarea',
        required: false,
        placeholder: 'Share how and why the organization was started (only facts we should include).',
        visibleForPageTypes: ['About Us & Founder Story'],
      },
      {
        key: 'founderKeyPoints',
        label: 'Key points to include',
        type: 'textarea',
        required: false,
        placeholder: 'Bullet points or themes you want highlighted on this page.',
        visibleForPageTypes: ['About Us & Founder Story'],
      },
      {
        key: 'founderCredentials',
        label: 'Credentials or experience',
        type: 'textarea',
        required: false,
        placeholder: 'e.g., 12 years in industrial manufacturing, former director at Acme Labs',
        helperText: 'We never invent credentials or history.',
        visibleForPageTypes: ['About Us & Founder Story'],
      },
      {
        key: 'offerings',
        label: 'Offerings',
        type: 'offerings',
        required: false,
        maxItems: 8,
        placeholder: 'Add up to 8 products, programs, or services with their key points.',
        visibleForPageTypes: ['Products / Programs / Services'],
      },
    ],
  },
  {
    id: 'donor-appeal',
    name: 'Donor Appeal & Grant Helper',
    category: 'Specialized',
    forOrgType: 'Nonprofit',
    description: 'Craft heartfelt fundraising letters, seasonal donor appeals, and compelling executive grant summaries.',
    whyThisMatters: 'Nonprofits need emotionally compelling narratives backed by measurable impact data to secure crucial funding.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'campaignName',
        label: 'Campaign or Grant Initiative Name',
        type: 'text',
        required: true,
        placeholder: 'e.g., 2026 Clean Waters Initiative, Annual Winter Gala Appeal',
      },
      {
        key: 'fundingTarget',
        label: 'Target Funding Amount & Use of Funds',
        type: 'text',
        required: true,
        placeholder: 'e.g., $15,000 to equip 3 community science labs with water testing kits',
      },
      {
        key: 'humanImpactStory',
        label: 'Human Story or Specific Community Impact',
        type: 'textarea',
        placeholder: 'Describe a specific person or community who benefits directly from this program',
      },
      {
        key: 'campaignGoal',
        label: 'Campaign goal',
        type: 'text',
        required: false,
        placeholder: 'e.g., Fund winter shelter supplies through March',
      },
      {
        key: 'goalAmount',
        label: 'Goal amount',
        type: 'text',
        required: false,
        placeholder: 'e.g., $25,000',
      },
      {
        key: 'keyPoints',
        label: 'Key points to include',
        type: 'textarea',
        required: false,
        placeholder: 'Optional themes, deadlines, or matching-gift details to include.',
      },
      {
        key: 'impactFigures',
        label: 'Impact figures',
        type: 'textarea',
        required: false,
        placeholder: 'e.g., 420 families served in 2025; $50 provides 1 kit',
        helperText: 'Only figures you enter will be used. Missing figures become placeholders.',
      },
      {
        key: 'featuredStory',
        label: 'Featured story',
        type: 'textarea',
        required: false,
        placeholder: 'Optional verified donor or community story to weave into the appeal.',
      },
      {
        key: 'targetLength',
        label: 'Target length',
        type: 'select',
        required: false,
        placeholder: 'Select target word count...',
        options: ['Short, about 300 words', 'Medium, about 600 words', 'Long, about 1,000 words'],
        defaultValue: 'Medium, about 600 words',
      },
    ],
  },
  {
    id: 'pitch-launch',
    name: 'Pitch & Launch Helper',
    category: 'Specialized',
    forOrgType: 'Startup',
    description: 'Generate 10-slide investor pitch flows, Product Hunt launch copy, and executive summary narratives.',
    whyThisMatters: 'Founders must articulate acute market pain, defensible moats, and massive opportunity in under 2 minutes.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'tractionMilestones',
        label: 'Key Milestones & Traction to Highlight',
        type: 'textarea',
        required: true,
        placeholder: 'e.g., 500 waitlist users, $12k ARR, 3 LOIs from mid-market retailers, MVP live in testing',
      },
      {
        key: 'theAsk',
        label: 'The Capital Ask or Launch Goal',
        type: 'text',
        required: true,
        placeholder: 'e.g., Raising $750k Seed Round to expand engineering, launching publicly on Product Hunt',
      },
    ],
  },
  {
    id: 'keywords-content',
    name: 'Keywords & Content Ideas',
    category: 'Growth',
    description: '20 high-intent keywords categorized by search intent plus 10 engaging blog and newsletter article titles.',
    whyThisMatters: 'Establishes organic authority in Google search results and ensures you never run out of relevant content topics.',
    enabledGlobally: true,
    minPlanRequired: 'free',
    fields: [
      {
        key: 'mainSearchTopic',
        label: 'Main topic people search for',
        type: 'text',
        required: true,
        placeholder: 'e.g., commercial HVAC maintenance',
      },
      {
        key: 'serviceCategory',
        label: 'Your service or product category',
        type: 'text',
        required: true,
        placeholder: 'e.g., HVAC services',
      },
      {
        key: 'geographicFocus',
        label: 'Geographic Scope',
        type: 'select',
        required: true,
        placeholder: 'Select geographic scope...',
        options: ['Nationwide (US)', 'Regional / State-Level', 'Local Community Specific'],
      },
    ],
  },
];

export const DEFAULT_HOUSE_STYLE_GUIDE = `You are writing as Millennium Agency's strategists and copywriters, producing work for a client. Every deliverable should read like finished Millennium work, ready for the client's review.

STRATEGY (Brand180)
- Build for clarity, differentiation, alignment, and momentum.
- Order of thinking: the reader's real need, then what makes this company different, then the proof, then the next step.
- Translate expertise into outcomes a buyer cares about. One sharp idea beats several vague ones.

VOICE
- Plain, confident, practical, and reassuring. Sound like an experienced partner, not a hype machine.
- "You" for the reader's needs and goals. "We" for the company's promises and capabilities. Lead with the reader's goal, then position the company as the answer.
- Outcomes over features: say what changes for the customer (less downtime, fewer headaches, stays compliant, more time to enjoy).
- Be specific to the industry and, when given, the location. Name real things: products, places, standards, customer types.

RHYTHM
- Short and medium sentences. One idea per paragraph. Fragments are fine for emphasis.
- Use triads and parallel phrasing: "Safe, efficient, and built to last."
- Headlines: short, title case, benefit-led. Patterns that fit us: "[Product] for [Demanding Use]", "[Outcome], [Outcome], [Outcome]", and a two-line contrast ("Complex products. Clear stories."). Use contrast lines for taglines and hero headlines, not for every heading.

PROOF
- Use concrete proof: years in business, founding year, certifications, guarantees, named standards, real numbers, named customer types.
- Use only proof the user provided. If proof is needed and none was given, write a bracketed placeholder, for example [Add proof: years in business, certification, or a customer result].

CALLS TO ACTION
- Short, verb-first, low pressure: "Request a Quote", "Explore Our Services", "Talk to Our Team", "Learn More".

NEVER
- Hype or slang: game-changer, crush it, high-octane, rockstar, 10x, disrupt, revolutionize, cutting-edge, best-in-class, world-class, "boring is a crime".
- Stacked abstractions: no strings like "excellence, innovation, and trusted leadership". Replace each abstract word with the concrete thing it means.
- Exclamation points.
- Invented statistics, awards, clients, testimonials, prices, or programs.
- Copy that could describe any company. If a line would fit a competitor unchanged, rewrite it.

VOICE VS. TONE
The client's selected brand tone shapes how their copy sounds (warmer, more technical, bolder). Millennium's style sets the strategy, structure, clarity, and quality. If they conflict, keep the client's tone but stay clear, specific, and credible.

STYLE REFERENCES (match the patterns; never reuse the wording)
- Headline: "Precision Sensors for Harsh Environments"
- Headline: "Reliable Equipment. Responsive Service. Real Results."
- Tagline: "Complex technology. Clearly explained."
- Body: "You need parts that perform the first time, every time. We've built them in New Hampshire since [year], tested to [standard], so your team spends less time troubleshooting and more time shipping."
- Proof line: "Family-owned since [year]. [Number] certified technicians. Every install backed by our [guarantee]."
- CTA: "Request a Quote" / "Talk to Our Team"

CLOSING
End every deliverable with a short "## Strategist Notes" section: 2 or 3 practical tips on using or testing it. One plain sentence may note that Millennium's Brand180 program can take this further. No hard sell.`;

export const INITIAL_SETTINGS: AgencySettings = {
  agencyName: 'Millennium Agency',
  logoUrl: '',
  primaryColor: '#0f172a',
  accentColor: '#2563eb',
  bookingUrl: 'https://calendly.com/lindafanaras/linkedin-intro',
  openSignup: true,
  contactEmail: 'launchpad@mill.agency',
  houseStyleGuide: DEFAULT_HOUSE_STYLE_GUIDE,
};

class DataService {
  // In-memory caches to guarantee synchronous component reactivity
  private cachedUsers: Map<string, User> = new Map();
  private cachedOrganization: Organization | null = null;
  private cachedTeams: TeamSummary[] = [];
  private cachedPendingTeamInvites: TeamInvite[] = [];
  private cachedOutputs: SavedOutput[] = [];
  private cachedHistory: GenerationHistoryItem[] = [];
  private cachedLogs: AuditLogEntry[] = [];
  private cachedInvoices: Invoice[] = [];
  private cachedPlatformSettings: PlatformSettings = {
    inviteOnlyMode: false,
    paidPlansDisabled: false,
    selfSignupDisabled: false,
  };

  private stripUndefined<T>(obj: T): T {
    if (Array.isArray(obj)) {
      return obj.map((v) => this.stripUndefined(v)) as unknown as T;
    }
    if (obj && typeof obj === 'object') {
      const cleaned: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj as Record<string, any>)) {
        if (v !== undefined) {
          cleaned[k] = this.stripUndefined(v);
        }
      }
      return cleaned as T;
    }
    return obj;
  }

  public setCachedUser(user: User): void {
    this.cachedUsers.set(user.id, user);
  }

  public setCachedOrganization(org: Organization | null): void {
    this.cachedOrganization = org;
  }

  public getCachedOrganization(): Organization | null {
    return this.cachedOrganization;
  }

  public setCachedTeams(teams: TeamSummary[]): void {
    this.cachedTeams = Array.isArray(teams) ? teams : [];
  }

  public getCachedTeams(): TeamSummary[] {
    return this.cachedTeams;
  }

  public setCachedPendingTeamInvites(invites: TeamInvite[]): void {
    this.cachedPendingTeamInvites = Array.isArray(invites) ? invites : [];
  }

  public getCachedPendingTeamInvites(): TeamInvite[] {
    return this.cachedPendingTeamInvites;
  }

  public getCurrentOrganizationId(userId?: string): string | null {
    const uid = userId || auth.currentUser?.uid;
    if (uid) {
      const cached = this.cachedUsers.get(uid);
      if (cached?.organizationId) return cached.organizationId;
    }
    if (this.cachedOrganization?.id) return this.cachedOrganization.id;
    return null;
  }

  public clearCache(): void {
    this.cachedUsers.clear();
    this.cachedOrganization = null;
    this.cachedTeams = [];
    this.cachedPendingTeamInvites = [];
    this.cachedOutputs = [];
    this.cachedHistory = [];
    this.cachedLogs = [];
  }

  constructor() {
    this.refreshLocalCache();
  }

  public async refreshLocalCache(): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      const uid = auth.currentUser?.uid;
      if (uid) {
        const fetchedUser = await this.fetchUser(uid);
        const orgId = fetchedUser?.organizationId || this.getCurrentOrganizationId(uid);
        await Promise.allSettled([
          orgId ? this.getOrganization(orgId) : Promise.resolve(null),
          this.fetchTeams(),
          this.fetchOutputs(orgId || undefined),
          orgId ? this.fetchHistory(orgId) : Promise.resolve([]),
          this.fetchAuditLogs(),
        ]);
      }
    } catch {
      // Background cache refresh
    }
  }

  /* =========================================================================
   * USERS CRUD (Firestore Collection: /users/{userId})
   * ========================================================================= */
  public async fetchUser(userId: string): Promise<User | null> {
    const path = `users/${userId}`;
    try {
      const snap = await getDoc(doc(db, 'users', userId));
      if (snap.exists()) {
        const u = snap.data() as User;
        this.cachedUsers.set(userId, u);
        return u;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  public getUserById(id: string): User | null {
    if (this.cachedUsers.has(id)) {
      return this.cachedUsers.get(id)!;
    }
    // Asynchronously fetch in background
    this.fetchUser(id).catch(() => {});
    return null;
  }

  public getUserByEmail(email: string): User | null {
    for (const u of this.cachedUsers.values()) {
      if (u.email?.toLowerCase() === email.toLowerCase()) {
        return u;
      }
    }
    return null;
  }

  public getUsers(): User[] {
    // Return cached users for immediate display
    const list = Array.from(this.cachedUsers.values());
    // Trigger async fetch of all users (for super admin) in background
    this.fetchAllUsersAsync().catch(() => {});
    return list;
  }

  public async fetchAllUsersAsync(): Promise<User[]> {
    const path = 'users';
    try {
      const snap = await getDocs(collection(db, path));
      const list: User[] = [];
      snap.forEach((d) => {
        const u = d.data() as User;
        list.push(u);
        this.cachedUsers.set(u.id, u);
      });
      return list;
    } catch {
      // Non-admins will get permission denied on list, which is expected by rules
      return Array.from(this.cachedUsers.values());
    }
  }

  public createUser(userData: Partial<User> & { email: string; name: string }): User {
    const id = auth.currentUser?.uid || `user_${Date.now()}`;
    const orgId = userData.organizationId || this.getCurrentOrganizationId(id) || undefined;
    const newUser: User = {
      id,
      name: userData.name,
      email: userData.email.trim().toLowerCase(),
      avatar:
        userData.avatar ||
        `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(userData.name)}&backgroundColor=0f172a,e11d48`,
      role: 'member',
      planId: 'free',
      status: 'active',
      signupDate: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
      generationsUsedThisMonth: 0,
      totalGenerations: 0,
      bonusGenerations: 0,
      billingResetDate: getNextMonthFirstDay(),
      nonprofitDiscountApproved: false,
      organizationProfile: userData.organizationProfile,
      organizationId: orgId,
      orgRole: userData.orgRole || 'owner',
    };

    this.cachedUsers.set(id, newUser);
    this.persistUser(newUser);
    return newUser;
  }

  public updateUser(id: string, updates: Partial<User>): User | null {
    const current = this.cachedUsers.get(id) || ({ id } as User);
    const updated: User = { ...current, ...updates };
    this.cachedUsers.set(id, updated);

    // Client rules allow only profile fields on users/{id}
    const allowedUserPatch: Record<string, any> = {};
    if (updates.name !== undefined) allowedUserPatch.name = updates.name;
    if (updates.avatar !== undefined) allowedUserPatch.avatar = updates.avatar;
    if (updates.organizationProfile !== undefined) allowedUserPatch.organizationProfile = updates.organizationProfile;
    if (updates.lastLogin !== undefined) allowedUserPatch.lastLogin = updates.lastLogin;

    const cleanedUpdates = this.stripUndefined(allowedUserPatch);
    if (Object.keys(cleanedUpdates).length > 0) {
      const path = `users/${id}`;
      setDoc(doc(db, 'users', id), cleanedUpdates, { merge: true }).catch((error) => {
        handleFirestoreError(error, OperationType.WRITE, path);
      });
    }

    if (updates.organizationProfile) {
      const orgId = updated.organizationId || this.getCurrentOrganizationId(id);
      const isOrgOwner =
        this.cachedOrganization && this.cachedOrganization.id === orgId
          ? this.cachedOrganization.ownerId === id
          : updated.orgRole === 'owner' || orgId === `org_${id}`;
      if (orgId && isOrgOwner) {
        const orgPayload = this.stripUndefined({
          id: orgId,
          name: updates.organizationProfile.orgName,
          type: updates.organizationProfile.type,
          whatTheyDo: updates.organizationProfile.whatTheyDo,
          targetAudience: updates.organizationProfile.targetAudience,
          goals: updates.organizationProfile.goals,
          brandTone: updates.organizationProfile.brandTone,
          budget: updates.organizationProfile.budget,
          website: updates.organizationProfile.website || '',
          updatedAt: new Date().toISOString(),
        });
        if (this.cachedOrganization && this.cachedOrganization.id === orgId) {
          this.cachedOrganization = { ...this.cachedOrganization, ...orgPayload };
        }
        this.saveOrganization(orgPayload).catch(() => {});
      }
    }

    return updated;
  }

  public async persistUser(user: User): Promise<void> {
    const path = `users/${user.id}`;
    try {
      const cleanUser = this.stripUndefined({
        name: user.name,
        avatar: user.avatar,
        organizationProfile: user.organizationProfile,
        lastLogin: user.lastLogin,
      });
      if (Object.keys(cleanUser).length > 0) {
        await setDoc(doc(db, 'users', user.id), cleanUser, { merge: true });
      }
      if (user.organizationProfile) {
        const orgId = user.organizationId || this.getCurrentOrganizationId(user.id);
        const isOrgOwner =
          this.cachedOrganization && this.cachedOrganization.id === orgId
            ? this.cachedOrganization.ownerId === user.id
            : user.orgRole === 'owner' || orgId === `org_${user.id}`;
        if (orgId && isOrgOwner) {
          await this.saveOrganization(
            this.stripUndefined({
              id: orgId,
              name: user.organizationProfile.orgName,
              type: user.organizationProfile.type,
              whatTheyDo: user.organizationProfile.whatTheyDo,
              targetAudience: user.organizationProfile.targetAudience,
              goals: user.organizationProfile.goals,
              brandTone: user.organizationProfile.brandTone,
              budget: user.organizationProfile.budget,
              website: user.organizationProfile.website || '',
              updatedAt: new Date().toISOString(),
            })
          );
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public async deleteUser(id: string): Promise<boolean> {
    await this.adminUserActionServer(id, 'delete_user');
    this.cachedUsers.delete(id);
    return true;
  }

  public async deleteOwnAccountServer(): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/account/delete', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete account');
    }
    this.clearCache();
  }

  public syncUsage(
    userId: string,
    serverOrgUsage?: number,
    serverMemberUsage?: number,
    isSuccessfulGeneration = false
  ): number {
    // Authoritative increment/refund happens inside /api/gemini/generate Admin SDK transactions.
    // Only update local in-memory cache here to keep UI responsive without violating Firestore rules.
    const user = this.cachedUsers.get(userId);
    const nextMemberCount =
      typeof serverMemberUsage === 'number'
        ? serverMemberUsage
        : isSuccessfulGeneration
          ? (user?.generationsUsedThisMonth || 0) + 1
          : user?.generationsUsedThisMonth || 0;
    if (user) {
      const baseTotal = user.totalGenerations ?? user.generationsUsedThisMonth ?? 0;
      const nextTotal = isSuccessfulGeneration ? baseTotal + 1 : baseTotal;
      this.cachedUsers.set(userId, {
        ...user,
        generationsUsedThisMonth: nextMemberCount,
        totalGenerations: nextTotal,
      });
    }

    if (this.cachedOrganization) {
      const nextOrgCount =
        typeof serverOrgUsage === 'number'
          ? serverOrgUsage
          : isSuccessfulGeneration
            ? (this.cachedOrganization.generationsUsedThisMonth || 0) + 1
            : this.cachedOrganization.generationsUsedThisMonth || 0;
      this.cachedOrganization = {
        ...this.cachedOrganization,
        generationsUsedThisMonth: nextOrgCount,
      };
      return nextOrgCount;
    }

    return typeof serverOrgUsage === 'number' ? serverOrgUsage : nextMemberCount;
  }

  public incrementUsage(userId: string, serverOrgUsage?: number, serverMemberUsage?: number): number {
    return this.syncUsage(userId, serverOrgUsage, serverMemberUsage, true);
  }

  public async adminUserActionServer(
    userId: string,
    action: 'grant_bonus' | 'reset_usage' | 'toggle_discount' | 'toggle_status' | 'delete_user',
    amount?: number
  ): Promise<User | null> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/action`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, ...(amount !== undefined ? { amount } : {}) }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to execute admin user action');
    }
    const data = await res.json();
    if (action === 'delete_user') {
      this.cachedUsers.delete(userId);
      return null;
    }
    if (data.user) {
      this.cachedUsers.set(userId, data.user as User);
      return data.user as User;
    }
    return null;
  }

  /* =========================================================================
   * ORGANIZATIONS (/organizations/{orgId})
   * ========================================================================= */
  public async saveOrganization(org: any): Promise<void> {
    const orgId = org?.id || this.getCurrentOrganizationId();
    if (!orgId) return;
    const path = `organizations/${orgId}`;
    try {
      // Only send editable organization profile keys allowed by Firestore rules
      const cleanOrg = this.stripUndefined({
        name: org.name,
        type: org.type,
        whatTheyDo: org.whatTheyDo,
        targetAudience: org.targetAudience,
        goals: org.goals,
        brandTone: org.brandTone,
        budget: org.budget,
        website: org.website,
        updatedAt: org.updatedAt || new Date().toISOString(),
      });
      await setDoc(doc(db, 'organizations', orgId), cleanOrg, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  public async getOrganization(orgId?: string): Promise<Organization | null> {
    const resolvedOrgId = orgId || this.getCurrentOrganizationId();
    if (!resolvedOrgId) return null;
    const path = `organizations/${resolvedOrgId}`;
    try {
      const snap = await getDoc(doc(db, 'organizations', resolvedOrgId));
      if (snap.exists()) {
        const orgData = { id: snap.id, ...snap.data() } as Organization;
        this.cachedOrganization = orgData;
        return orgData;
      }
      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  /* =========================================================================
   * OUTPUTS / SHARED TEAM LIBRARY CRUD (/organizations/{orgId}/outputs/{outputId})
   * ========================================================================= */
  public async fetchOutputs(orgId?: string): Promise<SavedOutput[]> {
    const currentOrgId = orgId || this.getCurrentOrganizationId();
    if (!currentOrgId) return this.cachedOutputs;

    try {
      const snap = await getDocs(collection(db, 'organizations', currentOrgId, 'outputs'));
      const list: SavedOutput[] = [];
      snap.forEach((d) => {
        const data = d.data() as SavedOutput;
        list.push({
          ...data,
          id: data.id || d.id,
          orgId: data.orgId || currentOrgId,
        });
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      this.cachedOutputs = list;
      return list;
    } catch {
      return this.cachedOutputs;
    }
  }

  public getOutputs(userId?: string): SavedOutput[] {
    this.fetchOutputs().catch(() => {});
    if (!userId) return this.cachedOutputs;
    // Shared organization library: return all items in the organization's library
    return this.cachedOutputs;
  }

  public saveOutput(output: Omit<SavedOutput, 'id' | 'createdAt' | 'updatedAt'>): SavedOutput {
    const id = `out_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const orgId = output.orgId || this.getCurrentOrganizationId(output.userId) || undefined;
    const resolvedUserName =
      output.userName ||
      this.cachedUsers.get(output.userId)?.name ||
      auth.currentUser?.displayName ||
      undefined;
    const safeTitle = (output.title || `${output.toolName} Output`).trim().slice(0, 300) || 'Untitled Deliverable';
    const safeContent = (output.content || '').slice(0, 200000);

    const newOutput: SavedOutput = this.stripUndefined({
      ...output,
      id,
      orgId,
      userName: resolvedUserName,
      title: safeTitle,
      content: safeContent,
      createdAt: now,
      updatedAt: now,
    });

    this.cachedOutputs.unshift(newOutput);

    if (orgId) {
      const path = `organizations/${orgId}/outputs/${id}`;
      setDoc(doc(db, 'organizations', orgId, 'outputs', id), newOutput, { merge: true }).catch((err) => {
        handleFirestoreError(err, OperationType.CREATE, path);
      });
    }

    this.logAction('OUTPUT_SAVED', `Saved output "${newOutput.title}" (${newOutput.toolName})`, newOutput.userId);
    return newOutput;
  }

  public copyOutput(source: SavedOutput, currentUser: User): SavedOutput {
    const baseTitle = source.title.startsWith('Copy of ') ? source.title : `Copy of ${source.title}`;
    return this.saveOutput({
      orgId: currentUser.organizationId || source.orgId || this.getCurrentOrganizationId(currentUser.id) || undefined,
      userId: currentUser.id,
      userName: currentUser.name || currentUser.email,
      toolId: source.toolId,
      toolName: source.toolName,
      title: baseTitle.slice(0, 300),
      content: source.content,
      tags: source.tags,
      userInputs: source.userInputs,
      copiedFromId: source.id,
    });
  }

  public async copyOutputToTeam(
    source: SavedOutput,
    targetOrgId: string,
    currentUser: User
  ): Promise<SavedOutput> {
    const id = `out_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();
    const resolvedUserName =
      currentUser.name ||
      currentUser.email ||
      auth.currentUser?.displayName ||
      'Team Member';

    const newOutput: SavedOutput = this.stripUndefined({
      id,
      orgId: targetOrgId,
      userId: currentUser.id,
      userName: resolvedUserName,
      toolId: source.toolId,
      toolName: source.toolName,
      title: (source.title || `${source.toolName} Output`).trim().slice(0, 300),
      content: (source.content || '').slice(0, 200000),
      tags: source.tags,
      userInputs: source.userInputs,
      copiedFromId: source.id,
      createdAt: now,
      updatedAt: now,
    });

    const path = `organizations/${targetOrgId}/outputs/${id}`;
    try {
      await setDoc(doc(db, 'organizations', targetOrgId, 'outputs', id), newOutput, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }

    if (targetOrgId === this.getCurrentOrganizationId(currentUser.id)) {
      this.cachedOutputs.unshift(newOutput);
    }

    this.logAction(
      'OUTPUT_SAVED',
      `Copied output "${newOutput.title}" (${newOutput.toolName}) to team ${targetOrgId}`,
      currentUser.id
    );
    return newOutput;
  }

  public updateOutput(
    id: string,
    updates: Partial<SavedOutput>,
    editor?: { id: string; name?: string }
  ): SavedOutput | null {
    const idx = this.cachedOutputs.findIndex((o) => o.id === id);
    if (idx === -1) return null;

    const now = new Date().toISOString();
    const currentItem = this.cachedOutputs[idx];
    const allowedPatch: Record<string, any> = {
      updatedAt: now,
    };
    if (updates.title !== undefined) {
      allowedPatch.title = String(updates.title).trim().slice(0, 300) || currentItem.title;
    }
    if (updates.content !== undefined) {
      allowedPatch.content = String(updates.content).slice(0, 200000);
    }
    if (updates.tags !== undefined) allowedPatch.tags = updates.tags;
    if (updates.userInputs !== undefined) allowedPatch.userInputs = updates.userInputs;
    if (editor?.id) {
      allowedPatch.updatedBy = editor.id;
      if (editor.name) allowedPatch.updatedByName = editor.name.slice(0, 150);
    }

    const cleanPatch = this.stripUndefined(allowedPatch);
    this.cachedOutputs[idx] = {
      ...currentItem,
      ...cleanPatch,
    };

    const orgId = currentItem.orgId || this.getCurrentOrganizationId(currentItem.userId);
    if (orgId) {
      const path = `organizations/${orgId}/outputs/${id}`;
      setDoc(doc(db, 'organizations', orgId, 'outputs', id), cleanPatch, { merge: true }).catch((err) => {
        handleFirestoreError(err, OperationType.UPDATE, path);
      });
    }

    return this.cachedOutputs[idx];
  }

  public deleteOutput(id: string): boolean {
    const target = this.cachedOutputs.find((o) => o.id === id);
    const filtered = this.cachedOutputs.filter((o) => o.id !== id);
    if (filtered.length === this.cachedOutputs.length) return false;
    this.cachedOutputs = filtered;

    const orgId = target?.orgId || this.getCurrentOrganizationId(target?.userId);
    if (orgId) {
      const path = `organizations/${orgId}/outputs/${id}`;
      deleteDoc(doc(db, 'organizations', orgId, 'outputs', id)).catch((err) => {
        handleFirestoreError(err, OperationType.DELETE, path);
      });
    }

    return true;
  }

  /* =========================================================================
   * GENERATION HISTORY (/organizations/{orgId}/history/{historyId})
   * ========================================================================= */
  public async fetchHistory(orgId?: string): Promise<GenerationHistoryItem[]> {
    const currentOrgId = orgId || this.getCurrentOrganizationId();
    if (!currentOrgId) return this.cachedHistory;

    const path = `organizations/${currentOrgId}/history`;
    try {
      const snap = await getDocs(collection(db, 'organizations', currentOrgId, 'history'));
      const list: GenerationHistoryItem[] = [];
      snap.forEach((d) => {
        const data = d.data() as GenerationHistoryItem;
        list.push({
          ...data,
          id: data.id || d.id,
          orgId: data.orgId || currentOrgId,
        });
      });
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      this.cachedHistory = list;
      return list;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  public getHistory(): GenerationHistoryItem[] {
    return this.cachedHistory;
  }

  public async deleteHistoryItem(id: string, orgId?: string): Promise<void> {
    const target = this.cachedHistory.find((h) => h.id === id);
    const resolvedOrgId = orgId || target?.orgId || this.getCurrentOrganizationId(target?.userId);
    if (!resolvedOrgId) {
      throw new Error('Organization context is required to delete history records.');
    }

    const path = `organizations/${resolvedOrgId}/history/${id}`;
    try {
      await deleteDoc(doc(db, 'organizations', resolvedOrgId, 'history', id));
      this.cachedHistory = this.cachedHistory.filter((h) => h.id !== id);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  /* =========================================================================
   * INVOICES CRUD
   * ========================================================================= */
  public getInvoices(userId?: string): Invoice[] {
    if (!userId) return this.cachedInvoices;
    return this.cachedInvoices.filter((inv) => inv.userId === userId);
  }

  public addInvoice(invoice: Omit<Invoice, 'id' | 'pdfReceiptId'>): Invoice {
    const newInvoice: Invoice = {
      ...invoice,
      id: `inv_${Date.now()}`,
      pdfReceiptId: `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    };
    this.cachedInvoices.unshift(newInvoice);
    return newInvoice;
  }

  public updateInvoice(id: string, updates: Partial<Invoice>): Invoice | null {
    const idx = this.cachedInvoices.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    this.cachedInvoices[idx] = { ...this.cachedInvoices[idx], ...updates };
    return this.cachedInvoices[idx];
  }

  /* =========================================================================
   * INVITES (Complimentary Access System)
   * ========================================================================= */
  public async fetchInvites(): Promise<Invite[]> {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return [];
      const res = await fetch('/api/invites', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        throw new Error('Failed to fetch invites');
      }
      const data = await res.json();
      return (data.invites || []) as Invite[];
    } catch (err) {
      console.error('Error fetching invites:', err);
      return [];
    }
  }

  public async createInvite(
    email: string,
    note?: string,
    expiresAt?: string,
    sendEmail: boolean = true
  ): Promise<{ invite: Invite; emailSent: boolean; emailSkipped: boolean }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ email, note, expiresAt, sendEmail }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create invite');
    }
    const data = await res.json();
    return {
      invite: data.invite as Invite,
      emailSent: Boolean(data.emailSent),
      emailSkipped: Boolean(data.emailSkipped),
    };
  }

  public async revokeInvite(id: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/invites/${id}/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to revoke invite');
    }
  }

  public async getInvite(id: string): Promise<Invite | null> {
    try {
      const token = await auth.currentUser?.getIdToken();
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;
      const res = await fetch(`/api/invites/${id}`, { headers });
      if (!res.ok) return null;
      const data = await res.json();
      return (data.invite || null) as Invite | null;
    } catch {
      return null;
    }
  }

  public async acceptInvite(id: string): Promise<User> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/invites/${id}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to accept invite');
    }
    const data = await res.json();
    if (data.user) {
      this.setCachedUser(data.user as User);
    }
    if (data.organization) {
      this.setCachedOrganization(data.organization as Organization);
    }
    return data.user as User;
  }

  /* =========================================================================
   * INVITE REQUESTS (Landing Page Public Submission & Admin Review)
   * ========================================================================= */
  public async submitInviteRequest(payload: {
    name: string;
    email: string;
    organizationName: string;
    website?: string;
    notes?: string;
    interestedTool?: string;
    websiteConfirm?: string;
  }): Promise<{ received: boolean; message: string }> {
    const res = await fetch('/api/invite-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Unable to submit invite request');
    }
    const data = await res.json();
    return {
      received: Boolean(data.received ?? true),
      message:
        typeof data.message === 'string' && data.message.trim()
          ? data.message
          : 'Request received. Our team reviews every request and will email you when your account is ready.',
    };
  }

  public async fetchInviteRequests(): Promise<InviteRequest[]> {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return [];
      const res = await fetch('/api/invite-requests', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Failed to fetch invite requests');
      const data = await res.json();
      return (data.requests || []) as InviteRequest[];
    } catch (err) {
      console.error('Error fetching invite requests:', err);
      return [];
    }
  }

  public async approveInviteRequest(
    requestId: string
  ): Promise<{ request: InviteRequest; invite: Invite; emailSent: boolean }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/invite-requests/${encodeURIComponent(requestId)}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to approve invite request');
    }
    const data = await res.json();
    return {
      request: data.request as InviteRequest,
      invite: data.invite as Invite,
      emailSent: Boolean(data.emailSent),
    };
  }

  public async declineInviteRequest(requestId: string): Promise<InviteRequest> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/invite-requests/${encodeURIComponent(requestId)}/decline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to decline invite request');
    }
    const data = await res.json();
    return data.request as InviteRequest;
  }

  public async updateUserPlanServer(userId: string, planId: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/admin/users/${userId}/plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ planId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update plan on server');
    }
  }

  public async updateUserRoleServer(userId: string, role: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/admin/users/${userId}/role`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ role }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update role on server');
    }
  }

  /* =========================================================================
   * TEAM MANAGEMENT (Multi-Team Server Admin SDK Endpoints)
   * ========================================================================= */
  public async fetchTeams(): Promise<UserTeamsResponse> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      return {
        teams: this.cachedTeams,
        pendingInvites: this.cachedPendingTeamInvites,
      };
    }
    const res = await fetch('/api/teams', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch teams');
    }
    const data = (await res.json()) as UserTeamsResponse;
    this.setCachedTeams(data.teams || []);
    this.setCachedPendingTeamInvites(data.pendingInvites || []);
    return data;
  }

  public async switchTeam(organizationId: string): Promise<{
    user: User;
    organization: Organization;
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/switch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ organizationId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to switch team');
    }
    const data = await res.json();
    if (data.user) this.setCachedUser(data.user as User);
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    this.cachedOutputs = [];
    this.cachedHistory = [];
    await Promise.allSettled([
      this.fetchOutputs(data.organization?.id || organizationId),
      this.fetchHistory(data.organization?.id || organizationId),
    ]);
    return {
      user: data.user as User,
      organization: data.organization as Organization,
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  public async createTeam(
    name: string,
    switchActive = true
  ): Promise<{
    user: User;
    organization: Organization;
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, switchActive }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create team');
    }
    const data = await res.json();
    if (data.user) this.setCachedUser(data.user as User);
    if (switchActive && data.organization) {
      this.setCachedOrganization(data.organization as Organization);
      this.cachedOutputs = [];
      this.cachedHistory = [];
    }
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    return {
      user: data.user as User,
      organization: data.organization as Organization,
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  public async renameTeam(name: string, organizationId?: string): Promise<Organization> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/rename', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name, ...(organizationId ? { organizationId } : {}) }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to rename team');
    }
    const data = await res.json();
    const updatedOrg = data.organization as Organization;
    if (updatedOrg && this.cachedOrganization?.id === updatedOrg.id) {
      this.setCachedOrganization(updatedOrg);
      const uid = auth.currentUser?.uid;
      if (uid) {
        const cachedUser = this.cachedUsers.get(uid);
        if (cachedUser?.organizationProfile) {
          this.setCachedUser({
            ...cachedUser,
            organizationProfile: { ...cachedUser.organizationProfile, orgName: updatedOrg.name },
          });
        }
      }
    }
    this.fetchTeams().catch(() => {});
    return updatedOrg;
  }

  public async deleteTeam(organizationId?: string): Promise<{
    user: User;
    organization: Organization;
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(organizationId ? { organizationId } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete team');
    }
    const data = await res.json();
    if (data.user) this.setCachedUser(data.user as User);
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    this.cachedOutputs = [];
    this.cachedHistory = [];
    if (data.organization?.id) {
      await Promise.allSettled([
        this.fetchOutputs(data.organization.id),
        this.fetchHistory(data.organization.id),
      ]);
    }
    return {
      user: data.user as User,
      organization: data.organization as Organization,
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  public async acceptTeamInvite(inviteId: string): Promise<{
    user: User;
    organization: Organization;
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/team/invites/${encodeURIComponent(inviteId)}/accept`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to accept team invitation');
    }
    const data = await res.json();
    if (data.user) this.setCachedUser(data.user as User);
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    return {
      user: data.user as User,
      organization: data.organization as Organization,
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  public async declineTeamInvite(inviteId: string): Promise<{
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/team/invites/${encodeURIComponent(inviteId)}/decline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to decline team invitation');
    }
    const data = await res.json();
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    return {
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  public async fetchTeam(organizationId?: string): Promise<TeamState> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const qs = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : '';
    const res = await fetch(`/api/team${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to fetch team details');
    }
    const data = (await res.json()) as TeamState;
    if (data.organization && (!organizationId || organizationId === this.getCurrentOrganizationId())) {
      this.setCachedOrganization(data.organization);
    }
    return data;
  }

  public async createTeamInvite(
    email: string,
    organizationId?: string
  ): Promise<{ invite: TeamInvite; emailSent: boolean }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/invites', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ email, ...(organizationId ? { organizationId } : {}) }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to invite team member');
    }
    const data = await res.json();
    return {
      invite: data.invite as TeamInvite,
      emailSent: Boolean(data.emailSent),
    };
  }

  public async revokeTeamInvite(inviteId: string, organizationId?: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/team/invites/${encodeURIComponent(inviteId)}/revoke`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(organizationId ? { organizationId } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to revoke team invite');
    }
  }

  public async removeTeamMember(memberId: string, organizationId?: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/team/members/${encodeURIComponent(memberId)}/remove`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(organizationId ? { organizationId } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to remove team member');
    }
  }

  public async transferOwnership(newOwnerId: string, organizationId?: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/transfer-ownership', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newOwnerId, ...(organizationId ? { organizationId } : {}) }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to transfer ownership');
    }
  }

  public async leaveTeam(organizationId?: string): Promise<{
    user: User;
    organization: Organization;
    teams: TeamSummary[];
    pendingTeamInvites: TeamInvite[];
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/team/leave', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(organizationId ? { organizationId } : {}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to leave team');
    }
    const data = await res.json();
    if (data.user) this.setCachedUser(data.user as User);
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    if (Array.isArray(data.teams)) this.setCachedTeams(data.teams as TeamSummary[]);
    if (Array.isArray(data.pendingTeamInvites)) {
      this.setCachedPendingTeamInvites(data.pendingTeamInvites as TeamInvite[]);
    }
    this.cachedOutputs = [];
    this.cachedHistory = [];
    if (data.organization?.id) {
      await Promise.allSettled([
        this.fetchOutputs(data.organization.id),
        this.fetchHistory(data.organization.id),
      ]);
    }
    return {
      user: data.user as User,
      organization: data.organization as Organization,
      teams: (data.teams || []) as TeamSummary[],
      pendingTeamInvites: (data.pendingTeamInvites || []) as TeamInvite[],
    };
  }

  /* =========================================================================
   * BRAND GUIDELINES & TALKING POINTS (Owner-only server endpoints)
   * ========================================================================= */
  public async uploadAndSummarizeBrandRules(payload: {
    organizationId?: string;
    guidelinesFile?: File | null;
    talkingPointsFile?: File | null;
    guidelinesText?: string;
    talkingPointsText?: string;
    replaceExisting?: boolean;
  }): Promise<{ organization: Organization; brandRulesSummary: string; brandRulesMeta: Organization['brandRulesMeta'] }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('You must be signed in to update brand rules.');

    const formData = new FormData();
    if (payload.organizationId) formData.append('organizationId', payload.organizationId);
    if (payload.guidelinesFile) formData.append('guidelinesFile', payload.guidelinesFile);
    if (payload.talkingPointsFile) formData.append('talkingPointsFile', payload.talkingPointsFile);
    if (payload.guidelinesText?.trim()) formData.append('guidelinesText', payload.guidelinesText.trim());
    if (payload.talkingPointsText?.trim()) formData.append('talkingPointsText', payload.talkingPointsText.trim());
    if (payload.replaceExisting) formData.append('replaceExisting', 'true');

    const url = payload.organizationId
      ? `/api/brand-rules/summarize?organizationId=${encodeURIComponent(payload.organizationId)}`
      : '/api/brand-rules/summarize';

    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to summarize brand guidelines and talking points.');
    }
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    return {
      organization: data.organization as Organization,
      brandRulesSummary: data.brandRulesSummary as string,
      brandRulesMeta: data.brandRulesMeta as Organization['brandRulesMeta'],
    };
  }

  public async saveBrandRulesSummary(
    summary: string,
    organizationId?: string
  ): Promise<{ organization: Organization; brandRulesSummary: string; brandRulesMeta: Organization['brandRulesMeta'] }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('You must be signed in to save brand rules.');

    const res = await fetch('/api/brand-rules/save', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ organizationId, summary }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save brand rules.');
    }
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    return {
      organization: data.organization as Organization,
      brandRulesSummary: data.brandRulesSummary as string,
      brandRulesMeta: data.brandRulesMeta as Organization['brandRulesMeta'],
    };
  }

  public async removeBrandRules(organizationId?: string): Promise<Organization> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('You must be signed in to remove brand rules.');

    const res = await fetch('/api/brand-rules/remove', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ organizationId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Failed to remove brand rules.');
    }
    if (data.organization) this.setCachedOrganization(data.organization as Organization);
    return data.organization as Organization;
  }

  /* =========================================================================
   * SUPER ADMIN ORGANIZATIONS MANAGEMENT
   * ========================================================================= */
  public async fetchAdminOrganizations(): Promise<AdminOrganizationSummary[]> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return [];
    const res = await fetch('/api/admin/organizations', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to load organizations');
    }
    const data = await res.json();
    return (data.organizations || []) as AdminOrganizationSummary[];
  }

  public async updateOrgSeatLimitServer(orgId: string, seatLimit: number): Promise<Organization> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(`/api/admin/organizations/${encodeURIComponent(orgId)}/seat-limit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ seatLimit }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update seat limit');
    }
    const data = await res.json();
    return data.organization as Organization;
  }

  public async removeOrgMemberServer(orgId: string, memberId: string): Promise<void> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(
      `/api/admin/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(memberId)}/remove`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to remove organization member');
    }
  }

  public async recalculateOrgUsageServer(orgId: string): Promise<{
    orgId: string;
    orgName: string;
    generationsUsedThisMonth: number;
    previousGenerationsUsedThisMonth: number;
    membersUpdated: number;
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch(
      `/api/admin/organizations/${encodeURIComponent(orgId)}/recalculate-usage`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to recalculate organization usage');
    }
    return await res.json();
  }

  public async recalculateAllOrgsUsageServer(): Promise<{
    organizationsRecalculated: number;
    organizationsChanged: number;
    membersUpdated: number;
    totalGenerationsInPeriod: number;
  }> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/admin/organizations/recalculate-usage', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to recalculate usage for all organizations');
    }
    return await res.json();
  }

  /* =========================================================================
   * AUDIT LOG (/auditLogs/{logId})
   * ========================================================================= */
  public async fetchAuditLogs(): Promise<AuditLogEntry[]> {
    const path = 'auditLogs';
    const uid = auth.currentUser?.uid;
    if (!uid) return this.cachedLogs;

    const currentUser = this.cachedUsers.get(uid);
    const isAdminUser = currentUser?.role === 'super_admin' || currentUser?.role === 'admin';

    try {
      const q = isAdminUser
        ? query(collection(db, path), limit(100))
        : query(collection(db, path), where('actorId', '==', uid), limit(100));
      const snap = await getDocs(q);
      const list: AuditLogEntry[] = [];
      snap.forEach((d) => list.push(d.data() as AuditLogEntry));
      list.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      this.cachedLogs = list;
      return list;
    } catch {
      return this.cachedLogs;
    }
  }

  public getAuditLogs(): AuditLogEntry[] {
    this.fetchAuditLogs().catch(() => {});
    return this.cachedLogs;
  }

  public getUserActivity(userId: string): AuditLogEntry[] {
    return this.getAuditLogs().filter((l) => l.actorId === userId);
  }

  public logAction(
    action: string,
    details: string,
    targetUserId?: string,
    _metadata?: Record<string, any>
  ): void {
    const user = auth.currentUser;
    if (!user) return;

    const actorId = user.uid;
    const actorEmail = user.email || '';
    const actorName = user.displayName || (actorEmail ? actorEmail.split('@')[0] : 'Member');

    const id = `log_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const entry: AuditLogEntry = {
      id,
      timestamp: new Date().toISOString(),
      actorId,
      actorName,
      actorEmail,
      action,
      details,
      targetUserId: targetUserId || actorId,
    };

    this.cachedLogs.unshift(entry);

    user
      .getIdToken()
      .then((token) =>
        fetch('/api/audit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            action,
            details,
            targetUserId: targetUserId || actorId,
          }),
        })
      )
      .catch((err) => {
        console.warn('[Audit Log Request Warning]:', err?.message);
      });
  }

  /* =========================================================================
   * PLANS & TOOLS & SETTINGS (Client Configuration)
   * ========================================================================= */
  public getEnabledToolCount(): number {
    return INITIAL_TOOLS.filter((t) => t.enabledGlobally !== false).length;
  }

  public getPlans(): Plan[] {
    const enabledToolCount = this.getEnabledToolCount();
    return INITIAL_PLANS.map((p) => ({
      ...p,
      features: p.features.map((f) =>
        /^All \d+ (core marketing & strategy tools|marketing tools)$/i.test(f)
          ? `All ${enabledToolCount} marketing tools`
          : f
      ),
    }));
  }

  public applyPlanOverrides(
    overrides?: Record<string, { price?: number; priceNonprofit?: number; generationLimit?: number }>
  ): Plan[] {
    if (overrides && typeof overrides === 'object') {
      for (const plan of INITIAL_PLANS) {
        const entry = overrides[plan.id];
        if (!entry || typeof entry !== 'object') continue;
        if (typeof entry.price === 'number' && Number.isFinite(entry.price) && entry.price >= 0) {
          plan.price = Math.round(entry.price * 100) / 100;
          plan.priceNonprofit =
            typeof entry.priceNonprofit === 'number' && Number.isFinite(entry.priceNonprofit) && entry.priceNonprofit >= 0
              ? Math.round(entry.priceNonprofit * 100) / 100
              : Math.round(plan.price * 0.75 * 100) / 100;
        }
        if (
          typeof entry.generationLimit === 'number' &&
          Number.isInteger(entry.generationLimit) &&
          entry.generationLimit >= 1
        ) {
          plan.generationLimit = entry.generationLimit;
          if (plan.features.length > 0 && /AI generations per month$/i.test(plan.features[0])) {
            plan.features[0] = `${entry.generationLimit.toLocaleString()} AI generations per month`;
          }
        }
      }
    }
    return this.getPlans();
  }

  public async fetchPlansConfig(): Promise<Plan[]> {
    try {
      const res = await fetch('/api/plans');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return this.getPlans();
      }
      const data = await res.json();
      return this.applyPlanOverrides(data?.plans);
    } catch {
      return this.getPlans();
    }
  }

  public async savePlansConfigServer(
    plansPayload: Array<{ id: string; price: number; generationLimit: number }>
  ): Promise<Plan[]> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/admin/plans', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ plans: plansPayload }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save plan limits and pricing');
    }
    const data = await res.json();
    return this.applyPlanOverrides(data?.plans);
  }

  public updatePlan(id: string, updates: Partial<Plan>): Plan | null {
    const p = INITIAL_PLANS.find((x) => x.id === id);
    if (!p) return null;
    Object.assign(p, updates);
    return p;
  }

  public getTools(): ToolDefinition[] {
    return INITIAL_TOOLS;
  }

  public updateTool(id: string, updates: Partial<ToolDefinition>): ToolDefinition | null {
    const t = INITIAL_TOOLS.find((x) => x.id === id);
    if (!t) return null;
    Object.assign(t, updates);
    return t;
  }

  public getPlatformSettings(): PlatformSettings {
    return this.cachedPlatformSettings;
  }

  public setCachedPlatformSettings(settings: PlatformSettings): void {
    this.cachedPlatformSettings = {
      inviteOnlyMode: settings.inviteOnlyMode === true,
      paidPlansDisabled: settings.inviteOnlyMode === true,
      selfSignupDisabled: settings.inviteOnlyMode === true,
      ...(settings.updatedAt ? { updatedAt: settings.updatedAt } : {}),
    };
    INITIAL_SETTINGS.openSignup = !this.cachedPlatformSettings.inviteOnlyMode;
  }

  public async fetchPlatformSettings(): Promise<PlatformSettings> {
    try {
      const res = await fetch('/api/settings');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        return this.cachedPlatformSettings;
      }
      const data = (await res.json()) as PlatformSettings;
      this.setCachedPlatformSettings(data);
      return this.cachedPlatformSettings;
    } catch {
      return this.cachedPlatformSettings;
    }
  }

  public async updatePlatformSettingsServer(inviteOnlyMode: boolean): Promise<PlatformSettings> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/admin/settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ inviteOnlyMode }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update platform settings');
    }
    const data = await res.json();
    const updated = (data.settings || { inviteOnlyMode }) as PlatformSettings;
    this.setCachedPlatformSettings(updated);
    return this.cachedPlatformSettings;
  }

  public getSettings(): AgencySettings {
    return { ...INITIAL_SETTINGS };
  }

  public updateSettings(updates: Partial<AgencySettings>): AgencySettings {
    Object.assign(INITIAL_SETTINGS, updates);
    return { ...INITIAL_SETTINGS };
  }

  public async fetchAgencySettingsServer(): Promise<AgencySettings> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) return this.getSettings();
    const res = await fetch('/api/admin/agency-settings', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to load agency settings');
    }
    const data = await res.json();
    if (data?.settings && typeof data.settings === 'object') {
      Object.assign(INITIAL_SETTINGS, {
        ...(typeof data.settings.agencyName === 'string' ? { agencyName: data.settings.agencyName } : {}),
        ...(typeof data.settings.bookingUrl === 'string' ? { bookingUrl: data.settings.bookingUrl } : {}),
        ...(typeof data.settings.contactEmail === 'string' ? { contactEmail: data.settings.contactEmail } : {}),
        ...(typeof data.settings.houseStyleGuide === 'string'
          ? { houseStyleGuide: data.settings.houseStyleGuide }
          : {}),
        ...(typeof data.settings.updatedAt === 'string' ? { updatedAt: data.settings.updatedAt } : {}),
      });
    }
    return this.getSettings();
  }

  public async saveAgencySettingsServer(updates: Partial<AgencySettings>): Promise<AgencySettings> {
    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error('Not authenticated');
    const res = await fetch('/api/admin/agency-settings', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        agencyName: updates.agencyName ?? INITIAL_SETTINGS.agencyName,
        bookingUrl: updates.bookingUrl ?? INITIAL_SETTINGS.bookingUrl,
        contactEmail: updates.contactEmail ?? INITIAL_SETTINGS.contactEmail,
        houseStyleGuide: updates.houseStyleGuide ?? '',
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to save agency settings');
    }
    const data = await res.json();
    if (data?.settings && typeof data.settings === 'object') {
      Object.assign(INITIAL_SETTINGS, {
        ...(typeof data.settings.agencyName === 'string' ? { agencyName: data.settings.agencyName } : {}),
        ...(typeof data.settings.bookingUrl === 'string' ? { bookingUrl: data.settings.bookingUrl } : {}),
        ...(typeof data.settings.contactEmail === 'string' ? { contactEmail: data.settings.contactEmail } : {}),
        ...(typeof data.settings.houseStyleGuide === 'string'
          ? { houseStyleGuide: data.settings.houseStyleGuide }
          : {}),
        ...(typeof data.settings.updatedAt === 'string' ? { updatedAt: data.settings.updatedAt } : {}),
      });
    } else {
      Object.assign(INITIAL_SETTINGS, updates);
    }
    return this.getSettings();
  }

  public getAccessRules(): AccessRule[] {
    return [];
  }

  public addAccessRule(rule: Omit<AccessRule, 'id' | 'createdAt'>): AccessRule {
    return {
      id: `rule_${Date.now()}`,
      createdAt: new Date().toISOString(),
      ...rule,
    };
  }

  public deleteAccessRule(id: string): boolean {
    return true;
  }
}

export const dataService = new DataService();
