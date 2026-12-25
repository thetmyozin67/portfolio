import { useEffect, useState, type FormEvent } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  GraduationCap,
  Inbox,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Pencil,
  Plus,
  Save,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCircle,
  X,
} from 'lucide-react';
import { auth, googleProvider, isDeskOwnerEmail } from '../lib/firebase';
import {
  createSafeId,
  deleteEducation,
  deleteExperience,
  deleteHighlight,
  deleteInquiry,
  deleteLanguage,
  deleteProject,
  deleteSkill,
  saveEducation,
  saveExperience,
  saveHighlight,
  saveLanguage,
  saveProject,
  saveSiteConfig,
  saveSkill,
  seedDefaultPortfolio,
  seedDefaultProjects,
  subscribeToInquiries,
  updateInquiryStatus,
} from '../lib/portfolioService';
import {
  formatAgeDisplay,
  IMAGE_PRESETS,
  resolveAssetUrl,
  SKILL_CATEGORY_META,
  USER_PORTRAIT_PATH,
  type EducationItem,
  type ExperienceItem,
  type HighlightItem,
  type InquiryItem,
  type InquiryStatus,
  type LanguageItem,
  type PortfolioData,
  type ProjectItem,
  type SiteConfig,
  type SkillCategory,
  type SkillItem,
} from '../types/portfolio';

type DeskTab =
  | 'overview'
  | 'profile'
  | 'highlights'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'contact'
  | 'messages';

interface StudioDeskProps {
  data: PortfolioData;
  user: User | null;
  authReady: boolean;
  onViewSite: () => void;
}

const DESK_NAV: { id: DeskTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'profile', label: 'Profile & Hero', icon: UserCircle },
  { id: 'highlights', label: 'Highlights', icon: Sparkles },
  { id: 'experience', label: 'Experience', icon: Briefcase },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'skills', label: 'Skills & Tools', icon: Layers },
  { id: 'education', label: 'Education & Lang', icon: GraduationCap },
  { id: 'contact', label: 'Contact & Layout', icon: Settings2 },
  { id: 'messages', label: 'Messages', icon: Inbox },
];

const EMPTY_HIGHLIGHT: HighlightItem = {
  id: '',
  value: '',
  title: '',
  subtitle: '',
  order: 0,
};

const EMPTY_EXPERIENCE: ExperienceItem = {
  id: '',
  company: '',
  location: '',
  role: '',
  period: '',
  layoutMode: 'bullets',
  splitLeftTitle: '',
  splitLeftBody: '',
  splitRightTitle: '',
  splitRightBody: '',
  bullets: [''],
  order: 0,
  visible: true,
};

const EMPTY_PROJECT: ProjectItem = {
  id: '',
  title: '',
  organization: '',
  period: '',
  category: 'procurement',
  outcome: '',
  summary: '',
  highlights: [''],
  imageUrl: '',
  linkUrl: '',
  linkLabel: '',
  order: 0,
  visible: true,
};

const EMPTY_SKILL: SkillItem = {
  id: '',
  name: '',
  context: '',
  category: 'procurement',
  order: 0,
  visible: true,
};

const EMPTY_EDUCATION: EducationItem = {
  id: '',
  institution: '',
  period: '',
  detail: '',
  order: 0,
  visible: true,
};

const EMPTY_LANGUAGE: LanguageItem = {
  id: '',
  name: '',
  proficiency: '',
  order: 0,
};

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3.5">
      <div>
        <p className="text-sm font-medium text-slate-900">{label}</p>
        <p className="text-xs text-slate-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 ${
          checked ? 'bg-[#2563EB]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function StudioDesk({ data, user, authReady, onViewSite }: StudioDeskProps) {
  const [activeTab, setActiveTab] = useState<DeskTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Config drafts (Profile + Contact/Layout)
  const [configDraft, setConfigDraft] = useState<SiteConfig>(data.config);
  const [configDirty, setConfigDirty] = useState(false);

  // Entity editors
  const [highlightDraft, setHighlightDraft] = useState<HighlightItem | null>(null);
  const [expDraft, setExpDraft] = useState<ExperienceItem | null>(null);
  const [projectDraft, setProjectDraft] = useState<ProjectItem | null>(null);
  const [skillDraft, setSkillDraft] = useState<SkillItem | null>(null);
  const [eduDraft, setEduDraft] = useState<EducationItem | null>(null);
  const [langDraft, setLangDraft] = useState<LanguageItem | null>(null);
  const [confirmSeed, setConfirmSeed] = useState(false);

  // Inquiries inbox
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [inquiryFilter, setInquiryFilter] = useState<'all' | InquiryStatus>('all');
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const isOwner = isDeskOwnerEmail(user?.email, user?.emailVerified);

  useEffect(() => {
    if (!configDirty) {
      setConfigDraft(data.config);
    }
  }, [data.config, configDirty]);

  useEffect(() => {
    if (!authReady || !isOwner) {
      setInquiries([]);
      return;
    }
    const unsub = subscribeToInquiries(
      (items) => {
        setInquiries(items);
        setInquiryError(null);
      },
      (err) => {
        setInquiryError(err instanceof Error ? err.message : 'Unable to load messages.');
      },
    );
    return unsub;
  }, [authReady, isOwner]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.text === text ? null : prev));
    }, 3000);
  };

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const updateConfigField = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => {
    setConfigDirty(true);
    setConfigDraft((prev) => ({ ...prev, [key]: value }));
  };

  const ensureDatabaseSeededIfEmpty = async () => {
    if (!data.isFromDatabase) {
      await seedDefaultPortfolio();
    }
  };

  const handleSaveConfig = async (e?: FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await saveSiteConfig(configDraft);
      setConfigDirty(false);
      showNotice('success', 'Site configuration saved and published live.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to save configuration.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSaving(true);
    try {
      await seedDefaultPortfolio();
      setConfigDirty(false);
      setConfirmSeed(false);
      showNotice('success', 'Initial portfolio data loaded to database.');
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to initialize data.');
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setSaving(true);
    try {
      await fn();
      showNotice('success', successText);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setSaving(false);
    }
  };

  const moveItemOrder = async <T extends { id: string; order: number }>(
    list: T[],
    index: number,
    direction: -1 | 1,
    saveFn: (item: T, isNew: boolean) => Promise<void>,
  ) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    await ensureDatabaseSeededIfEmpty();
    const current = list[index];
    const neighbor = list[targetIndex];
    const currentOrder = neighbor.order === current.order ? targetIndex : neighbor.order;
    const neighborOrder = neighbor.order === current.order ? index : current.order;
    await runAction(async () => {
      await Promise.all([
        saveFn({ ...current, order: currentOrder }, false),
        saveFn({ ...neighbor, order: neighborOrder }, false),
      ]);
    }, 'Order updated.');
  };

  // Loading auth state
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-[#1E3A8A]" />
          <p className="mt-3 text-sm text-slate-600">Loading Studio Desk...</p>
        </div>
      </div>
    );
  }

  // Sign-In Gate
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 sm:p-10">
          <div className="flex items-center justify-between">
            <span className="text-lg font-bold tracking-tight text-[#1E3A8A]">Studio Desk</span>
            <button
              type="button"
              onClick={onViewSite}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#1E3A8A]"
            >
              <span>View Site</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900">
            Owner sign-in
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Sign in with your authorized Google account to edit portfolio content, toggle sections,
            swap images, and review incoming messages.
          </p>

          {authError && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {authError}
            </p>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleSignIn}
            className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB] disabled:opacity-60"
          >
            <span>{authBusy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
          </button>

          <button
            type="button"
            onClick={onViewSite}
            className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Return to portfolio
          </button>
        </div>
      </div>
    );
  }

  // Unauthorized Account Gate
  if (!isOwner) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">Access restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            The signed-in account <span className="font-mono text-slate-800">{user.email}</span> is
            not authorized to manage Studio Desk.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign out &amp; switch account</span>
            </button>
            <button
              type="button"
              onClick={onViewSite}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View live portfolio
            </button>
          </div>
        </div>
      </div>
    );
  }

  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const filteredInquiries =
    inquiryFilter === 'all' ? inquiries : inquiries.filter((i) => i.status === inquiryFilter);
  const currentTabMeta = DESK_NAV.find((n) => n.id === activeTab) ?? DESK_NAV[0];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="px-3 pb-5 pt-2">
          <p className="text-lg font-bold tracking-tight text-[#1E3A8A]">Studio Desk</p>
          <p className="mt-0.5 text-xs text-slate-500 truncate">{configDraft.name}</p>
        </div>

        <nav className="space-y-1" aria-label="Studio Desk navigation">
          {DESK_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`flex min-h-[40px] w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-[#1E3A8A]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[#2563EB]' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{item.label}</span>
                </span>
                {item.id === 'messages' && newInquiriesCount > 0 && (
                  <span className="font-mono text-xs font-semibold text-[#2563EB] tabular-nums">
                    {newInquiriesCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4">
        <div className="px-3 pb-3">
          <p className="truncate text-xs font-medium text-slate-800">{user.displayName || 'Owner'}</p>
          <p className="truncate font-mono text-[11px] text-slate-500">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <LogOut className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block lg:sticky lg:top-0 lg:h-screen">
          {renderSidebarContent()}
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 w-64 max-w-[82vw] bg-white shadow-xl">
              {renderSidebarContent()}
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar Contract */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open Studio Desk menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-slate-500 sm:inline whitespace-nowrap">
                  Studio Desk
                </span>
                <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-slate-900">
                  {currentTabMeta.label}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {configDirty && (activeTab === 'profile' || activeTab === 'contact') && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveConfig()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#1E3A8A] disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={onViewSite}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:border-[#2563EB] hover:text-[#1E3A8A]"
              >
                <span>View Live Site</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
            {notice && (
              <div
                role="status"
                className={`mb-6 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
                  notice.type === 'success'
                    ? 'border-blue-200 bg-blue-50 text-[#1E3A8A]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  {notice.type === 'success' && <Check className="h-4 w-4 shrink-0" />}
                  {notice.text}
                </span>
                <button
                  type="button"
                  onClick={() => setNotice(null)}
                  className="text-current opacity-60 hover:opacity-100"
                  aria-label="Dismiss message"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                    Portfolio Overview
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Every edit made inside Studio Desk syncs directly to the live client site in
                    real time.
                  </p>
                </div>

                {!data.isFromDatabase && (
                  <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="flex items-center gap-2 text-base font-semibold text-[#1E3A8A]">
                        <Database className="h-4 w-4" aria-hidden="true" />
                        <span>Initialize live database</span>
                      </h2>
                      <p className="mt-1 text-sm text-slate-700">
                        Your live site is currently showing starter content. Click once to save
                        your portrait, experiences, skills, and contact info into Firestore so you
                        can manage them dynamically.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleSeedDefaults}
                      className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white whitespace-nowrap hover:bg-[#2563EB] disabled:opacity-60"
                    >
                      {saving ? 'Loading...' : 'Load Initial Data'}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">Experiences</p>
                    <p className="mt-2 font-mono text-2xl font-semibold text-[#1E3A8A] tabular-nums">
                      {data.experiences.length}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {data.experiences.filter((e) => e.visible).length} visible
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">Projects</p>
                    <p className="mt-2 font-mono text-2xl font-semibold text-[#1E3A8A] tabular-nums">
                      {data.projects.length}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {data.projects.filter((p) => p.visible).length} visible
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">Skills &amp; Tools</p>
                    <p className="mt-2 font-mono text-2xl font-semibold text-[#1E3A8A] tabular-nums">
                      {data.skills.length}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {data.skills.filter((s) => s.visible).length} visible
                    </p>
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-medium text-slate-500">New Messages</p>
                    <p className="mt-2 font-mono text-2xl font-semibold text-[#1E3A8A] tabular-nums">
                      {newInquiriesCount}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {inquiries.length} total received
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h2 className="text-base font-semibold text-slate-900">Quick edit shortcuts</h2>
                    <div className="mt-4 divide-y divide-slate-100">
                      {[
                        { tab: 'profile' as DeskTab, title: 'Profile & Hero Photo', sub: 'Name, bio, tagline, portrait image' },
                        { tab: 'experience' as DeskTab, title: 'Work Experience', sub: 'Add, hide, reorder, or edit roles' },
                        { tab: 'projects' as DeskTab, title: 'Sample Projects', sub: 'Showcase case studies & links' },
                        { tab: 'skills' as DeskTab, title: 'Skills & Tools', sub: 'Organize procurement, QC & sales skills' },
                        { tab: 'contact' as DeskTab, title: 'Contact & Section Toggles', sub: 'Phone, email & page section visibility' },
                      ].map((row) => (
                        <button
                          key={row.tab}
                          type="button"
                          onClick={() => setActiveTab(row.tab)}
                          className="flex w-full items-center justify-between py-3.5 text-left transition-colors hover:text-[#1E3A8A]"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">{row.title}</p>
                            <p className="text-xs text-slate-500">{row.sub}</p>
                          </div>
                          <ArrowUp className="h-4 w-4 rotate-90 text-slate-400" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <h2 className="text-base font-semibold text-slate-900">Active hero preview</h2>
                    <div className="mt-4 flex items-center gap-4">
                      <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <img
                          src={resolveAssetUrl(data.config.heroImageUrl || USER_PORTRAIT_PATH)}
                          alt="Current hero preview"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-slate-900">
                          {data.config.name}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                          {data.config.tagline}
                        </p>
                        <p className="mt-2 font-mono text-[11px] text-slate-500">
                          {data.isFromDatabase ? 'Synced with Firestore' : 'Using default seed'}
                        </p>
                      </div>
                    </div>

                    {data.isFromDatabase && (
                      <div className="mt-6 border-t border-slate-100 pt-4">
                        {confirmSeed ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-slate-600">Reset all sections to initial content?</span>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={handleSeedDefaults}
                              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                            >
                              Confirm Reset
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmSeed(false)}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmSeed(true)}
                            className="text-xs font-medium text-slate-500 hover:text-slate-800"
                          >
                            Restore starter defaults...
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* PROFILE & HERO TAB */}
            {activeTab === 'profile' && (
              <form onSubmit={handleSaveConfig} className="space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Profile &amp; Hero
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Control the headline, bio, portrait photo, and operations banner on the main
                      portfolio.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Save Profile'}</span>
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Full Name</label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={configDraft.name}
                        onChange={(e) => updateConfigField('name', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Top Bar Brand Label
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={configDraft.brandLabel}
                        onChange={(e) => updateConfigField('brandLabel', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Role Tagline (separate with |)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={configDraft.tagline}
                      onChange={(e) => updateConfigField('tagline', e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Location</label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={configDraft.location}
                        onChange={(e) => updateConfigField('location', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Date of Birth (auto-calculates age)
                      </label>
                      <input
                        type="date"
                        maxLength={40}
                        value={/^\d{4}-\d{2}-\d{2}$/.test(configDraft.ageLabel) ? configDraft.ageLabel : ''}
                        onChange={(e) => updateConfigField('ageLabel', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      {configDraft.ageLabel && (
                        <p className="mt-1 text-[11px] text-slate-500">
                          Displayed on site as:{' '}
                          <span className="font-medium text-[#1E3A8A]">
                            {formatAgeDisplay(configDraft.ageLabel)}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Professional Summary
                    </label>
                    <textarea
                      rows={4}
                      required
                      maxLength={1000}
                      value={configDraft.summary}
                      onChange={(e) => updateConfigField('summary', e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Imagery Panel */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-6">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Hero Portrait Image</h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Choose a built-in preset or paste a public HTTPS image URL.
                    </p>
                    <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
                      <div className="h-36 w-28 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        {configDraft.heroImageUrl ? (
                          <img
                            src={resolveAssetUrl(configDraft.heroImageUrl)}
                            alt="Hero portrait preview"
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                            No image
                          </div>
                        )}
                      </div>
                      <div className="flex-1 space-y-3">
                        <input
                          type="text"
                          maxLength={500}
                          value={configDraft.heroImageUrl}
                          onChange={(e) => updateConfigField('heroImageUrl', e.target.value)}
                          placeholder="/assets/images/profile-portrait.jpg or https://..."
                          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-[#2563EB] focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-2">
                          {IMAGE_PRESETS.map((preset) => (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() => updateConfigField('heroImageUrl', preset.url)}
                              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                                configDraft.heroImageUrl === preset.url
                                  ? 'border-[#2563EB] bg-blue-50 text-[#1E3A8A]'
                                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              }`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-6">
                    <h2 className="text-base font-semibold text-slate-900">
                      Experience Banner Image &amp; Caption
                    </h2>
                    <div className="mt-3 space-y-3">
                      <input
                        type="text"
                        maxLength={500}
                        value={configDraft.warehouseImageUrl}
                        onChange={(e) => updateConfigField('warehouseImageUrl', e.target.value)}
                        placeholder="https://... or /src/assets/images/..."
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={240}
                        value={configDraft.warehouseCaption}
                        onChange={(e) => updateConfigField('warehouseCaption', e.target.value)}
                        placeholder="Caption overlaid on the banner"
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* HIGHLIGHTS TAB */}
            {activeTab === 'highlights' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Hero Highlights
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Up to 4 key metric callouts shown directly beneath the hero section.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setHighlightDraft({
                        ...EMPTY_HIGHLIGHT,
                        id: createSafeId('hl'),
                        order: data.highlights.length,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Highlight</span>
                  </button>
                </div>

                {highlightDraft && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const isNew = !data.highlights.some((h) => h.id === highlightDraft.id);
                      await ensureDatabaseSeededIfEmpty();
                      await runAction(
                        () => saveHighlight(highlightDraft, isNew),
                        'Highlight saved.',
                      );
                      setHighlightDraft(null);
                    }}
                    className="rounded-2xl border border-blue-200 bg-white p-6 space-y-4"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      {data.highlights.some((h) => h.id === highlightDraft.id)
                        ? 'Edit Highlight'
                        : 'New Highlight'}
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        maxLength={40}
                        placeholder="Value (e.g. 15)"
                        value={highlightDraft.value}
                        onChange={(e) =>
                          setHighlightDraft({ ...highlightDraft, value: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        maxLength={80}
                        placeholder="Title (e.g. Sub-Dealers)"
                        value={highlightDraft.title}
                        onChange={(e) =>
                          setHighlightDraft({ ...highlightDraft, title: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="Subtitle"
                        value={highlightDraft.subtitle}
                        onChange={(e) =>
                          setHighlightDraft({ ...highlightDraft, subtitle: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                      >
                        Save Highlight
                      </button>
                      <button
                        type="button"
                        onClick={() => setHighlightDraft(null)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {data.highlights.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="font-mono text-lg font-semibold text-[#1E3A8A] tabular-nums">
                          {item.value}
                        </p>
                        <p className="text-sm font-medium text-slate-900">
                          {item.title}{' '}
                          {item.subtitle && (
                            <span className="font-normal text-slate-500">· {item.subtitle}</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0 || saving}
                          onClick={() =>
                            moveItemOrder(data.highlights, idx, -1, saveHighlight)
                          }
                          aria-label="Move up"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.highlights.length - 1 || saving}
                          onClick={() =>
                            moveItemOrder(data.highlights, idx, 1, saveHighlight)
                          }
                          aria-label="Move down"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setHighlightDraft(item)}
                          aria-label="Edit highlight"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(() => deleteHighlight(item.id), 'Highlight deleted.');
                          }}
                          aria-label="Delete highlight"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {data.highlights.length === 0 && (
                    <p className="p-8 text-center text-sm text-slate-500">
                      No highlights yet. Click “Add Highlight” to create one.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* EXPERIENCE TAB */}
            {activeTab === 'experience' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Work Experience
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Manage roles, descriptions, visibility, and display order.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setExpDraft({
                        ...EMPTY_EXPERIENCE,
                        id: createSafeId('exp'),
                        order: data.experiences.length,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Role</span>
                  </button>
                </div>

                {expDraft && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const isNew = !data.experiences.some((x) => x.id === expDraft.id);
                      await ensureDatabaseSeededIfEmpty();
                      await runAction(() => saveExperience(expDraft, isNew), 'Experience saved.');
                      setExpDraft(null);
                    }}
                    className="rounded-2xl border border-blue-200 bg-white p-6 space-y-4"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      {data.experiences.some((x) => x.id === expDraft.id)
                        ? 'Edit Experience'
                        : 'New Experience'}
                    </h2>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="Company Name"
                        value={expDraft.company}
                        onChange={(e) => setExpDraft({ ...expDraft, company: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="Location"
                        value={expDraft.location}
                        onChange={(e) => setExpDraft({ ...expDraft, location: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="Role Title"
                        value={expDraft.role}
                        onChange={(e) => setExpDraft({ ...expDraft, role: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        placeholder="Period (e.g. Present or Dec 2023 – Jan 2025)"
                        value={expDraft.period}
                        onChange={(e) => setExpDraft({ ...expDraft, period: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-slate-600">Card Layout:</span>
                      {(['bullets', 'split'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setExpDraft({ ...expDraft, layoutMode: mode })}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                            expDraft.layoutMode === mode
                              ? 'border-[#2563EB] bg-blue-50 text-[#1E3A8A]'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          {mode === 'bullets' ? 'Bullet List' : 'Two-Column Split'}
                        </button>
                      ))}
                    </div>

                    {expDraft.layoutMode === 'split' ? (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="Left heading"
                            value={expDraft.splitLeftTitle}
                            onChange={(e) =>
                              setExpDraft({ ...expDraft, splitLeftTitle: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                          />
                          <textarea
                            rows={4}
                            maxLength={800}
                            placeholder="Left column description"
                            value={expDraft.splitLeftBody}
                            onChange={(e) =>
                              setExpDraft({ ...expDraft, splitLeftBody: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                        <div className="space-y-2">
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="Right heading"
                            value={expDraft.splitRightTitle}
                            onChange={(e) =>
                              setExpDraft({ ...expDraft, splitRightTitle: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                          />
                          <textarea
                            rows={4}
                            maxLength={800}
                            placeholder="Right column description"
                            value={expDraft.splitRightBody}
                            onChange={(e) =>
                              setExpDraft({ ...expDraft, splitRightBody: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <label className="block text-xs font-medium text-slate-600">
                          Key Points (one per line, max 10)
                        </label>
                        <textarea
                          rows={4}
                          value={expDraft.bullets.join('\n')}
                          onChange={(e) =>
                            setExpDraft({
                              ...expDraft,
                              bullets: e.target.value.split('\n').slice(0, 10),
                            })
                          }
                          placeholder="Consistently met monthly sales targets..."
                          className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                      >
                        Save Experience
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpDraft(null)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {data.experiences.map((exp, idx) => (
                    <div
                      key={exp.id}
                      className={`flex flex-col gap-4 rounded-2xl border bg-white p-5 sm:flex-row sm:items-center sm:justify-between ${
                        exp.visible ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-70'
                      }`}
                    >
                      <div>
                        <p className="text-xs text-slate-500">
                          {exp.company} · <span className="font-mono">{exp.period}</span>
                          {!exp.visible && ' · Hidden'}
                        </p>
                        <p className="mt-0.5 text-base font-semibold text-slate-900">{exp.role}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {exp.layoutMode === 'split'
                            ? 'Two-column split layout'
                            : `${exp.bullets.length} bullet points`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(
                              () => saveExperience({ ...exp, visible: !exp.visible }, false),
                              exp.visible ? 'Role hidden from live site.' : 'Role shown on live site.',
                            );
                          }}
                          aria-label={exp.visible ? 'Hide role' : 'Show role'}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          {exp.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0 || saving}
                          onClick={() => moveItemOrder(data.experiences, idx, -1, saveExperience)}
                          aria-label="Move up"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.experiences.length - 1 || saving}
                          onClick={() => moveItemOrder(data.experiences, idx, 1, saveExperience)}
                          aria-label="Move down"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpDraft(exp)}
                          aria-label="Edit role"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(() => deleteExperience(exp.id), 'Role deleted.');
                          }}
                          aria-label="Delete role"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PROJECTS TAB */}
            {activeTab === 'projects' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Sample Projects
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Manage operational case studies, trackers, sample links, visibility, and
                      display order.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {data.isFromDatabase && data.projects.length === 0 && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() =>
                          runAction(seedDefaultProjects, 'Sample projects loaded into database.')
                        }
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-[#1E3A8A] hover:bg-blue-100 disabled:opacity-60"
                      >
                        <Database className="h-4 w-4" aria-hidden="true" />
                        <span>Load Sample Projects</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setProjectDraft({
                          ...EMPTY_PROJECT,
                          id: createSafeId('prj'),
                          order: data.projects.length,
                        })
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Project</span>
                    </button>
                  </div>
                </div>

                {projectDraft && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const isNew = !data.projects.some((p) => p.id === projectDraft.id);
                      await ensureDatabaseSeededIfEmpty();
                      await runAction(() => saveProject(projectDraft, isNew), 'Project saved.');
                      setProjectDraft(null);
                    }}
                    className="space-y-4 rounded-2xl border border-blue-200 bg-white p-6"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      {data.projects.some((p) => p.id === projectDraft.id)
                        ? 'Edit Project'
                        : 'New Sample Project'}
                    </h2>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        maxLength={120}
                        placeholder="Project Title"
                        value={projectDraft.title}
                        onChange={(e) =>
                          setProjectDraft({ ...projectDraft, title: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none sm:col-span-2"
                      />
                      <input
                        type="text"
                        maxLength={100}
                        placeholder="Organization (e.g. C4E)"
                        value={projectDraft.organization}
                        onChange={(e) =>
                          setProjectDraft({ ...projectDraft, organization: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={60}
                        placeholder="Period (e.g. 2025 – Present)"
                        value={projectDraft.period}
                        onChange={(e) =>
                          setProjectDraft({ ...projectDraft, period: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <select
                        value={projectDraft.category}
                        onChange={(e) =>
                          setProjectDraft({
                            ...projectDraft,
                            category: e.target.value as SkillCategory,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      >
                        {(Object.keys(SKILL_CATEGORY_META) as SkillCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {SKILL_CATEGORY_META[cat].title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={80}
                        placeholder="Key Outcome (e.g. 15 new sub-dealers)"
                        value={projectDraft.outcome}
                        onChange={(e) =>
                          setProjectDraft({ ...projectDraft, outcome: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600">Summary</label>
                      <textarea
                        rows={3}
                        required
                        maxLength={600}
                        placeholder="Short overview of what this project or workflow accomplished..."
                        value={projectDraft.summary}
                        onChange={(e) =>
                          setProjectDraft({ ...projectDraft, summary: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600">
                        Highlights (one per line, max 8)
                      </label>
                      <textarea
                        rows={4}
                        value={projectDraft.highlights.join('\n')}
                        onChange={(e) =>
                          setProjectDraft({
                            ...projectDraft,
                            highlights: e.target.value.split('\n').slice(0, 8),
                          })
                        }
                        placeholder="Verified incoming shipments before logging into inventory..."
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          Image URL (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          placeholder="https://... or /assets/images/..."
                          value={projectDraft.imageUrl}
                          onChange={(e) =>
                            setProjectDraft({ ...projectDraft, imageUrl: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          Sample Link URL (optional)
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          placeholder="https://docs.google.com/..."
                          value={projectDraft.linkUrl}
                          onChange={(e) =>
                            setProjectDraft({ ...projectDraft, linkUrl: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-xs focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600">
                          Link Button Label
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          placeholder="Open Sample Sheet"
                          value={projectDraft.linkLabel}
                          onChange={(e) =>
                            setProjectDraft({ ...projectDraft, linkLabel: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                      >
                        Save Project
                      </button>
                      <button
                        type="button"
                        onClick={() => setProjectDraft(null)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-3">
                  {data.projects.map((project, idx) => (
                    <div
                      key={project.id}
                      className={`flex flex-col gap-4 rounded-2xl border bg-white p-5 sm:flex-row sm:items-center sm:justify-between ${
                        project.visible
                          ? 'border-slate-200'
                          : 'border-dashed border-slate-300 opacity-70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-slate-500">
                          {SKILL_CATEGORY_META[project.category].label}
                          {project.organization && ` · ${project.organization}`}
                          {project.period && ` · ${project.period}`}
                          {!project.visible && ' · Hidden'}
                        </p>
                        <p className="mt-0.5 truncate text-base font-semibold text-slate-900">
                          {project.title}
                        </p>
                        {project.outcome && (
                          <p className="mt-0.5 text-xs font-medium text-[#1E3A8A]">
                            {project.outcome}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(
                              () => saveProject({ ...project, visible: !project.visible }, false),
                              project.visible
                                ? 'Project hidden from live site.'
                                : 'Project shown on live site.',
                            );
                          }}
                          aria-label={project.visible ? 'Hide project' : 'Show project'}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          {project.visible ? (
                            <Eye className="h-4 w-4" />
                          ) : (
                            <EyeOff className="h-4 w-4" />
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0 || saving}
                          onClick={() => moveItemOrder(data.projects, idx, -1, saveProject)}
                          aria-label="Move up"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.projects.length - 1 || saving}
                          onClick={() => moveItemOrder(data.projects, idx, 1, saveProject)}
                          aria-label="Move down"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setProjectDraft(project)}
                          aria-label="Edit project"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(() => deleteProject(project.id), 'Project deleted.');
                          }}
                          aria-label="Delete project"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {data.projects.length === 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                      <FolderKanban className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="mt-3 text-sm font-medium text-slate-700">
                        No sample projects yet
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Click “Load Sample Projects” to add 4 ready-to-edit case studies, or add
                        your own.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SKILLS TAB */}
            {activeTab === 'skills' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Skills &amp; Tools
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Add, edit, toggle visibility, or reorganize skills across categories.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSkillDraft({
                        ...EMPTY_SKILL,
                        id: createSafeId('sk'),
                        order: data.skills.length,
                      })
                    }
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Add Skill</span>
                  </button>
                </div>

                {skillDraft && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const isNew = !data.skills.some((s) => s.id === skillDraft.id);
                      await ensureDatabaseSeededIfEmpty();
                      await runAction(() => saveSkill(skillDraft, isNew), 'Skill saved.');
                      setSkillDraft(null);
                    }}
                    className="rounded-2xl border border-blue-200 bg-white p-6 space-y-4"
                  >
                    <h2 className="text-base font-semibold text-slate-900">
                      {data.skills.some((s) => s.id === skillDraft.id) ? 'Edit Skill' : 'New Skill'}
                    </h2>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        maxLength={80}
                        placeholder="Skill or Tool"
                        value={skillDraft.name}
                        onChange={(e) => setSkillDraft({ ...skillDraft, name: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        maxLength={120}
                        placeholder="Short context"
                        value={skillDraft.context}
                        onChange={(e) => setSkillDraft({ ...skillDraft, context: e.target.value })}
                        className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <select
                        value={skillDraft.category}
                        onChange={(e) =>
                          setSkillDraft({
                            ...skillDraft,
                            category: e.target.value as SkillCategory,
                          })
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      >
                        {(Object.keys(SKILL_CATEGORY_META) as SkillCategory[]).map((cat) => (
                          <option key={cat} value={cat}>
                            {SKILL_CATEGORY_META[cat].title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                      >
                        Save Skill
                      </button>
                      <button
                        type="button"
                        onClick={() => setSkillDraft(null)}
                        className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  {data.skills.map((skill, idx) => (
                    <div
                      key={skill.id}
                      className={`flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
                        !skill.visible ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">
                          {skill.name}
                          {!skill.visible && (
                            <span className="ml-2 text-xs text-slate-400">· Hidden</span>
                          )}
                        </p>
                        <p className="text-xs text-slate-500">
                          {SKILL_CATEGORY_META[skill.category].label}
                          {skill.context ? ` · ${skill.context}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(
                              () => saveSkill({ ...skill, visible: !skill.visible }, false),
                              skill.visible ? 'Skill hidden.' : 'Skill shown.',
                            );
                          }}
                          aria-label={skill.visible ? 'Hide skill' : 'Show skill'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                        >
                          {skill.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0 || saving}
                          onClick={() => moveItemOrder(data.skills, idx, -1, saveSkill)}
                          aria-label="Move up"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === data.skills.length - 1 || saving}
                          onClick={() => moveItemOrder(data.skills, idx, 1, saveSkill)}
                          aria-label="Move down"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSkillDraft(skill)}
                          aria-label="Edit skill"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            await ensureDatabaseSeededIfEmpty();
                            await runAction(() => deleteSkill(skill.id), 'Skill deleted.');
                          }}
                          aria-label="Delete skill"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* EDUCATION & LANGUAGES TAB */}
            {activeTab === 'education' && (
              <div className="space-y-8">
                {/* Education */}
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Education &amp; Languages
                      </h1>
                      <p className="mt-1 text-sm text-slate-600">
                        Update academic milestones and language proficiency.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setEduDraft({
                          ...EMPTY_EDUCATION,
                          id: createSafeId('edu'),
                          order: data.education.length,
                        })
                      }
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white hover:bg-[#2563EB]"
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      <span>Add Education</span>
                    </button>
                  </div>

                  {eduDraft && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const isNew = !data.education.some((x) => x.id === eduDraft.id);
                        await ensureDatabaseSeededIfEmpty();
                        await runAction(() => saveEducation(eduDraft, isNew), 'Education saved.');
                        setEduDraft(null);
                      }}
                      className="rounded-2xl border border-blue-200 bg-white p-6 space-y-4"
                    >
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <input
                          type="text"
                          required
                          maxLength={160}
                          placeholder="Institution / Degree"
                          value={eduDraft.institution}
                          onChange={(e) =>
                            setEduDraft({ ...eduDraft, institution: e.target.value })
                          }
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={60}
                          placeholder="Period / Status"
                          value={eduDraft.period}
                          onChange={(e) => setEduDraft({ ...eduDraft, period: e.target.value })}
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        maxLength={300}
                        placeholder="Details (optional)"
                        value={eduDraft.detail}
                        onChange={(e) => setEduDraft({ ...eduDraft, detail: e.target.value })}
                        className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                        >
                          Save Entry
                        </button>
                        <button
                          type="button"
                          onClick={() => setEduDraft(null)}
                          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {data.education.map((edu, idx) => (
                      <div
                        key={edu.id}
                        className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {edu.institution}
                            {edu.period && (
                              <span className="ml-2 font-mono text-xs font-normal text-slate-500">
                                · {edu.period}
                              </span>
                            )}
                          </p>
                          {edu.detail && <p className="mt-1 text-xs text-slate-600">{edu.detail}</p>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0 || saving}
                            onClick={() => moveItemOrder(data.education, idx, -1, saveEducation)}
                            aria-label="Move up"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === data.education.length - 1 || saving}
                            onClick={() => moveItemOrder(data.education, idx, 1, saveEducation)}
                            aria-label="Move down"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEduDraft(edu)}
                            aria-label="Edit education"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              await ensureDatabaseSeededIfEmpty();
                              await runAction(() => deleteEducation(edu.id), 'Education deleted.');
                            }}
                            aria-label="Delete education"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Languages */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">Languages</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setLangDraft({
                          ...EMPTY_LANGUAGE,
                          id: createSafeId('lang'),
                          order: data.languages.length,
                        })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Language</span>
                    </button>
                  </div>

                  {langDraft && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const isNew = !data.languages.some((l) => l.id === langDraft.id);
                        await ensureDatabaseSeededIfEmpty();
                        await runAction(() => saveLanguage(langDraft, isNew), 'Language saved.');
                        setLangDraft(null);
                      }}
                      className="flex flex-col gap-3 rounded-2xl border border-blue-200 bg-white p-5 sm:flex-row sm:items-center"
                    >
                      <input
                        type="text"
                        required
                        maxLength={60}
                        placeholder="Language"
                        value={langDraft.name}
                        onChange={(e) => setLangDraft({ ...langDraft, name: e.target.value })}
                        className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        placeholder="Proficiency (e.g. Native)"
                        value={langDraft.proficiency}
                        onChange={(e) =>
                          setLangDraft({ ...langDraft, proficiency: e.target.value })
                        }
                        className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={saving}
                          className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1E3A8A]"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setLangDraft(null)}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {data.languages.map((lang) => (
                      <div
                        key={lang.id}
                        className="flex items-center justify-between px-5 py-3.5"
                      >
                        <div>
                          <span className="text-sm font-medium text-slate-900">{lang.name}</span>
                          <span className="ml-2 text-xs text-slate-500">· {lang.proficiency}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setLangDraft(lang)}
                            aria-label="Edit language"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={async () => {
                              await ensureDatabaseSeededIfEmpty();
                              await runAction(() => deleteLanguage(lang.id), 'Language deleted.');
                            }}
                            aria-label="Delete language"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* CONTACT & LAYOUT TAB */}
            {activeTab === 'contact' && (
              <form onSubmit={handleSaveConfig} className="space-y-6">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                      Contact &amp; Section Layout
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Manage contact details, footer copy, and turn any portfolio section on or off.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#2563EB] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>{saving ? 'Saving...' : 'Save Settings'}</span>
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
                  <h2 className="text-base font-semibold text-slate-900">Public Contact Details</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Email</label>
                      <input
                        type="email"
                        maxLength={120}
                        value={configDraft.email}
                        onChange={(e) => updateConfigField('email', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Primary Phone
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={configDraft.primaryPhone}
                        onChange={(e) => updateConfigField('primaryPhone', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Alternate Phone
                      </label>
                      <input
                        type="text"
                        maxLength={40}
                        value={configDraft.secondaryPhone}
                        onChange={(e) => updateConfigField('secondaryPhone', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 font-mono text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Contact Heading
                      </label>
                      <input
                        type="text"
                        maxLength={100}
                        value={configDraft.contactHeading}
                        onChange={(e) => updateConfigField('contactHeading', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Footer Note</label>
                      <input
                        type="text"
                        maxLength={120}
                        value={configDraft.footerNote}
                        onChange={(e) => updateConfigField('footerNote', e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Contact Lead Text
                    </label>
                    <textarea
                      rows={2}
                      maxLength={360}
                      value={configDraft.contactLead}
                      onChange={(e) => updateConfigField('contactLead', e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h2 className="text-base font-semibold text-slate-900">
                    Section Visibility Toggles
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Toggle sections on or off, then save to update the live portfolio immediately.
                  </p>
                  <div className="mt-4 divide-y divide-slate-100">
                    <ToggleRow
                      label="Hero Highlights Strip"
                      description="4-column summary row under the hero portrait"
                      checked={configDraft.showHighlights}
                      onChange={(v) => updateConfigField('showHighlights', v)}
                    />
                    <ToggleRow
                      label="Work Experience"
                      description="Career timeline cards"
                      checked={configDraft.showExperience}
                      onChange={(v) => updateConfigField('showExperience', v)}
                    />
                    <ToggleRow
                      label="Operations Banner Photo"
                      description="Wide architectural banner below experience cards"
                      checked={configDraft.showWarehouseBanner}
                      onChange={(v) => updateConfigField('showWarehouseBanner', v)}
                    />
                    <ToggleRow
                      label="Sample Projects"
                      description="Filterable project showcase and case study modal"
                      checked={configDraft.showProjects}
                      onChange={(v) => updateConfigField('showProjects', v)}
                    />
                    <ToggleRow
                      label="Skills & Tools"
                      description="Categorized capabilities section with filter tabs"
                      checked={configDraft.showSkills}
                      onChange={(v) => updateConfigField('showSkills', v)}
                    />
                    <ToggleRow
                      label="Education"
                      description="Academic history section"
                      checked={configDraft.showEducation}
                      onChange={(v) => updateConfigField('showEducation', v)}
                    />
                    <ToggleRow
                      label="Languages & Personal Details"
                      description="Right sidebar panel beside education"
                      checked={configDraft.showLanguages}
                      onChange={(v) => updateConfigField('showLanguages', v)}
                    />
                    <ToggleRow
                      label="Contact & Message Form"
                      description="Bottom contact band with click-to-copy and inquiry form"
                      checked={configDraft.showContact}
                      onChange={(v) => updateConfigField('showContact', v)}
                    />
                  </div>
                </div>
              </form>
            )}

            {/* MESSAGES INBOX TAB */}
            {activeTab === 'messages' && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">Messages</h1>
                    <p className="mt-1 text-sm text-slate-600">
                      Private inbox for inquiries sent through the public portfolio contact form.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1 rounded-xl bg-slate-200/70 p-1">
                    {(['all', 'new', 'reviewed', 'archived'] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => setInquiryFilter(status)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                          inquiryFilter === status
                            ? 'bg-white text-[#1E3A8A] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {inquiryError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    {inquiryError}
                  </p>
                )}

                <div className="space-y-3">
                  {filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-base font-semibold text-slate-900">
                              {inq.senderName}
                            </span>
                            <span className="text-xs text-slate-400">·</span>
                            <span className="font-mono text-xs text-[#1E3A8A]">
                              {inq.senderContact}
                            </span>
                          </div>
                          <p className="mt-1 text-xs capitalize text-slate-500">
                            Status: {inq.status}
                            {inq.createdAt?.seconds &&
                              ` · ${new Date(inq.createdAt.seconds * 1000).toLocaleDateString()}`}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {inq.status !== 'reviewed' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  () => updateInquiryStatus(inq.id, 'reviewed'),
                                  'Marked as reviewed.',
                                )
                              }
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#2563EB] hover:text-[#1E3A8A]"
                            >
                              Mark Reviewed
                            </button>
                          )}
                          {inq.status !== 'archived' && (
                            <button
                              type="button"
                              onClick={() =>
                                runAction(
                                  () => updateInquiryStatus(inq.id, 'archived'),
                                  'Message archived.',
                                )
                              }
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                            >
                              Archive
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              runAction(() => deleteInquiry(inq.id), 'Message deleted.')
                            }
                            aria-label="Delete message"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="mt-4 whitespace-pre-wrap border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-700">
                        {inq.message}
                      </p>
                    </div>
                  ))}

                  {filteredInquiries.length === 0 && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                      <Inbox className="mx-auto h-8 w-8 text-slate-300" aria-hidden="true" />
                      <p className="mt-3 text-sm font-medium text-slate-700">No messages here yet</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Messages submitted from your portfolio Contact section will appear in this
                        inbox.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
