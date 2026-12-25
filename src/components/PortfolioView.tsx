import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  Building2,
  Check,
  Copy,
  GraduationCap,
  Layers,
  Mail,
  MapPin,
  Menu,
  PackageCheck,
  Phone,
  Send,
  User,
  X,
} from 'lucide-react';
import { submitInquiry } from '../lib/portfolioService';
import {
  formatAgeDisplay,
  resolveAssetUrl,
  SKILL_CATEGORY_META,
  type PortfolioData,
  type ProjectItem,
  type SkillCategory,
} from '../types/portfolio';

interface PortfolioViewProps {
  data: PortfolioData;
  onOpenDesk: () => void;
}

const SKILL_FILTERS: { id: 'all' | SkillCategory; label: string }[] = [
  { id: 'all', label: 'All Skills' },
  { id: 'procurement', label: 'Procurement & ERP' },
  { id: 'warehouse', label: 'Warehouse & QC' },
  { id: 'sales', label: 'Sales & Office' },
];

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for restricted frames
    }
  }
  try {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.setAttribute('readonly', '');
    textArea.style.position = 'fixed';
    textArea.style.top = '-9999px';
    textArea.style.left = '-9999px';
    document.body.appendChild(textArea);
    textArea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textArea);
    return ok;
  } catch {
    return false;
  }
}

export function PortfolioView({ data, onOpenDesk }: PortfolioViewProps) {
  const { config, highlights, experiences, projects, skills, education, languages } = data;

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('about');
  const [projectFilter, setProjectFilter] = useState<'all' | SkillCategory>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);
  const [skillFilter, setSkillFilter] = useState<'all' | SkillCategory>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [warehouseImgFailed, setWarehouseImgFailed] = useState(false);

  // Inquiry form state
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [messageText, setMessageText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [config.heroImageUrl]);

  useEffect(() => {
    setWarehouseImgFailed(false);
  }, [config.warehouseImageUrl]);

  const visibleExperiences = experiences.filter((e) => e.visible);
  const visibleProjects = projects.filter((p) => p.visible);
  const visibleSkills = skills.filter((s) => s.visible);
  const visibleEducation = education.filter((e) => e.visible);

  const filteredProjects =
    projectFilter === 'all'
      ? visibleProjects
      : visibleProjects.filter((p) => p.category === projectFilter);

  const navLinks = [
    { id: 'about', label: 'About', show: true },
    { id: 'experience', label: 'Experience', show: config.showExperience && visibleExperiences.length > 0 },
    { id: 'projects', label: 'Projects', show: config.showProjects && visibleProjects.length > 0 },
    { id: 'skills', label: 'Skills', show: config.showSkills && visibleSkills.length > 0 },
    {
      id: 'education',
      label: 'Education',
      show:
        (config.showEducation && visibleEducation.length > 0) ||
        (config.showLanguages && languages.length > 0),
    },
  ].filter((item) => item.show);

  useEffect(() => {
    const sectionIds = [...navLinks.map((n) => n.id), ...(config.showContact ? ['contact'] : [])];
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 140;
      let current = 'about';
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= scrollPosition) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, [navLinks.length, config.showContact]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (selectedProject) {
          setSelectedProject(null);
        } else if (mobileMenuOpen) {
          setMobileMenuOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, selectedProject]);

  const showToast = (msg: string, duration = 2400) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, duration);
  };

  const handleCopy = async (key: string, value: string, label: string) => {
    const ok = await copyTextToClipboard(value);
    if (!ok) {
      showToast(`Unable to copy ${label}. Please select it manually.`, 2800);
      return;
    }
    setCopiedKey(key);
    showToast(`Copied ${label}: ${value}`);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInquiryFeedback(null);
    setSubmitting(true);
    try {
      await submitInquiry({
        senderName,
        senderContact,
        message: messageText,
      });
      setSenderName('');
      setSenderContact('');
      setMessageText('');
      setInquiryFeedback({
        type: 'success',
        text: 'Message sent successfully. Thank you for reaching out.',
      });
      showToast('Message delivered.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message right now.';
      setInquiryFeedback({ type: 'error', text: msg });
    } finally {
      setSubmitting(false);
    }
  };

  const taglineParts = config.tagline
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);

  const groupedCategories: SkillCategory[] =
    skillFilter === 'all' ? ['procurement', 'warehouse', 'sales'] : [skillFilter];

  const activeSkillGroups = groupedCategories
    .map((cat) => ({
      id: cat,
      ...SKILL_CATEGORY_META[cat],
      items: visibleSkills.filter((s) => s.category === cat),
    }))
    .filter((group) => group.items.length > 0);

  const phoneEntries = [
    config.primaryPhone
      ? {
          id: 'phone-primary',
          label: 'Primary Phone',
          display: config.primaryPhone,
          href: `tel:${config.primaryPhone.replace(/[^+\d]/g, '')}`,
        }
      : null,
    config.secondaryPhone
      ? {
          id: 'phone-secondary',
          label: 'Alternate Phone',
          display: config.secondaryPhone,
          href: `tel:${config.secondaryPhone.replace(/[^+\d]/g, '')}`,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  const isPortraitPhoto =
    config.heroImageUrl.includes('profile_') || config.heroImageUrl.toLowerCase().includes('portrait');
  const computedAge = formatAgeDisplay(config.ageLabel);

  return (
    <div id="top" className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-8 px-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
              setMobileMenuOpen(false);
            }}
            className="whitespace-nowrap shrink-0 rounded-sm text-lg font-bold tracking-tight text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
          >
            {config.brandLabel}
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {navLinks.map((link) => {
              const isActive = activeSection === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-sm border-b-2 py-1 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 ${
                    isActive
                      ? 'border-[#2563EB] text-[#1E3A8A]'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {config.showContact && (
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('contact');
                }}
                className="hidden md:inline-flex items-center justify-center rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
              >
                Contact
              </a>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] md:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-navigation"
            aria-label="Mobile navigation"
            className="border-b border-slate-200 bg-white px-6 pb-6 pt-3 shadow-sm md:hidden"
          >
            <div className="flex flex-col divide-y divide-slate-100">
              {navLinks.map((link) => (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.id);
                  }}
                  className={`flex min-h-[44px] items-center justify-between text-base font-medium transition-colors ${
                    activeSection === link.id
                      ? 'text-[#2563EB]'
                      : 'text-slate-700 hover:text-[#1E3A8A]'
                  }`}
                >
                  <span>{link.label}</span>
                  <ArrowUpRight className="h-4 w-4 opacity-50" aria-hidden="true" />
                </a>
              ))}
            </div>
            {config.showContact && (
              <a
                href="#contact"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('contact');
                }}
                className="mt-4 flex min-h-[44px] w-full items-center justify-center rounded-lg bg-[#1E3A8A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2563EB]"
              >
                Contact
              </a>
            )}
          </nav>
        )}
      </header>

      <main>
        {/* Hero Split */}
        <section
          id="about"
          className="mx-auto max-w-6xl px-6 pb-14 pt-12 sm:pt-16 lg:px-8 lg:pb-20 lg:pt-20"
        >
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                    <span>{config.location}</span>
                  </span>
                  {computedAge && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="tabular-nums">{computedAge}</span>
                    </>
                  )}
                </div>

                <h1 className="mt-5 text-[clamp(2.5rem,5vw,4.1rem)] font-bold leading-[1.06] tracking-tight text-slate-900 [text-wrap:balance]">
                  {config.name}
                </h1>

                {taglineParts.length > 0 && (
                  <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-medium text-[#1E3A8A] sm:text-lg">
                    {taglineParts.map((part, idx) => (
                      <span key={`${part}-${idx}`} className="inline-flex items-center gap-3">
                        {idx > 0 && (
                          <span aria-hidden="true" className="text-blue-200">
                            |
                          </span>
                        )}
                        <span>{part}</span>
                      </span>
                    ))}
                  </p>
                )}

                <p className="mt-6 max-w-2xl font-serif text-lg leading-[1.7] text-slate-600 sm:text-[1.18rem]">
                  {config.summary}
                </p>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-3 sm:gap-4">
                {config.showContact && (
                  <a
                    href="#contact"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('contact');
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                  >
                    <span>Get in Touch</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}

                {config.email && (
                  <button
                    type="button"
                    onClick={() => handleCopy('hero-email', config.email, 'email')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors duration-150 hover:border-[#2563EB] hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                  >
                    {copiedKey === 'hero-email' ? (
                      <>
                        <Check className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                        <span className="text-[#1E3A8A]">Email Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4 text-slate-500" aria-hidden="true" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Hero Portrait Container */}
            <div className="lg:col-span-5">
              <div className="relative mx-auto h-full min-h-[320px] max-w-sm aspect-[3/4] w-full overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 via-white to-blue-50/40 lg:mx-0 lg:max-w-none lg:aspect-auto">
                {heroImgFailed || !config.heroImageUrl ? (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
                    <User className="h-12 w-12 text-[#1E3A8A]" aria-hidden="true" />
                    <p className="text-sm font-semibold text-slate-800">{config.name}</p>
                    <p className="text-xs text-slate-500">{config.location}</p>
                  </div>
                ) : (
                  <img
                    src={resolveAssetUrl(config.heroImageUrl)}
                    alt={`Portrait of ${config.name}`}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className={`h-full w-full object-cover ${
                      isPortraitPhoto ? 'object-top' : 'object-center'
                    }`}
                  />
                )}
              </div>
            </div>
          </div>

          {/* Full-width Highlights Row */}
          {config.showHighlights && highlights.length > 0 && (
            <div className="mt-14 grid grid-cols-1 divide-y divide-slate-200 border-y border-slate-200 sm:grid-cols-2 sm:divide-y-0 lg:mt-16 lg:grid-cols-4 lg:divide-x">
              {highlights.slice(0, 4).map((item, idx) => (
                <div
                  key={item.id}
                  className={`py-6 ${
                    idx === 0
                      ? 'sm:pr-6 lg:pr-6 lg:pl-0'
                      : idx === 1
                        ? 'sm:border-l sm:border-slate-200 sm:pl-6 lg:px-6'
                        : idx === 2
                          ? 'sm:border-t sm:border-slate-200 sm:pr-6 lg:border-t-0 lg:px-6'
                          : 'sm:border-l sm:border-t sm:border-slate-200 sm:pl-6 lg:border-t-0 lg:pl-6 lg:pr-0'
                  }`}
                >
                  <p className="font-mono text-2xl font-medium tracking-tight text-[#1E3A8A] tabular-nums">
                    {item.value}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-900">{item.title}</p>
                  {item.subtitle && (
                    <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Work Experience */}
        {config.showExperience && (visibleExperiences.length > 0 || config.showWarehouseBanner) && (
          <section
            id="experience"
            className="border-b border-slate-200 bg-slate-50/70 py-16 sm:py-20 lg:py-24"
          >
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
              <div className="max-w-2xl">
                <p className="text-sm font-medium text-[#2563EB]">Career</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                  Work Experience
                </h2>
                <p className="mt-3 text-base text-slate-600">
                  Hands-on experience balancing cost-efficient office procurement, disciplined
                  warehouse quality control, and field sales growth.
                </p>
              </div>

              {visibleExperiences.length > 0 && (
                <div className="mt-12 space-y-6">
                  {visibleExperiences.map((exp) => (
                    <article
                      key={exp.id}
                      className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:p-10"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                            <Building2 className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
                            <span className="font-medium text-slate-700">{exp.company}</span>
                            {exp.location && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span>{exp.location}</span>
                              </>
                            )}
                          </div>
                          <h3 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                            {exp.role}
                          </h3>
                        </div>
                        <p className="shrink-0 font-mono text-sm font-medium text-[#1E3A8A] tabular-nums">
                          {exp.period}
                        </p>
                      </div>

                      {exp.layoutMode === 'split' ? (
                        <div className="mt-7 grid grid-cols-1 gap-8 border-t border-slate-100 pt-7 md:grid-cols-2">
                          <div>
                            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
                              <Layers className="h-4 w-4" aria-hidden="true" />
                              <span>{exp.splitLeftTitle}</span>
                            </h4>
                            <p className="mt-3 text-[15px] leading-[1.7] text-slate-600">
                              {exp.splitLeftBody}
                            </p>
                          </div>

                          <div className="border-t border-slate-100 pt-6 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                            <h4 className="flex items-center gap-2 text-sm font-semibold text-[#1E3A8A]">
                              <PackageCheck className="h-4 w-4" aria-hidden="true" />
                              <span>{exp.splitRightTitle}</span>
                            </h4>
                            <p className="mt-3 text-[15px] leading-[1.7] text-slate-600">
                              {exp.splitRightBody}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6 text-[15px] leading-[1.7] text-slate-600">
                          {exp.bullets.map((bullet, i) => (
                            <li key={`${exp.id}-b-${i}`} className="flex items-start gap-3">
                              <span
                                aria-hidden="true"
                                className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]"
                              />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {config.showWarehouseBanner && config.warehouseImageUrl && (
                <figure className="mt-10 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                  <div className="relative aspect-[16/9] w-full sm:aspect-[21/8]">
                    {warehouseImgFailed ? (
                      <div className="flex h-full w-full items-center justify-center bg-[#1E3A8A] p-8 text-center text-white">
                        <p className="max-w-lg font-serif text-lg">{config.warehouseCaption}</p>
                      </div>
                    ) : (
                      <>
                        <img
                          src={resolveAssetUrl(config.warehouseImageUrl)}
                          alt="Organized warehouse operations aisle representing inventory control and accurate branch dispatch"
                          referrerPolicy="no-referrer"
                          onError={() => setWarehouseImgFailed(true)}
                          className="h-full w-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent" />
                        {config.warehouseCaption && (
                          <figcaption className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
                            <p className="max-w-xl font-serif text-base text-white sm:text-lg">
                              {config.warehouseCaption}
                            </p>
                          </figcaption>
                        )}
                      </>
                    )}
                  </div>
                </figure>
              )}
            </div>
          </section>
        )}

        {/* Projects & Samples */}
        {config.showProjects && visibleProjects.length > 0 && (
          <section
            id="projects"
            className="border-b border-slate-200 bg-white py-16 sm:py-20 lg:py-24"
          >
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-xl">
                  <p className="text-sm font-medium text-[#2563EB]">Selected Work</p>
                  <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                    Sample Projects
                  </h2>
                  <p className="mt-3 text-base text-slate-600">
                    Practical procurement trackers, warehouse quality workflows, and field sales
                    initiatives showcasing how daily operations stay organized and measurable.
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Filter projects by category"
                  className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
                >
                  {SKILL_FILTERS.map((filter) => {
                    const active = projectFilter === filter.id;
                    return (
                      <button
                        key={filter.id}
                        type="button"
                        onClick={() => setProjectFilter(filter.id)}
                        aria-pressed={active}
                        className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                          active
                            ? 'bg-white text-[#1E3A8A] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {filter.id === 'all' ? 'All Projects' : filter.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredProjects.length > 0 ? (
                <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
                  {filteredProjects.map((project, idx) => (
                    <article
                      key={project.id}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-colors duration-150 hover:border-blue-300"
                    >
                      {project.imageUrl && (
                        <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-50">
                          <img
                            src={resolveAssetUrl(project.imageUrl)}
                            alt={project.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        </div>
                      )}

                      <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                            <span className="font-mono text-[#2563EB] tabular-nums">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            <span>{SKILL_CATEGORY_META[project.category].label}</span>
                            {project.organization && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span>{project.organization}</span>
                              </>
                            )}
                            {project.period && (
                              <>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="tabular-nums">{project.period}</span>
                              </>
                            )}
                          </div>

                          <h3 className="mt-3 text-xl font-semibold tracking-tight text-slate-900">
                            {project.title}
                          </h3>

                          <p className="mt-2.5 text-sm leading-[1.65] text-slate-600">
                            {project.summary}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                          <span className="truncate text-xs font-medium text-[#1E3A8A]">
                            {project.outcome || 'Operational workflow'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedProject(project)}
                            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#2563EB] whitespace-nowrap transition-colors hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
                          >
                            <span>View Details</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-10 rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No projects found in this category yet.
                </p>
              )}
            </div>
          </section>
        )}

        {/* Skills & Tools */}
        {config.showSkills && visibleSkills.length > 0 && (
          <section
            id="skills"
            className="mx-auto max-w-6xl px-6 py-16 sm:py-20 lg:px-8 lg:py-24"
          >
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl">
                <p className="text-sm font-medium text-[#2563EB]">Capabilities</p>
                <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
                  Skills &amp; Tools
                </h2>
                <p className="mt-3 text-base text-slate-600">
                  Core operational competencies, inventory platforms, and client-facing skills
                  applied across daily workflows.
                </p>
              </div>

              <div
                role="group"
                aria-label="Filter skills by area"
                className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
              >
                {SKILL_FILTERS.map((filter) => {
                  const active = skillFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setSkillFilter(filter.id)}
                      aria-pressed={active}
                      className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'bg-white text-[#1E3A8A] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {filter.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`mt-10 grid grid-cols-1 gap-6 ${
                activeSkillGroups.length === 1 ? 'max-w-2xl lg:grid-cols-1' : 'md:grid-cols-3'
              }`}
            >
              {activeSkillGroups.map((group) => (
                <div
                  key={group.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 sm:p-7"
                >
                  <h3 className="text-lg font-semibold tracking-tight text-[#1E3A8A]">
                    {group.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {group.description}
                  </p>

                  <ul className="mt-6 divide-y divide-slate-100 border-t border-slate-100">
                    {group.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-baseline justify-between gap-4 py-3.5 first:pt-4 last:pb-0"
                      >
                        <span className="text-sm font-medium text-slate-900">{item.name}</span>
                        <span className="text-right text-xs text-slate-500">{item.context}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Education & Languages */}
        {((config.showEducation && visibleEducation.length > 0) ||
          (config.showLanguages && languages.length > 0)) && (
          <section
            id="education"
            className="border-t border-slate-200 bg-white py-16 sm:py-20 lg:py-24"
          >
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
                {config.showEducation && visibleEducation.length > 0 && (
                  <div className={config.showLanguages ? 'lg:col-span-8' : 'lg:col-span-12'}>
                    <p className="text-sm font-medium text-[#2563EB]">Academic Background</p>
                    <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                      Education
                    </h2>

                    <div className="mt-10 divide-y divide-slate-200 border-y border-slate-200">
                      {visibleEducation.map((edu) => (
                        <div key={edu.id} className="py-7">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                            <h3 className="flex items-center gap-2.5 text-xl font-semibold text-slate-900">
                              <GraduationCap
                                className="h-5 w-5 shrink-0 text-[#2563EB]"
                                aria-hidden="true"
                              />
                              <span>{edu.institution}</span>
                            </h3>
                            {edu.period && (
                              <span className="font-mono text-sm font-medium text-[#1E3A8A] tabular-nums">
                                {edu.period}
                              </span>
                            )}
                          </div>
                          {edu.detail && (
                            <p className="mt-2.5 pl-0 text-[15px] leading-relaxed text-slate-600 sm:pl-7.5">
                              {edu.detail}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {config.showLanguages && (
                  <div className={config.showEducation ? 'lg:col-span-4' : 'lg:col-span-6'}>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
                      <p className="text-sm font-medium text-[#2563EB]">Communication</p>
                      <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                        Languages
                      </h2>

                      <dl className="mt-6 divide-y divide-slate-200 border-t border-slate-200">
                        {languages.map((lang) => (
                          <div key={lang.id} className="flex items-center justify-between py-4">
                            <dt className="text-sm font-semibold text-slate-900">{lang.name}</dt>
                            <dd className="text-sm text-slate-600">{lang.proficiency}</dd>
                          </div>
                        ))}
                      </dl>

                      <dl className="mt-6 divide-y divide-slate-200 border-t border-slate-200 pt-2">
                        <div className="py-3.5">
                          <dt className="text-xs font-medium text-slate-500">Location</dt>
                          <dd className="mt-1 text-sm font-medium text-slate-900">
                            {config.location}
                          </dd>
                        </div>
                        {computedAge && (
                          <div className="py-3.5 pb-0">
                            <dt className="text-xs font-medium text-slate-500">Age</dt>
                            <dd className="mt-1 text-sm font-medium text-slate-900 tabular-nums">
                              {computedAge}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Contact Band + Inquiry Form */}
        {config.showContact && (
          <section id="contact" className="mx-auto max-w-6xl px-6 pb-16 pt-4 lg:px-8 lg:pb-24">
            <div className="rounded-2xl bg-[#1E3A8A] p-7 text-white sm:p-10 lg:p-14">
              <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
                <div className="lg:col-span-7">
                  <p className="text-sm font-medium text-blue-200">Contact</p>
                  <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl [text-wrap:balance]">
                    {config.contactHeading || 'Reach out directly'}
                  </h2>
                  <p className="mt-3 max-w-xl text-base leading-relaxed text-blue-100">
                    {config.contactLead}
                  </p>

                  <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {config.email && (
                      <div className="flex flex-col justify-between rounded-xl border border-white/20 bg-white/10 p-5 sm:col-span-2 transition-colors hover:bg-white/15">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium text-blue-200">
                            <Mail className="h-4 w-4" aria-hidden="true" />
                            <span>Email</span>
                          </div>
                          <p className="mt-2.5 break-all font-mono text-sm font-medium text-white sm:text-[15px]">
                            {config.email}
                          </p>
                        </div>
                        <div className="mt-4 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleCopy('email', config.email, 'email')}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#1E3A8A] whitespace-nowrap transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E3A8A]"
                          >
                            {copiedKey === 'email' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <a
                            href={`mailto:${config.email}`}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-white/30 px-4 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                          >
                            <span>Send</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    )}

                    {phoneEntries.map((phone) => (
                      <div
                        key={phone.id}
                        className="flex flex-col justify-between rounded-xl border border-white/20 bg-white/10 p-5 transition-colors hover:bg-white/15"
                      >
                        <div>
                          <div className="flex items-center gap-2 text-xs font-medium text-blue-200">
                            <Phone className="h-4 w-4" aria-hidden="true" />
                            <span>{phone.label}</span>
                          </div>
                          <p className="mt-2.5 font-mono text-sm font-medium text-white tabular-nums sm:text-[15px]">
                            {phone.display}
                          </p>
                        </div>
                        <div className="mt-4 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(phone.id, phone.display, phone.label.toLowerCase())
                            }
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-[#1E3A8A] whitespace-nowrap transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E3A8A]"
                          >
                            {copiedKey === phone.id ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
                                <span>Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                          <a
                            href={phone.href}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-lg border border-white/30 px-3 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                          >
                            <span>Call</span>
                            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Message Form -> Saved to Studio Desk Messages Inbox */}
                <form
                  onSubmit={handleInquirySubmit}
                  className="flex flex-col justify-between rounded-xl border border-white/20 bg-white/10 p-6 lg:col-span-5"
                >
                  <div>
                    <h3 className="text-lg font-semibold text-white">Send a quick message</h3>
                    <p className="mt-1 text-xs text-blue-200">
                      Messages are delivered directly to Studio Desk.
                    </p>

                    <div className="mt-5 space-y-4">
                      <div>
                        <label
                          htmlFor="inq-name"
                          className="block text-xs font-medium text-blue-100"
                        >
                          Your Name
                        </label>
                        <input
                          id="inq-name"
                          type="text"
                          required
                          maxLength={100}
                          value={senderName}
                          onChange={(e) => setSenderName(e.target.value)}
                          placeholder="Name or company"
                          className="mt-1.5 w-full rounded-lg border border-white/25 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-blue-200/70 focus:border-white focus:bg-white/15 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="inq-contact"
                          className="block text-xs font-medium text-blue-100"
                        >
                          Email or Phone
                        </label>
                        <input
                          id="inq-contact"
                          type="text"
                          required
                          maxLength={120}
                          value={senderContact}
                          onChange={(e) => setSenderContact(e.target.value)}
                          placeholder="How should I reply?"
                          className="mt-1.5 w-full rounded-lg border border-white/25 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-blue-200/70 focus:border-white focus:bg-white/15 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="inq-msg"
                          className="block text-xs font-medium text-blue-100"
                        >
                          Message
                        </label>
                        <textarea
                          id="inq-msg"
                          required
                          rows={3}
                          maxLength={1500}
                          value={messageText}
                          onChange={(e) => setMessageText(e.target.value)}
                          placeholder="Role details, inquiry, or best time to call..."
                          className="mt-1.5 w-full resize-none rounded-lg border border-white/25 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-blue-200/70 focus:border-white focus:bg-white/15 focus:outline-none"
                        />
                      </div>
                    </div>

                    {inquiryFeedback && (
                      <p
                        className={`mt-4 rounded-lg px-3 py-2 text-xs font-medium ${
                          inquiryFeedback.type === 'success'
                            ? 'bg-emerald-500/20 text-emerald-100'
                            : 'bg-red-500/20 text-red-100'
                        }`}
                      >
                        {inquiryFeedback.text}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#1E3A8A] transition-colors hover:bg-blue-50 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1E3A8A]"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>{submitting ? 'Sending...' : 'Send Message'}</span>
                  </button>
                </form>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Quiet Editorial Footer with Studio Desk portal link */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 py-8 text-sm text-slate-500 sm:flex-row sm:items-center lg:px-8">
          <p>{config.footerNote}</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={onOpenDesk}
              className="font-medium text-slate-500 transition-colors hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
            >
              Studio Desk
            </button>
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 transition-colors hover:text-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-sm"
            >
              <span>Back to top</span>
              <ArrowUp className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {/* Accessible Project Detail Modal */}
      {selectedProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-[2px]"
            onClick={() => setSelectedProject(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
            {selectedProject.imageUrl && (
              <div className="aspect-[16/9] w-full overflow-hidden border-b border-slate-100 bg-slate-50">
                <img
                  src={resolveAssetUrl(selectedProject.imageUrl)}
                  alt={selectedProject.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            )}

            <div className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-[#2563EB]">
                      {SKILL_CATEGORY_META[selectedProject.category].label}
                    </span>
                    {selectedProject.organization && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span>{selectedProject.organization}</span>
                      </>
                    )}
                    {selectedProject.period && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">{selectedProject.period}</span>
                      </>
                    )}
                  </div>
                  <h3
                    id="project-modal-title"
                    className="mt-2 text-2xl font-bold tracking-tight text-slate-900"
                  >
                    {selectedProject.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  aria-label="Close project details"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <p className="mt-5 font-serif text-base leading-[1.7] text-slate-700">
                {selectedProject.summary}
              </p>

              {selectedProject.outcome && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium text-slate-500">Key Outcome</p>
                  <p className="mt-1 text-sm font-semibold text-[#1E3A8A]">
                    {selectedProject.outcome}
                  </p>
                </div>
              )}

              {selectedProject.highlights.length > 0 && (
                <div className="mt-5 border-t border-slate-100 pt-4">
                  <p className="text-xs font-medium text-slate-500">Work Highlights</p>
                  <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                    {selectedProject.highlights.map((bullet, idx) => (
                      <li key={`${selectedProject.id}-mh-${idx}`} className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#2563EB]"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-7 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
                {selectedProject.linkUrl && (
                  <a
                    href={selectedProject.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#2563EB]"
                  >
                    <span>{selectedProject.linkLabel || 'Open Sample'}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Accessible Copy Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-5 right-5 z-50 transition-all duration-200 ${
          toastMessage
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-2 opacity-0 pointer-events-none'
        }`}
      >
        {toastMessage && (
          <div className="flex items-center gap-2.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-lg">
            <Check className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}
      </div>
    </div>
  );
}
