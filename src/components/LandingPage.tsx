import React, { useMemo, useState } from 'react';
import { ToolDefinition, PlatformSettings } from '../types';
import { dataService } from '../services/dataService';
import { APP_CONFIG } from '../config';
import heroStudioImg from '../assets/images/hero_marketing_studio_1796753507656.jpg';
import strategySessionImg from '../assets/images/brand_strategy_session_1796753507465.jpg';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Lock,
  Layers,
  FileText,
  Users,
  Rocket,
  Mail,
} from 'lucide-react';

interface LandingPageProps {
  platformSettings: PlatformSettings;
  isSigningIn: boolean;
  signInError: string | null;
  onGoogleSignIn: () => void;
}

const LANDING_TOOL_DESCRIPTIONS: Record<string, string> = {
  'brand-foundations': 'Mission, positioning, value proposition, and three buyer profiles.',
  'messaging-builder': 'Taglines, elevator pitches, and core messages with proof points.',
  '90-day-plan': 'A week-by-week plan matched to your goals and budget.',
  'social-generator': 'Posts for LinkedIn, Facebook, Instagram, and X, plus a four-week calendar.',
  'email-writer': 'Welcome series, newsletters, and announcements with subject lines.',
  'website-copy': 'Homepage, about page, and service copy, plus SEO titles and descriptions.',
  'donor-appeal': 'Appeal letters and grant summaries for nonprofits.',
  'pitch-launch': 'An investor pitch outline and launch announcements for startups.',
  'keywords-content': 'Search terms grouped by intent, plus ten article ideas.',
};

const LANDING_WHY_IT_MATTERS: Record<string, string> = {
  'brand-foundations': 'Clear positioning keeps your team aligned and your budget focused on the message that wins.',
};

const DELIVERABLE_OUTLINES: Record<string, string[]> = {
  'brand-foundations': [
    'A positioning statement for your market.',
    'Your value proposition and what sets you apart.',
    'Three buyer or supporter profiles, including their objections.',
    'Strategist Notes with next steps for your team.',
  ],
  'messaging-builder': [
    'Benefit-led tagline options and two-line contrast hooks',
    'Timed elevator pitches (15-second, 30-second, and 60-second)',
    '3 messaging pillars paired with concrete proof placeholders',
    'Voice vs. tone guidance ready for sales and leadership',
  ],
  '90-day-plan': [
    'Month-by-month campaign roadmap scoped to weekly team hours',
    'Weekly priority checklist (maximum 3 focused actions per week)',
    'Channel selection grounded in budget and target audience',
    'Measurable milestone checkpoints & review cadence',
  ],
  'social-generator': [
    'Platform-specific posts for LinkedIn, Instagram, Facebook, and X',
    '4-week editorial calendar organized by content pillar',
    'Low-pressure calls to action matched to campaign intent',
    'Visual prompt ideas and engagement follow-ups',
  ],
  'email-writer': [
    '3 subject line variants per email built for clarity over clickbait',
    'Complete multi-part welcome, launch, or newsletter sequences',
    'Scannable body copy with clear buyer-first framing',
    'Send timing and segmentation notes',
  ],
  'website-copy': [
    'Hero headline, subheadline, and primary CTA hierarchy',
    'Scannable value pillars and proof blocks for Homepage, About, or Services',
    'Search-ready page title and meta description tags',
    'Conversion path recommendations',
  ],
  'donor-appeal': [
    'Donor-centered appeal letter connecting impact stories to funding goals',
    'Executive grant narrative summary with outcome framing',
    'Gift tier framing and follow-up thank-you messaging',
    'Bracketed proof prompts for verifiable impact metrics',
  ],
  'pitch-launch': [
    '10-slide investor narrative outline focused on market pain and traction',
    'Product launch announcement copy and founder positioning note',
    'Clear capital ask or launch objective summary',
    'Objection-handling talking points',
  ],
  'keywords-content': [
    '20 high-intent keywords organized by buyer search stage',
    '10 evergreen blog, guide, and newsletter article concepts',
    'Search intent notes connecting topics to service offerings',
    'Internal linking and editorial cadence recommendations',
  ],
};

export const LandingPage: React.FC<LandingPageProps> = ({
  platformSettings,
  isSigningIn,
  signInError,
  onGoogleSignIn,
}) => {
  const tools = useMemo(() => dataService.getTools().filter((t) => t.enabledGlobally), []);
  const [selectedCategory, setSelectedCategory] = useState<'All' | 'Strategy' | 'Content' | 'Growth' | 'Specialized'>('All');
  const [activeToolId, setActiveToolId] = useState<string>(tools[0]?.id || 'brand-foundations');

  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [sessionImgFailed, setSessionImgFailed] = useState(false);

  // Request Invite Form State
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqOrg, setReqOrg] = useState('');
  const [reqWebsite, setReqWebsite] = useState('');
  const [reqNotes, setReqNotes] = useState('');
  const [interestedTool, setInterestedTool] = useState('');
  const [reqHoneypot, setReqHoneypot] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] = useState<{
    name: string;
    email: string;
    organizationName: string;
    message: string;
  } | null>(null);

  const filteredTools = useMemo(() => {
    if (selectedCategory === 'All') return tools;
    return tools.filter((t) => t.category === selectedCategory);
  }, [tools, selectedCategory]);

  const activeTool: ToolDefinition | undefined =
    filteredTools.find((t) => t.id === activeToolId) || filteredTools[0] || tools[0];

  const handleCategoryChange = (cat: 'All' | 'Strategy' | 'Content' | 'Growth' | 'Specialized') => {
    setSelectedCategory(cat);
    const nextList = cat === 'All' ? tools : tools.filter((t) => t.category === cat);
    if (nextList.length > 0 && !nextList.some((t) => t.id === activeToolId)) {
      setActiveToolId(nextList[0].id);
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestError(null);

    const trimmedName = reqName.trim();
    const trimmedEmail = reqEmail.trim().toLowerCase();
    const trimmedOrg = reqOrg.trim();

    if (trimmedName.length < 2) {
      setRequestError('Please enter your full name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setRequestError('Please enter a valid work email address.');
      return;
    }
    if (trimmedOrg.length < 2) {
      setRequestError('Please enter your organization or company name.');
      return;
    }

    try {
      setIsSubmittingRequest(true);
      const res = await dataService.submitInviteRequest({
        name: trimmedName,
        email: trimmedEmail,
        organizationName: trimmedOrg,
        website: reqWebsite.trim(),
        notes: reqNotes.trim(),
        interestedTool: interestedTool || undefined,
        websiteConfirm: reqHoneypot,
      });
      setSubmittedRequest({
        name: trimmedName,
        email: trimmedEmail,
        organizationName: trimmedOrg,
        message: res.message,
      });
    } catch (err: any) {
      setRequestError(err?.message || 'Unable to submit your request right now. Please try again.');
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const handleResetRequestForm = () => {
    setSubmittedRequest(null);
    setRequestError(null);
    setReqName('');
    setReqEmail('');
    setReqOrg('');
    setReqWebsite('');
    setReqNotes('');
    setInterestedTool('');
    setReqHoneypot('');
  };

  const handleRequestToolInvite = (toolName: string) => {
    setSubmittedRequest(null);
    setRequestError(null);
    setInterestedTool(toolName);
    const el = document.getElementById('request-invite');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.setTimeout(() => {
      const nameInput = document.getElementById('invite-req-name');
      if (nameInput instanceof HTMLInputElement) {
        nameInput.focus({ preventScroll: true });
      }
    }, 350);
  };

  return (
    <div className="w-full">
      {/* =====================================================================
       * SECTION 1: HERO PROPOSITION & ACCESS ACTIONS
       * ===================================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Column: Core Proposition */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-xs font-bold tracking-wider text-rose-700">
              Marketing Launchpad by Millennium Agency
            </p>

            <h1
              className="text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold text-slate-900 tracking-tight font-heading leading-[1.08]"
              style={{ textWrap: 'balance' }}
            >
              Clear Marketing.{' '}
              <span className="text-rose-600">Written the Millennium Way.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Tell us about your organization once. Launchpad turns it into positioning, messaging, campaign plans, and website copy, built on Brand180, the same method Millennium uses with its clients.
            </p>

            {platformSettings.inviteOnlyMode && (
              <div className="p-4 bg-white border border-amber-200 rounded-xl text-xs text-amber-950 flex items-start gap-3 max-w-2xl">
                <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Launchpad is invite-only while we welcome our first teams. Request an invite, or sign in with Google if you already have one.
                </p>
              </div>
            )}

            {signInError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5 max-w-2xl">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{signInError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#request-invite"
                className="px-6 py-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Request an Invite</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                className="px-5 py-3.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 text-sm font-bold border border-slate-300 flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isSigningIn ? (
                  <div className="w-4 h-4 border-2 border-slate-400 border-t-rose-600 rounded-full animate-spin" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>{isSigningIn ? 'Signing in...' : 'Sign In with Google'}</span>
              </button>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 border-t border-slate-200 max-w-2xl">
              <span>9 Marketing Tools</span>
              <span aria-hidden="true">·</span>
              <span>Built on Brand180</span>
              <span aria-hidden="true">·</span>
              <span>Shared Team Libraries</span>
              <span aria-hidden="true">·</span>
              <span>
                Rather talk it through?{' '}
                <a
                  href={APP_CONFIG.AGENCY_CALENDLY_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-700 hover:text-rose-700 font-semibold underline underline-offset-4 transition-colors"
                >
                  Book a call with Linda Fanaras.
                </a>
              </span>
            </div>
          </div>

          {/* Right Column: Editorial Studio Visual */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="relative flex-1 min-h-[280px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-900">
              {!heroImgFailed ? (
                <img
                  src={heroStudioImg}
                  alt="Marketing strategists reviewing brand messaging and campaign plans in a bright studio"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-slate-900 via-slate-800 to-rose-950 p-8 flex flex-col justify-between text-white">
                  <Rocket className="w-8 h-8 text-rose-400" />
                  <div className="space-y-2">
                    <p className="text-sm font-bold font-heading">One Voice Across Every Channel</p>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Your website, emails, and social posts all start from the same brand profile, so your message stays consistent no matter who on your team is writing.
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-transparent p-5 text-white">
                <p className="text-xs font-semibold text-rose-300">
                  One Voice Across Every Channel
                </p>
                <p className="text-xs sm:text-sm font-medium mt-1 leading-relaxed text-slate-100">
                  Your website, emails, and social posts all start from the same brand profile, so your message stays consistent no matter who on your team is writing.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * SECTION 2: WORKFLOW / HOW IT WORKS
       * ===================================================================== */}
      <section id="workflow" className="scroll-mt-28 bg-white border-y border-slate-200 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-2">
              <p className="text-xs font-bold text-rose-600">How It Works</p>
              <h2
                className="text-2xl sm:text-4xl font-extrabold text-slate-900 font-heading tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                From Blank Page to First Draft in Three Steps
              </h2>
            </div>
            <p className="lg:col-span-5 text-sm text-slate-600 leading-relaxed">
              Most marketing tools start from zero every time. Launchpad starts from your brand: who you serve, what makes you different, and how you sound.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-4 border-t border-slate-200">
            <div className="space-y-3">
              <span className="text-sm font-mono font-bold text-rose-600 tabular-nums">01.</span>
              <h3 className="text-lg font-bold text-slate-900 font-heading">
                Tell Us About Your Brand
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                What you do, who you serve, your goals for the next six months, and how you want to sound. Every tool uses it.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-sm font-mono font-bold text-rose-600 tabular-nums">02.</span>
              <h3 className="text-lg font-bold text-slate-900 font-heading">
                Pick a Tool. Answer a Few Questions.
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Two or three focused questions per tool. You get clear, organized copy with no filler, and marked spots where your proof belongs.
              </p>
            </div>

            <div className="space-y-3">
              <span className="text-sm font-mono font-bold text-rose-600 tabular-nums">03.</span>
              <h3 className="text-lg font-bold text-slate-900 font-heading">
                Edit, Share, and Download
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Refine your drafts, save them to your team library, and download Word (.docx) or plain text (.txt) files ready for review.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * SECTION 3: INTERACTIVE 9-TOOL CAPABILITIES SHOWCASE
       * ===================================================================== */}
      <section id="tools" className="scroll-mt-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 space-y-10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold text-rose-600">The Tools</p>
            <h2
              className="text-2xl sm:text-4xl font-extrabold text-slate-900 font-heading tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Nine Tools. One Brand Profile.
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Choose a tool to see what you enter and what you get back.
            </p>
          </div>

          {/* Interactive Category Segmented Filter */}
          <div
            role="tablist"
            aria-label="Filter marketing tools by category"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start lg:self-auto"
          >
            {(['All', 'Strategy', 'Content', 'Growth', 'Specialized'] as const).map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'All' ? `All Tools (${tools.length})` : cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Master-Detail Tool Explorer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Interactive Tool Selector List */}
          <div className="lg:col-span-5 divide-y divide-slate-200 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            {filteredTools.map((tool, index) => {
              const isSelected = activeTool?.id === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setActiveToolId(tool.id)}
                  className={`w-full text-left px-5 py-4 transition-colors flex items-start justify-between gap-4 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white'
                      : 'hover:bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-[11px] font-medium">
                      <span className={`font-mono tabular-nums ${isSelected ? 'text-rose-400' : 'text-slate-400'}`}>
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true" className={isSelected ? 'text-slate-600' : 'text-slate-300'}>
                        ·
                      </span>
                      <span className={isSelected ? 'text-slate-300' : 'text-slate-500'}>
                        {tool.category}
                        {tool.forOrgType ? ` · For ${tool.forOrgType}s` : ''}
                      </span>
                    </div>
                    <p className="text-sm font-bold font-heading truncate">{tool.name}</p>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 shrink-0 mt-1 transition-transform ${
                      isSelected ? 'text-rose-400 translate-x-0.5' : 'text-slate-400'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Right: Active Tool Deep-Dive Specification */}
          {activeTool && (
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
              <div className="space-y-2 pb-5 border-b border-slate-200">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                  <span>{activeTool.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {activeTool.forOrgType ? `Designed for ${activeTool.forOrgType}s` : 'All Organizations'}
                  </span>
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900 font-heading">
                  {activeTool.name}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {LANDING_TOOL_DESCRIPTIONS[activeTool.id] || activeTool.description}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-900">Why It Matters</p>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {LANDING_WHY_IT_MATTERS[activeTool.id] || activeTool.whyThisMatters}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-900">What You Enter</p>
                  <ul className="space-y-2.5 text-xs text-slate-600">
                    {activeTool.fields.map((field) => {
                      const hasChoices =
                        (field.type === 'select' || field.type === 'multiselect') &&
                        Array.isArray(field.options) &&
                        field.options.length > 0;
                      return (
                        <li key={field.key} className="space-y-1 pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                          <p className="font-semibold text-slate-800">{field.label}</p>
                          {hasChoices ? (
                            <ul className="pl-4 list-disc space-y-0.5 text-slate-600 leading-relaxed">
                              {field.options!.map((opt) => (
                                <li key={opt}>{opt}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-slate-500 leading-relaxed">{field.placeholder}</p>
                          )}
                          {field.helperText && (
                            <p className="text-[11px] text-slate-400 leading-relaxed">{field.helperText}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="space-y-3">
                  <p className="text-xs font-bold text-slate-900">What You Get</p>
                  <ul className="space-y-2.5 text-xs text-slate-600">
                    {(DELIVERABLE_OUTLINES[activeTool.id] || []).map((item, i) => (
                      <li key={i} className="flex items-start gap-2 leading-relaxed">
                        <CheckCircle2 className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Uses your saved brand profile automatically.
                </p>
                <button
                  type="button"
                  onClick={() => handleRequestToolInvite(activeTool.name)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:text-rose-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Request an Invite to Try This Tool</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
       * SECTION 4: TEAMS, MILLENNIUM VOICE & WORKSPACE FEATURES
       * ===================================================================== */}
      <section id="teams" className="scroll-mt-28 bg-slate-900 text-white py-16 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* Left Image Column */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="relative flex-1 min-h-[280px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950">
                {!sessionImgFailed ? (
                  <img
                    src={strategySessionImg}
                    alt="Printed brand guidelines, color palettes, and strategy notes on a wooden desk"
                    referrerPolicy="no-referrer"
                    onError={() => setSessionImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full min-h-[280px] p-8 flex flex-col justify-between bg-slate-950">
                    <FileText className="w-8 h-8 text-rose-400" />
                    <div className="space-y-2">
                      <p className="text-sm font-bold font-heading">Written the Millennium Way</p>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Reader first, plain language, real proof.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Asymmetric Feature Grid */}
            <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
              <div className="space-y-2">
                <p className="text-xs font-bold text-rose-400">Why Launchpad</p>
                <h2
                  className="text-2xl sm:text-4xl font-extrabold font-heading tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  Built for Teams That Need to Get It Right
                </h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
                <div className="p-5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-2">
                  <Layers className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-bold font-heading">Written the Millennium Way</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Reader first, plain language, real proof. Launchpad never makes up statistics. Where proof belongs, it marks the spot for you to fill in, and every draft ends with Strategist Notes on how to use it.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-2">
                  <Users className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-bold font-heading">Work Across Teams</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Join up to 10 teams and switch between them in one click. Each team keeps its own brand profile, members, and library.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-2">
                  <FileText className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-bold font-heading">A Library Your Team Shares</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Save, edit, and reuse drafts. Copy work between teams, and download Word (.docx) or plain text (.txt) files.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-slate-800/60 border border-slate-700/80 space-y-2">
                  <Calendar className="w-5 h-5 text-rose-400" />
                  <h3 className="text-base font-bold font-heading">A Record of Your Work</h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Every draft is kept for 12 months. Rerun any tool in one click, or download an activity report for leadership.
                  </p>
                </div>
              </div>

              {!platformSettings.inviteOnlyMode && (
                <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
                  <p>
                    Includes a <strong className="text-white">Free Starter</strong> workspace (50 generations/month), plus collaborative <strong className="text-white">Pro</strong> and <strong className="text-white">Team</strong> tiers.
                  </p>
                  <a
                    href="#request-invite"
                    className="font-bold text-rose-400 hover:text-rose-300 whitespace-nowrap shrink-0"
                  >
                    Request complimentary access →
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
       * SECTION 5: REQUEST AN INVITE FORM
       * ===================================================================== */}
      <section id="request-invite" className="scroll-mt-28 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Context Column */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2">
              <p className="text-xs font-bold text-rose-600">Get Started</p>
              <h2
                className="text-2xl sm:text-4xl font-extrabold text-slate-900 font-heading tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Request an Invite
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tell us a little about your organization. Our team reviews every request and emails you when your account is ready.
              </p>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-200 text-xs text-slate-600">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Reviewed by Our Team</p>
                  <p className="mt-0.5 leading-relaxed">
                    A real person at Millennium reads every request.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Sign In with Google</p>
                  <p className="mt-0.5 leading-relaxed">
                    Use the email you submitted. No new password to remember.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900">Rather Talk First?</p>
                  <p className="mt-0.5 leading-relaxed">
                    <a
                      href={APP_CONFIG.AGENCY_CALENDLY_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-rose-600 hover:text-rose-700 font-bold underline underline-offset-2"
                    >
                      Book a call with Linda Fanaras
                    </a>{' '}
                    to walk through your goals.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            {submittedRequest ? (
              <div className="py-6 space-y-5">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>

                <div className="space-y-2">
                  <h3 className="text-xl font-extrabold text-slate-900 font-heading">
                    Invite Request Received
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Thank you, <strong className="text-slate-900">{submittedRequest.name}</strong>.{' '}
                    {submittedRequest.message}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <strong className="text-slate-900">{submittedRequest.organizationName}</strong> ·{' '}
                    <span className="font-mono text-slate-800">{submittedRequest.email}</span>
                  </span>
                  <span className="font-semibold text-amber-800">Status: Pending Review</span>
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleResetRequestForm}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Submit Another Request
                  </button>
                  <a
                    href={APP_CONFIG.AGENCY_CALENDLY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Calendar className="w-3.5 h-3.5 text-rose-400" />
                    <span>Schedule a Strategy Call</span>
                  </a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRequestSubmit} className="relative space-y-4" noValidate>
                <div
                  className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
                  aria-hidden="true"
                >
                  <label htmlFor="invite-req-fax">Leave this field empty</label>
                  <input
                    id="invite-req-fax"
                    name="websiteConfirm"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={reqHoneypot}
                    onChange={(e) => setReqHoneypot(e.target.value)}
                  />
                </div>

                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-rose-600" />
                    <h3 className="text-base font-bold text-slate-900 font-heading">
                      Request an Invite
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-500">* Required fields</span>
                </div>

                {requestError && (
                  <div
                    role="alert"
                    className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>{requestError}</span>
                  </div>
                )}

                {interestedTool && (
                  <div className="px-3.5 py-2.5 bg-rose-50/70 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-center justify-between gap-2">
                    <span>
                      <strong className="font-bold">Interested in:</strong> {interestedTool}
                    </span>
                    <button
                      type="button"
                      onClick={() => setInterestedTool('')}
                      aria-label="Remove selected tool"
                      className="text-[11px] font-semibold text-rose-700 hover:text-rose-900 underline cursor-pointer shrink-0"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="invite-req-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Full Name <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="invite-req-name"
                      type="text"
                      required
                      maxLength={120}
                      value={reqName}
                      onChange={(e) => setReqName(e.target.value)}
                      placeholder="Jordan Taylor"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="invite-req-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Work Email <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="invite-req-email"
                      type="email"
                      required
                      maxLength={254}
                      value={reqEmail}
                      onChange={(e) => setReqEmail(e.target.value)}
                      placeholder="jordan@company.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="invite-req-org" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Organization <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="invite-req-org"
                      type="text"
                      required
                      maxLength={150}
                      value={reqOrg}
                      onChange={(e) => setReqOrg(e.target.value)}
                      placeholder="Northstar Precision Co."
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>

                  <div>
                    <label htmlFor="invite-req-website" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Website (optional)
                    </label>
                    <input
                      id="invite-req-website"
                      type="url"
                      maxLength={300}
                      value={reqWebsite}
                      onChange={(e) => setReqWebsite(e.target.value)}
                      placeholder="https://company.com"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="invite-req-notes" className="block text-xs font-bold text-slate-700 mb-1.5">
                    What are you working on next? (optional)
                  </label>
                  <textarea
                    id="invite-req-notes"
                    rows={3}
                    maxLength={1000}
                    value={reqNotes}
                    onChange={(e) => setReqNotes(e.target.value)}
                    placeholder="e.g., Updating website positioning, preparing a 90-day Q2 launch plan, or drafting donor appeals..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:border-rose-500 resize-y"
                  />
                </div>

                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Already have an invite?{' '}
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="text-slate-800 hover:text-rose-600 font-bold underline underline-offset-2 cursor-pointer"
                    >
                      Sign in with Google
                    </button>
                    .
                  </p>

                  <button
                    type="submit"
                    disabled={isSubmittingRequest}
                    className="px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isSubmittingRequest ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <span>Request an Invite</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
