import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  DEFAULT_EDUCATION,
  DEFAULT_EXPERIENCES,
  DEFAULT_HIGHLIGHTS,
  DEFAULT_LANGUAGES,
  DEFAULT_PROJECTS,
  DEFAULT_SITE_CONFIG,
  DEFAULT_SKILLS,
  FIELD_LIMITS,
  type EducationItem,
  type ExperienceItem,
  type HighlightItem,
  type InquiryItem,
  type InquiryStatus,
  type LanguageItem,
  type PortfolioData,
  type ProjectItem,
  type SiteConfig,
  type SkillItem,
} from '../types/portfolio';

function clampString(value: string | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

function sanitizeSafeUrl(value: string | undefined): string {
  const cleaned = (value ?? '').trim().slice(0, FIELD_LIMITS.url);
  if (!cleaned) return '';
  if (
    cleaned.startsWith('https://') ||
    cleaned.startsWith('http://') ||
    /^\/[a-zA-Z0-9_\-/.]+$/.test(cleaned)
  ) {
    return cleaned;
  }
  return '';
}

function sanitizeOrder(order: number): number {
  if (!Number.isFinite(order)) return 0;
  return Math.max(0, Math.min(1000, Math.round(order)));
}

export function createSafeId(prefix: string): string {
  const raw = `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

function buildSiteConfigPayload(config: SiteConfig, uid: string) {
  return {
    name: clampString(config.name, FIELD_LIMITS.name) || DEFAULT_SITE_CONFIG.name,
    brandLabel:
      clampString(config.brandLabel, FIELD_LIMITS.brandLabel) || DEFAULT_SITE_CONFIG.brandLabel,
    tagline: clampString(config.tagline, FIELD_LIMITS.tagline) || DEFAULT_SITE_CONFIG.tagline,
    location: clampString(config.location, FIELD_LIMITS.location) || DEFAULT_SITE_CONFIG.location,
    ageLabel: clampString(config.ageLabel, FIELD_LIMITS.ageLabel),
    summary: clampString(config.summary, FIELD_LIMITS.summary) || DEFAULT_SITE_CONFIG.summary,
    heroImageUrl: sanitizeSafeUrl(config.heroImageUrl),
    warehouseImageUrl: sanitizeSafeUrl(config.warehouseImageUrl),
    warehouseCaption: clampString(config.warehouseCaption, FIELD_LIMITS.warehouseCaption),
    email: clampString(config.email, FIELD_LIMITS.email),
    primaryPhone: clampString(config.primaryPhone, FIELD_LIMITS.phone),
    secondaryPhone: clampString(config.secondaryPhone, FIELD_LIMITS.phone),
    contactHeading: clampString(config.contactHeading, FIELD_LIMITS.contactHeading),
    contactLead: clampString(config.contactLead, FIELD_LIMITS.contactLead),
    footerNote: clampString(config.footerNote, FIELD_LIMITS.footerNote),
    showHighlights: Boolean(config.showHighlights),
    showExperience: Boolean(config.showExperience),
    showWarehouseBanner: Boolean(config.showWarehouseBanner),
    showProjects: Boolean(config.showProjects),
    showSkills: Boolean(config.showSkills),
    showEducation: Boolean(config.showEducation),
    showLanguages: Boolean(config.showLanguages),
    showContact: Boolean(config.showContact),
    updatedByUid: uid,
    updatedAt: serverTimestamp(),
  };
}

export function subscribeToPortfolio(
  onUpdate: (data: PortfolioData) => void,
  onStatusChange?: (loading: boolean) => void,
): Unsubscribe {
  let config: SiteConfig = DEFAULT_SITE_CONFIG;
  let configExists = false;
  let highlights: HighlightItem[] = DEFAULT_HIGHLIGHTS;
  let experiences: ExperienceItem[] = DEFAULT_EXPERIENCES;
  let projects: ProjectItem[] = DEFAULT_PROJECTS;
  let skills: SkillItem[] = DEFAULT_SKILLS;
  let education: EducationItem[] = DEFAULT_EDUCATION;
  let languages: LanguageItem[] = DEFAULT_LANGUAGES;

  let loadedCount = 0;
  const totalStreams = 7;
  const markLoaded = () => {
    loadedCount += 1;
    if (loadedCount >= totalStreams) {
      onStatusChange?.(false);
    }
  };

  const emit = () => {
    onUpdate({
      config,
      highlights: [...highlights].sort((a, b) => a.order - b.order),
      experiences: [...experiences].sort((a, b) => a.order - b.order),
      projects: [...projects].sort((a, b) => a.order - b.order),
      skills: [...skills].sort((a, b) => a.order - b.order),
      education: [...education].sort((a, b) => a.order - b.order),
      languages: [...languages].sort((a, b) => a.order - b.order),
      isFromDatabase: configExists,
    });
  };

  onStatusChange?.(true);

  const unsubs: Unsubscribe[] = [];

  unsubs.push(
    onSnapshot(
      doc(db, 'siteConfig', 'main'),
      (snap) => {
        if (snap.exists()) {
          configExists = true;
          const d = snap.data() as Partial<SiteConfig>;
          const normalizedHeroUrl =
            d.heroImageUrl && d.heroImageUrl.endsWith('/profile_08a72984.jpg')
              ? DEFAULT_SITE_CONFIG.heroImageUrl
              : d.heroImageUrl;
          const normalizedAgeLabel =
            d.ageLabel === '24 years old' ? DEFAULT_SITE_CONFIG.ageLabel : d.ageLabel;
          config = {
            ...DEFAULT_SITE_CONFIG,
            ...d,
            ...(normalizedHeroUrl !== undefined ? { heroImageUrl: normalizedHeroUrl } : {}),
            ...(normalizedAgeLabel !== undefined ? { ageLabel: normalizedAgeLabel } : {}),
          };
        } else {
          configExists = false;
          config = DEFAULT_SITE_CONFIG;
        }
        markLoaded();
        emit();
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'siteConfig/main');
      },
    ),
  );

  const makeListSub = <T extends { id: string; order: number }>(
    colName: string,
    fallback: T[],
    setter: (items: T[]) => void,
  ) => {
    const q = query(
      collection(db, colName),
      where('order', '>=', 0),
      orderBy('order', 'asc'),
      limit(100),
    );
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty && !configExists) {
          setter(fallback);
        } else {
          setter(
            snap.docs.map((docSnap) => ({
              ...(docSnap.data() as Omit<T, 'id'>),
              id: docSnap.id,
            })) as T[],
          );
        }
        markLoaded();
        emit();
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, colName);
      },
    );
  };

  unsubs.push(makeListSub<HighlightItem>('highlights', DEFAULT_HIGHLIGHTS, (v) => (highlights = v)));
  unsubs.push(makeListSub<ExperienceItem>('experiences', DEFAULT_EXPERIENCES, (v) => (experiences = v)));
  unsubs.push(makeListSub<ProjectItem>('projects', DEFAULT_PROJECTS, (v) => (projects = v)));
  unsubs.push(makeListSub<SkillItem>('skills', DEFAULT_SKILLS, (v) => (skills = v)));
  unsubs.push(makeListSub<EducationItem>('education', DEFAULT_EDUCATION, (v) => (education = v)));
  unsubs.push(makeListSub<LanguageItem>('languages', DEFAULT_LANGUAGES, (v) => (languages = v)));

  return () => {
    unsubs.forEach((u) => u());
  };
}

export function subscribeToInquiries(
  onUpdate: (items: InquiryItem[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'inquiries'),
    where('status', 'in', ['new', 'reviewed', 'archived']),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: InquiryItem[] = snap.docs.map((docSnap) => ({
        ...(docSnap.data() as Omit<InquiryItem, 'id'>),
        id: docSnap.id,
      }));
      items.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      onUpdate(items);
    },
    (err) => {
      if (onError) {
        onError(err);
      } else {
        handleFirestoreError(err, OperationType.LIST, 'inquiries');
      }
    },
  );
}

// ---- Owner Writes ----
function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('You must be signed in to update portfolio content.');
  return uid;
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const uid = requireUid();
  try {
    await setDoc(doc(db, 'siteConfig', 'main'), buildSiteConfigPayload(config, uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'siteConfig/main');
  }
}

export async function saveHighlight(item: HighlightItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'highlights', item.id);
  const base = {
    value: clampString(item.value, FIELD_LIMITS.highlightValue) || '0',
    title: clampString(item.title, FIELD_LIMITS.highlightTitle) || 'Highlight',
    subtitle: clampString(item.subtitle, FIELD_LIMITS.highlightSubtitle),
    order: sanitizeOrder(item.order),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `highlights/${item.id}`);
  }
}

export async function deleteHighlight(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'highlights', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `highlights/${id}`);
  }
}

export async function saveExperience(item: ExperienceItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'experiences', item.id);
  const cleanBullets = item.bullets
    .map((b) => clampString(b, FIELD_LIMITS.bullet))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.maxBullets);

  const base = {
    company: clampString(item.company, FIELD_LIMITS.company) || 'Company',
    location: clampString(item.location, FIELD_LIMITS.expLocation),
    role: clampString(item.role, FIELD_LIMITS.role) || 'Role',
    period: clampString(item.period, FIELD_LIMITS.period) || 'Present',
    layoutMode: item.layoutMode === 'split' ? 'split' : 'bullets',
    splitLeftTitle: clampString(item.splitLeftTitle, FIELD_LIMITS.splitTitle),
    splitLeftBody: clampString(item.splitLeftBody, FIELD_LIMITS.splitBody),
    splitRightTitle: clampString(item.splitRightTitle, FIELD_LIMITS.splitTitle),
    splitRightBody: clampString(item.splitRightBody, FIELD_LIMITS.splitBody),
    bullets: cleanBullets,
    order: sanitizeOrder(item.order),
    visible: Boolean(item.visible),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `experiences/${item.id}`,
    );
  }
}

export async function deleteExperience(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'experiences', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `experiences/${id}`);
  }
}

export async function saveProject(item: ProjectItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'projects', item.id);
  const cleanHighlights = item.highlights
    .map((h) => clampString(h, FIELD_LIMITS.projectHighlight))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.maxProjectHighlights);

  const base = {
    title: clampString(item.title, FIELD_LIMITS.projectTitle) || 'Sample Project',
    organization: clampString(item.organization, FIELD_LIMITS.projectOrg),
    period: clampString(item.period, FIELD_LIMITS.period),
    category: item.category,
    outcome: clampString(item.outcome, FIELD_LIMITS.projectOutcome),
    summary: clampString(item.summary, FIELD_LIMITS.projectSummary) || 'Project overview.',
    highlights: cleanHighlights,
    imageUrl: sanitizeSafeUrl(item.imageUrl),
    linkUrl: sanitizeSafeUrl(item.linkUrl),
    linkLabel: clampString(item.linkLabel, FIELD_LIMITS.projectLinkLabel),
    order: sanitizeOrder(item.order),
    visible: Boolean(item.visible),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `projects/${item.id}`,
    );
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `projects/${id}`);
  }
}

export async function seedDefaultProjects(): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);
  for (const prj of DEFAULT_PROJECTS) {
    batch.set(doc(db, 'projects', prj.id), {
      title: prj.title,
      organization: prj.organization,
      period: prj.period,
      category: prj.category,
      outcome: prj.outcome,
      summary: prj.summary,
      highlights: prj.highlights,
      imageUrl: prj.imageUrl,
      linkUrl: prj.linkUrl,
      linkLabel: prj.linkLabel,
      order: prj.order,
      visible: prj.visible,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedDefaultProjects');
  }
}

export async function saveSkill(item: SkillItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'skills', item.id);
  const base = {
    name: clampString(item.name, FIELD_LIMITS.skillName) || 'Skill',
    context: clampString(item.context, FIELD_LIMITS.skillContext),
    category: item.category,
    order: sanitizeOrder(item.order),
    visible: Boolean(item.visible),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `skills/${item.id}`);
  }
}

export async function deleteSkill(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'skills', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `skills/${id}`);
  }
}

export async function saveEducation(item: EducationItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'education', item.id);
  const base = {
    institution: clampString(item.institution, FIELD_LIMITS.institution) || 'Institution',
    period: clampString(item.period, FIELD_LIMITS.period),
    detail: clampString(item.detail, FIELD_LIMITS.eduDetail),
    order: sanitizeOrder(item.order),
    visible: Boolean(item.visible),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `education/${item.id}`);
  }
}

export async function deleteEducation(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'education', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `education/${id}`);
  }
}

export async function saveLanguage(item: LanguageItem, isNew: boolean): Promise<void> {
  const uid = requireUid();
  const ref = doc(db, 'languages', item.id);
  const base = {
    name: clampString(item.name, FIELD_LIMITS.langName) || 'Language',
    proficiency: clampString(item.proficiency, FIELD_LIMITS.langProficiency) || 'Basic',
    order: sanitizeOrder(item.order),
    updatedAt: serverTimestamp(),
  };
  try {
    if (isNew) {
      await setDoc(ref, { ...base, ownerUid: uid, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `languages/${item.id}`);
  }
}

export async function deleteLanguage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'languages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `languages/${id}`);
  }
}

export async function seedDefaultPortfolio(): Promise<void> {
  const uid = requireUid();
  const batch = writeBatch(db);

  batch.set(doc(db, 'siteConfig', 'main'), buildSiteConfigPayload(DEFAULT_SITE_CONFIG, uid));

  for (const h of DEFAULT_HIGHLIGHTS) {
    batch.set(doc(db, 'highlights', h.id), {
      value: h.value,
      title: h.title,
      subtitle: h.subtitle,
      order: h.order,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const exp of DEFAULT_EXPERIENCES) {
    batch.set(doc(db, 'experiences', exp.id), {
      company: exp.company,
      location: exp.location,
      role: exp.role,
      period: exp.period,
      layoutMode: exp.layoutMode,
      splitLeftTitle: exp.splitLeftTitle,
      splitLeftBody: exp.splitLeftBody,
      splitRightTitle: exp.splitRightTitle,
      splitRightBody: exp.splitRightBody,
      bullets: exp.bullets,
      order: exp.order,
      visible: exp.visible,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const prj of DEFAULT_PROJECTS) {
    batch.set(doc(db, 'projects', prj.id), {
      title: prj.title,
      organization: prj.organization,
      period: prj.period,
      category: prj.category,
      outcome: prj.outcome,
      summary: prj.summary,
      highlights: prj.highlights,
      imageUrl: prj.imageUrl,
      linkUrl: prj.linkUrl,
      linkLabel: prj.linkLabel,
      order: prj.order,
      visible: prj.visible,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const sk of DEFAULT_SKILLS) {
    batch.set(doc(db, 'skills', sk.id), {
      name: sk.name,
      context: sk.context,
      category: sk.category,
      order: sk.order,
      visible: sk.visible,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const edu of DEFAULT_EDUCATION) {
    batch.set(doc(db, 'education', edu.id), {
      institution: edu.institution,
      period: edu.period,
      detail: edu.detail,
      order: edu.order,
      visible: edu.visible,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const lang of DEFAULT_LANGUAGES) {
    batch.set(doc(db, 'languages', lang.id), {
      name: lang.name,
      proficiency: lang.proficiency,
      order: lang.order,
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seedDefaultPortfolio');
  }
}

// ---- Public Inquiry Submission & Owner Management ----
export async function submitInquiry(payload: {
  senderName: string;
  senderContact: string;
  message: string;
}): Promise<void> {
  const id = createSafeId('inq');
  const senderName = clampString(payload.senderName, FIELD_LIMITS.senderName);
  const senderContact = clampString(payload.senderContact, FIELD_LIMITS.senderContact);
  const message = clampString(payload.message, FIELD_LIMITS.message);

  if (senderName.length < 2) throw new Error('Please enter your name (at least 2 characters).');
  if (senderContact.length < 3) throw new Error('Please enter an email or phone number.');
  if (message.length < 5) throw new Error('Please write a short message.');

  try {
    await setDoc(doc(db, 'inquiries', id), {
      senderName,
      senderContact,
      message,
      status: 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inquiries/${id}`);
  }
}

export async function updateInquiryStatus(id: string, status: InquiryStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'inquiries', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
  }
}

export async function deleteInquiry(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inquiries/${id}`);
  }
}
