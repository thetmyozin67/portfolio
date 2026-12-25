export type SkillCategory = 'procurement' | 'warehouse' | 'sales';
export type ExperienceLayout = 'split' | 'bullets';
export type InquiryStatus = 'new' | 'reviewed' | 'archived';

export const USER_PORTRAIT_PATH = '/assets/images/profile-portrait.jpg';
export const DEFAULT_WAREHOUSE_IMAGE = '/src/assets/images/warehouse_dispatch_aisle_1798172662560.jpg';

export const IMAGE_PRESETS = [
  { label: 'My Portrait', url: USER_PORTRAIT_PATH },
  { label: 'Warehouse Aisle', url: DEFAULT_WAREHOUSE_IMAGE },
] as const;

export function resolveAssetUrl(url: string | undefined): string {
  if (!url) return '';
  if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('data:')) {
    return url;
  }
  if (url.startsWith('/')) {
    const base = import.meta.env.BASE_URL || './';
    const normalizedBase = base.endsWith('/') ? base : `${base}/`;
    return `${normalizedBase}${url.slice(1)}`;
  }
  return url;
}

export const DEFAULT_BIRTH_DATE = '2001-04-13';

export function formatAgeDisplay(value: string | undefined, now: Date = new Date()): string {
  const raw = (value ?? '').trim();
  if (!raw) return '';

  let year: number | null = null;
  let month: number | null = null; // 0-indexed
  let day: number | null = null;

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]) - 1;
    day = Number(isoMatch[3]);
  } else if (/\b\d{4}\b/.test(raw)) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      year = parsed.getFullYear();
      month = parsed.getMonth();
      day = parsed.getDate();
    }
  }

  if (year !== null && month !== null && day !== null && year >= 1900 && year <= now.getFullYear()) {
    let age = now.getFullYear() - year;
    const monthDiff = now.getMonth() - month;
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
      age -= 1;
    }
    if (age >= 0 && age <= 130) {
      return `${age} years old`;
    }
  }

  return raw;
}

export const FIELD_LIMITS = {
  name: 100,
  brandLabel: 60,
  tagline: 160,
  location: 120,
  ageLabel: 40,
  summary: 1000,
  url: 500,
  warehouseCaption: 240,
  email: 120,
  phone: 40,
  contactHeading: 100,
  contactLead: 360,
  footerNote: 120,
  highlightValue: 40,
  highlightTitle: 80,
  highlightSubtitle: 100,
  company: 120,
  expLocation: 80,
  role: 120,
  period: 60,
  splitTitle: 80,
  splitBody: 800,
  bullet: 400,
  maxBullets: 10,
  skillName: 80,
  skillContext: 120,
  institution: 160,
  eduDetail: 300,
  langName: 60,
  langProficiency: 60,
  projectTitle: 120,
  projectOrg: 100,
  projectOutcome: 80,
  projectSummary: 600,
  projectHighlight: 300,
  maxProjectHighlights: 8,
  projectLinkLabel: 60,
  senderName: 100,
  senderContact: 120,
  message: 1500,
} as const;

export interface SiteConfig {
  name: string;
  brandLabel: string;
  tagline: string;
  location: string;
  ageLabel: string;
  summary: string;
  heroImageUrl: string;
  warehouseImageUrl: string;
  warehouseCaption: string;
  email: string;
  primaryPhone: string;
  secondaryPhone: string;
  contactHeading: string;
  contactLead: string;
  footerNote: string;
  showHighlights: boolean;
  showExperience: boolean;
  showWarehouseBanner: boolean;
  showProjects: boolean;
  showSkills: boolean;
  showEducation: boolean;
  showLanguages: boolean;
  showContact: boolean;
  updatedByUid?: string;
  updatedAt?: unknown;
}

export interface HighlightItem {
  id: string;
  value: string;
  title: string;
  subtitle: string;
  order: number;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExperienceItem {
  id: string;
  company: string;
  location: string;
  role: string;
  period: string;
  layoutMode: ExperienceLayout;
  splitLeftTitle: string;
  splitLeftBody: string;
  splitRightTitle: string;
  splitRightBody: string;
  bullets: string[];
  order: number;
  visible: boolean;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SkillItem {
  id: string;
  name: string;
  context: string;
  category: SkillCategory;
  order: number;
  visible: boolean;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface EducationItem {
  id: string;
  institution: string;
  period: string;
  detail: string;
  order: number;
  visible: boolean;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LanguageItem {
  id: string;
  name: string;
  proficiency: string;
  order: number;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InquiryItem {
  id: string;
  senderName: string;
  senderContact: string;
  message: string;
  status: InquiryStatus;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface ProjectItem {
  id: string;
  title: string;
  organization: string;
  period: string;
  category: SkillCategory;
  outcome: string;
  summary: string;
  highlights: string[];
  imageUrl: string;
  linkUrl: string;
  linkLabel: string;
  order: number;
  visible: boolean;
  ownerUid?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PortfolioData {
  config: SiteConfig;
  highlights: HighlightItem[];
  experiences: ExperienceItem[];
  projects: ProjectItem[];
  skills: SkillItem[];
  education: EducationItem[];
  languages: LanguageItem[];
  isFromDatabase: boolean;
}

export const SKILL_CATEGORY_META: Record<
  SkillCategory,
  { label: string; title: string; description: string }
> = {
  procurement: {
    label: 'Procurement & ERP',
    title: 'Procurement & Inventory',
    description:
      'Sourcing dependable suppliers, maintaining budget discipline, and keeping accurate daily supply logs.',
  },
  warehouse: {
    label: 'Warehouse & QC',
    title: 'Warehouse & Quality Control',
    description:
      'Checking incoming shipments thoroughly so branch stores receive accurate, compliant inventory.',
  },
  sales: {
    label: 'Sales & Office',
    title: 'Sales & Productivity',
    description:
      'Building lasting partner relationships in competitive territories backed by structured reporting tools.',
  },
};

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  name: 'U Thet Myo Zin',
  brandLabel: 'U Thet Myo Zin',
  tagline: 'Office Supply Admin | Warehouse Operations | Field Sales',
  location: 'Thamine, Yangon Region, Myanmar',
  ageLabel: DEFAULT_BIRTH_DATE,
  summary:
    'Detail-oriented and versatile operations and sales professional experienced in budget-conscious supplier sourcing, Odoo ERP and Google Sheets inventory management, quality control (QC), and building strong business relationships.',
  heroImageUrl: USER_PORTRAIT_PATH,
  warehouseImageUrl: DEFAULT_WAREHOUSE_IMAGE,
  warehouseCaption:
    'Structured inventory control, supplier accountability, and accurate branch dispatch documentation.',
  email: 'thetmyozin330@gmail.com',
  primaryPhone: '09-99 718 888 23',
  secondaryPhone: '09-756 316 032',
  contactHeading: 'Reach out directly',
  contactLead:
    'Available for roles and inquiries in office supply administration, warehouse operations, procurement, and field sales. Click any detail below to copy or send a quick message.',
  footerNote: '© 2026 U Thet Myo Zin · Thamine, Yangon Region, Myanmar',
  showHighlights: true,
  showExperience: true,
  showWarehouseBanner: true,
  showProjects: true,
  showSkills: true,
  showEducation: true,
  showLanguages: true,
  showContact: true,
};

export const DEFAULT_HIGHLIGHTS: HighlightItem[] = [
  {
    id: 'hl-subdealers',
    value: '15',
    title: 'Sub-Dealers Onboarded',
    subtitle: 'Y Agro Solution Co., Ltd',
    order: 0,
  },
  {
    id: 'hl-erp',
    value: 'Odoo ERP',
    title: '& Google Sheets',
    subtitle: 'Daily purchase & supply data',
    order: 1,
  },
  {
    id: 'hl-qc',
    value: 'QC & Dispatch',
    title: 'Accuracy-First Flow',
    subtitle: 'Inspections, returns & branch logs',
    order: 2,
  },
  {
    id: 'hl-lang',
    value: 'Bilingual',
    title: 'Myanmar & English',
    subtitle: 'Native · Intermediate',
    order: 3,
  },
];

export const DEFAULT_EXPERIENCES: ExperienceItem[] = [
  {
    id: 'exp-c4e',
    company: 'C4E',
    location: 'Yangon',
    role: 'Office Supply Admin & Warehouse Staff',
    period: 'Present',
    layoutMode: 'split',
    splitLeftTitle: 'Office Supply Admin',
    splitLeftBody:
      'Sourced and coordinated directly with suppliers to procure quality office supplies at competitive, budget-friendly prices. Managed records, purchase tracking, and daily supply data using Odoo ERP and Google Sheets.',
    splitRightTitle: 'Warehouse Staff',
    splitRightBody:
      'Performed QC inspections on incoming goods delivered by suppliers. Logged quality-compliant items into inventory, reported defective items for exchange/return, and dispatched requested items to branch stores with accurate documentation to prevent stock errors.',
    bullets: [],
    order: 0,
    visible: true,
  },
  {
    id: 'exp-y-agro',
    company: 'Y Agro Solution Co., Ltd',
    location: 'Field Territory',
    role: 'Field Sales Representative',
    period: 'Dec 2023 – Jan 2025',
    layoutMode: 'bullets',
    splitLeftTitle: '',
    splitLeftBody: '',
    splitRightTitle: '',
    splitRightBody: '',
    bullets: [
      'Consistently met monthly sales targets and onboarded 15 new sub-dealers in competitive territories.',
      'Built strong customer trust and long-term relationships through effective communication and negotiation.',
    ],
    order: 1,
    visible: true,
  },
];

export const DEFAULT_SKILLS: SkillItem[] = [
  { id: 'sk-sourcing', name: 'Supplier Sourcing', context: 'Direct vendor coordination', category: 'procurement', order: 0, visible: true },
  { id: 'sk-negotiation', name: 'Price Negotiation', context: 'Cost-effective purchasing', category: 'procurement', order: 1, visible: true },
  { id: 'sk-budget', name: 'Budget Control', context: 'Competitive supply planning', category: 'procurement', order: 2, visible: true },
  { id: 'sk-odoo', name: 'Odoo ERP', context: 'Records & purchase tracking', category: 'procurement', order: 3, visible: true },
  { id: 'sk-sheets', name: 'Google Sheets', context: 'Daily supply data & reporting', category: 'procurement', order: 4, visible: true },
  { id: 'sk-qc', name: 'Quality Control (QC)', context: 'Incoming delivery inspection', category: 'warehouse', order: 5, visible: true },
  { id: 'sk-dispatch', name: 'Branch Dispatch', context: 'Verified stock documentation', category: 'warehouse', order: 6, visible: true },
  { id: 'sk-returns', name: 'Return/Exchange Reporting', context: 'Defect tracking & resolution', category: 'warehouse', order: 7, visible: true },
  { id: 'sk-field-sales', name: 'Field Sales', context: 'Territory & target execution', category: 'sales', order: 8, visible: true },
  { id: 'sk-client-relations', name: 'Client Relations', context: 'Long-term trust & retention', category: 'sales', order: 9, visible: true },
  { id: 'sk-ms-office', name: 'Microsoft Office', context: 'Word, Excel, PowerPoint', category: 'sales', order: 10, visible: true },
];

export const DEFAULT_EDUCATION: EducationItem[] = [
  {
    id: 'edu-yau',
    institution: 'Yezin Agricultural University',
    period: '2017–2019',
    detail: 'Completed Second Year Credits (Paused studies in Third Year).',
    order: 0,
    visible: true,
  },
  {
    id: 'edu-highschool',
    institution: 'High School Graduation',
    period: 'Matriculation Passed',
    detail: '',
    order: 1,
    visible: true,
  },
];

export const DEFAULT_LANGUAGES: LanguageItem[] = [
  { id: 'lang-mm', name: 'Myanmar', proficiency: 'Native', order: 0 },
  { id: 'lang-en', name: 'English', proficiency: 'Intermediate', order: 1 },
];

export const DEFAULT_PROJECTS: ProjectItem[] = [
  {
    id: 'prj-procurement-tracker',
    title: 'Office Supply Procurement & Cost Tracker',
    organization: 'C4E',
    period: '2025 – Present',
    category: 'procurement',
    outcome: 'Odoo ERP & Google Sheets',
    summary:
      'Structured supplier comparison records, purchase order tracking, and monthly supply budget logs to source quality office essentials at competitive prices.',
    highlights: [
      'Direct supplier quotation tracking across recurring office supply categories.',
      'Centralized daily usage and purchase history in Odoo ERP and Google Sheets.',
      'Clear restock thresholds to prevent urgent high-cost spot purchases.',
    ],
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
    order: 0,
    visible: true,
  },
  {
    id: 'prj-qc-return-log',
    title: 'Warehouse Incoming QC & Defect Return Log',
    organization: 'C4E',
    period: '2025 – Present',
    category: 'warehouse',
    outcome: 'Zero unlogged defects',
    summary:
      'Standardized receiving checklist for inspecting incoming supplier deliveries, reporting defective items for exchange or return, and updating verified stock counts.',
    highlights: [
      'Quantity and condition verification performed on every incoming delivery.',
      'Clear defect notes and supplier exchange/return follow-up documentation.',
      'Clean separation between quality-compliant inventory and hold/return items.',
    ],
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
    order: 1,
    visible: true,
  },
  {
    id: 'prj-branch-dispatch',
    title: 'Branch Store Dispatch Documentation Workflow',
    organization: 'C4E',
    period: '2025 – Present',
    category: 'warehouse',
    outcome: 'Accurate branch stock',
    summary:
      'End-to-end dispatch sheet process connecting branch store requisitions with warehouse picking, item counts, and handover confirmation to prevent stock discrepancies.',
    highlights: [
      'Verified packing and dispatch logs matched against branch requests.',
      'Double-check handover confirmation prior to branch transport.',
      'Daily movement summaries synced for clear end-of-month reconciliation.',
    ],
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
    order: 2,
    visible: true,
  },
  {
    id: 'prj-subdealer-expansion',
    title: 'Sub-Dealer Territory Expansion Program',
    organization: 'Y Agro Solution Co., Ltd',
    period: 'Dec 2023 – Jan 2025',
    category: 'sales',
    outcome: '15 new sub-dealers',
    summary:
      'Systematic field outreach, price negotiation, and relationship-building plan that grew the sub-dealer network across competitive territories while hitting monthly targets.',
    highlights: [
      'Identified and onboarded 15 new sub-dealers in competitive territories.',
      'Consistent follow-up visits focused on long-term partner trust.',
      'Met monthly territory sales targets through structured planning.',
    ],
    imageUrl: '',
    linkUrl: '',
    linkLabel: '',
    order: 3,
    visible: true,
  },
];

export const DEFAULT_PORTFOLIO_DATA: PortfolioData = {
  config: DEFAULT_SITE_CONFIG,
  highlights: DEFAULT_HIGHLIGHTS,
  experiences: DEFAULT_EXPERIENCES,
  projects: DEFAULT_PROJECTS,
  skills: DEFAULT_SKILLS,
  education: DEFAULT_EDUCATION,
  languages: DEFAULT_LANGUAGES,
  isFromDatabase: false,
};
