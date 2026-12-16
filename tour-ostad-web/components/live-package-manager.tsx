'use client';

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { apiFetch, type ApiError } from '@/lib/api-client';
import { inclusiveCalendarDays, tripEndDate } from '@/lib/departures/date-range';
import { departureCreateSchema, departureUpdateSchema } from '@/lib/departures/departure-validation';
import { itineraryDayCreateSchema } from '@/lib/itinerary/itinerary-validation';
import { defaultPackageTag } from '@/lib/packages/package-label';
import { packageUpdateSchema } from '@/lib/packages/package-validation';
import { AdminShell, AdminTable } from './admin-shell';

type Draft = {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  destination: string;
  status: string;
  tag: string;
  description: string;
  descriptionBn: string | null;
  durationDays: number;
  difficulty: 'easy' | 'moderate' | 'challenging';
  confirmationMode: 'AutoPayment' | 'AdminApproval';
  startingPrice: { amount: number; currency: 'BDT' };
  inclusions: string[];
  exclusions: string[];
  terms: string | null;
  cancellationPolicy: string | null;
  faq: Array<{ question: string; answer: string }>;
  coverMediaId: string | null;
  galleryMediaIds: string[];
  updatedAt: string;
  departureId?: string;
};

type PackageEditFields = {
  title: string;
  titleBn: string;
  slug: string;
  destination: string;
  tag: string;
  description: string;
  descriptionBn: string;
  difficulty: Draft['difficulty'];
  confirmationMode: Draft['confirmationMode'];
  startingPrice: string;
  inclusions: string;
  exclusions: string;
  terms: string;
  cancellationPolicy: string;
  durationDays: string;
  meetingPoint: string;
  capacity: string;
  adultPrice: string;
  childPrice: string;
  infantPrice: string;
  departureDate: string;
  endDate: string;
};

const EMPTY_PACKAGE_EDIT: PackageEditFields = {
  title: '',
  titleBn: '',
  slug: '',
  destination: '',
  tag: '',
  description: '',
  descriptionBn: '',
  difficulty: 'easy',
  confirmationMode: 'AdminApproval',
  startingPrice: '',
  inclusions: '',
  exclusions: '',
  terms: '',
  cancellationPolicy: '',
  durationDays: '',
  meetingPoint: '',
  capacity: '',
  adultPrice: '',
  childPrice: '',
  infantPrice: '',
  departureDate: '',
  endDate: '',
};

type PackageDeparture = {
  id: string;
  status: string;
  startDate: string;
  endDate: string;
  meetingPoint: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  prices: { adult: number; child: number; infant: number };
};

type PackageEditorData = Draft & {
  itinerary: Array<ItineraryDraft & {
    id: string;
    dayNumber: number;
    titleBn: string | null;
    bodyBn: string | null;
    mediaIds: string[];
  }>;
  departures: PackageDeparture[];
  coverImage: UploadedMedia | null;
  galleryImages: UploadedMedia[];
};

type UploadedMedia = {
  id: string;
  url: string;
  alt: string;
  originalAlt?: string;
};

type ItineraryDraft = {
  id?: string;
  title: string;
  titleBn?: string | null;
  body: string;
  bodyBn?: string | null;
  location: string;
  mediaIds?: string[];
  slots: ScheduleSlotDraft[];
};

type ScheduleSlotDraft = {
  time: string;
  window: string;
  activity: string;
};

const EMPTY_ITINERARY_DAY: ItineraryDraft = {
  title: '',
  body: '',
  location: '',
  slots: [],
};
const MAX_DESCRIPTION_WORDS = 500;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/avif', 'image/jpeg', 'image/png', 'image/webp']);
const PACKAGE_STATUS_FILTERS = ['All', 'Draft', 'Published', 'Archived'] as const;
type PackageStatusFilter = (typeof PACKAGE_STATUS_FILTERS)[number];

function bangladeshToday() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function wordCount(value: string) {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <small id={id} className="admin-field-error" role="alert">
      {message}
    </small>
  ) : null;
}

function addIssues(
  target: Record<string, string>,
  issues: Array<{ path: PropertyKey[]; message: string }>,
  prefix = '',
) {
  for (const issue of issues) {
    const key = [prefix, ...issue.path.map(String)].filter(Boolean).join('.');
    if (key && !target[key]) target[key] = issue.message;
  }
}

export function LivePackageManager() {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [message, setMessage] = useState('');
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [packagesError, setPackagesError] = useState('');
  const [reloadPackages, setReloadPackages] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<PackageStatusFilter>('All');
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingPackage, setEditingPackage] = useState<PackageEditorData | null>(null);
  const [editValues, setEditValues] = useState<PackageEditFields>(EMPTY_PACKAGE_EDIT);
  const [editItinerary, setEditItinerary] = useState<ItineraryDraft[]>([]);
  const [editFaq, setEditFaq] = useState<Array<{ question: string; answer: string }>>([]);
  const [editDepartureId, setEditDepartureId] = useState('');
  const [editCover, setEditCover] = useState<UploadedMedia | null>(null);
  const [editGallery, setEditGallery] = useState<UploadedMedia[]>([]);
  const [editCoverAlt, setEditCoverAlt] = useState('');
  const [editGalleryAlt, setEditGalleryAlt] = useState('');
  const [editUploading, setEditUploading] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [editLoadingId, setEditLoadingId] = useState('');
  const [archiveTarget, setArchiveTarget] = useState<Draft | null>(null);
  const [archivingId, setArchivingId] = useState('');
  const [restoringId, setRestoringId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [cover, setCover] = useState<UploadedMedia | null>(null);
  const [gallery, setGallery] = useState<UploadedMedia[]>([]);
  const [coverAlt, setCoverAlt] = useState('');
  const [galleryAlt, setGalleryAlt] = useState('');
  const [inclusionsText, setInclusionsText] = useState('');
  const [exclusionsText, setExclusionsText] = useState('');
  const [itinerary, setItinerary] = useState<ItineraryDraft[]>([
    { ...EMPTY_ITINERARY_DAY },
  ]);
  const [durationDays, setDurationDays] = useState(3);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [publishError, setPublishError] = useState('');

  useEffect(() => {
    if (!startDate || !Number.isInteger(durationDays) || durationDays < 1 || durationDays > 90) {
      return;
    }
    setEndDate(tripEndDate(startDate, durationDays));
  }, [durationDays, startDate]);

  useEffect(() => {
    if (editDepartureId !== 'new' || !editValues.departureDate) return;
    const parsedDays = Number(editValues.durationDays);
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 90) return;
    const expectedEnd = tripEndDate(editValues.departureDate, parsedDays);
    setEditValues((current) => current.endDate === expectedEnd
      ? current
      : { ...current, endDate: expectedEnd });
  }, [editDepartureId, editValues.departureDate, editValues.durationDays]);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingPackages(true);
    setPackagesError('');
    apiFetch<Draft[]>('/admin/packages?page=1&pageSize=100', {
      forceLive: true,
      signal: controller.signal,
      refreshSessionOnUnauthorized: true,
    })
      .then((rows) => {
        setDrafts(rows);
        setMessage('');
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setPackagesError(err.error?.message ?? 'Could not load packages.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPackages(false);
      });
    return () => controller.abort();
  }, [reloadPackages]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('create') !== '1') {
      return;
    }
    setShowForm(true);
    window.history.replaceState(
      window.history.state,
      '',
      window.location.pathname,
    );
  }, []);

  useEffect(() => {
    if (!showForm) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowForm(false);
    };

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [showForm]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const field = (name: string) => String(values.get(name) ?? '').trim();
    const errors: Record<string, string> = {};
    const requiredText = (name: string, label: string, min: number, max: number) => {
      const value = field(name);
      if (value.length < min) errors[name] = `${label} must be at least ${min} characters.`;
      else if (value.length > max) errors[name] = `${label} must be ${max} characters or fewer.`;
      return value;
    };
    const numberField = (name: string, label: string, min: number, max: number) => {
      const raw = field(name);
      const value = Number(raw);
      if (!raw || !Number.isSafeInteger(value) || value < min || value > max) {
        errors[name] = `${label} must be a whole number from ${min.toLocaleString()} to ${max.toLocaleString()}.`;
      }
      return value;
    };
    const listField = (name: 'inclusions' | 'exclusions', label: string) => {
      const raw = field(name);
      const items = raw.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
      if (raw.length > 24_000 || items.length > 100) {
        errors[name] = `${label} can contain up to 100 entries.`;
      } else if (items.some((item) => item.length > 240)) {
        errors[name] = `Each ${label.toLowerCase()} entry must be 240 characters or fewer.`;
      }
      return items;
    };

    requiredText('title', 'Title', 3, 160);
    const slug = requiredText('slug', 'URL slug', 3, 120);
    if (field('tag').length > 60) errors.tag = 'Badge text must be 60 characters or fewer.';
    if (slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errors.slug = 'Use lowercase letters, numbers, and hyphens only.';
    }
    requiredText('destination', 'Destination', 2, 120);
    requiredText('meetingPoint', 'Meeting point', 3, 300);
    const description = requiredText('description', 'Description', 20, 30_000);
    if (wordCount(description) > MAX_DESCRIPTION_WORDS) {
      errors.description = 'Description must be 500 words or fewer.';
    }

    const parsedDuration = numberField('durationDays', 'Trip days', 1, 90);
    numberField('capacity', 'Seat capacity', 1, 10_000);
    numberField('startingPrice', 'Starting price', 0, Number.MAX_SAFE_INTEGER);
    numberField('adultPrice', 'Adult price', 0, Number.MAX_SAFE_INTEGER);
    numberField('childPrice', 'Child price', 0, Number.MAX_SAFE_INTEGER);
    numberField('infantPrice', 'Infant price', 0, Number.MAX_SAFE_INTEGER);

    const departureDate = field('departureDate');
    const endDate = field('endDate');
    if (!departureDate) errors.departureDate = 'Choose a departure date.';
    else if (departureDate < bangladeshToday()) {
      errors.departureDate = 'Choose today or a future departure date.';
    }
    if (!endDate) errors.endDate = 'Choose a return date.';
    else if (departureDate && endDate < departureDate) {
      errors.endDate = 'Return date cannot be before the departure date.';
    } else if (departureDate && Number.isSafeInteger(parsedDuration)) {
      const span = inclusiveCalendarDays(departureDate, endDate);
      if (span !== parsedDuration) {
        const expectedEnd = tripEndDate(departureDate, parsedDuration);
        errors.endDate = parsedDuration === 1
          ? 'For a 1-day trip, the return date must be the departure date.'
          : `For a ${parsedDuration}-day trip, choose ${expectedEnd} as the return date.`;
      }
    }

    const inclusions = listField('inclusions', 'Inclusions');
    const exclusions = listField('exclusions', 'Exclusions');

    itinerary.forEach((day, index) => {
      if (day.title.trim().length < 3 || day.title.trim().length > 160) {
        errors[`itinerary.${index}.title`] = 'Event title must be 3–160 characters.';
      }
      if (day.location.trim().length > 240) {
        errors[`itinerary.${index}.location`] = 'Location must be 240 characters or fewer.';
      }
      if (day.body.trim().length < 10 || day.body.trim().length > 30_000) {
        errors[`itinerary.${index}.body`] = 'Event details must be 10–30,000 characters.';
      } else if (wordCount(day.body) > MAX_DESCRIPTION_WORDS) {
        errors[`itinerary.${index}.body`] = 'Event details must be 500 words or fewer.';
      }
      day.slots.forEach((slot, slotIndex) => {
        const key = `itinerary.${index}.slots.${slotIndex}`;
        if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot.time)) {
          errors[`${key}.time`] = 'Use 24-hour time, such as 08:30.';
        }
        if (slot.window.trim().length < 2 || slot.window.trim().length > 40) {
          errors[`${key}.window`] = 'Time of day must be 2–40 characters.';
        }
        if (slot.activity.trim().length < 3 || slot.activity.trim().length > 30_000) {
          errors[`${key}.activity`] = 'Schedule activity must be 3–30,000 characters.';
        } else if (wordCount(slot.activity) > MAX_DESCRIPTION_WORDS) {
          errors[`${key}.activity`] = 'Schedule activity must be 500 words or fewer.';
        }
      });
    });
    if (itinerary.length !== parsedDuration) {
      errors.itinerary = 'Add event details for every day of the trip.';
    }

    if (Object.keys(errors).length) {
      setFormErrors(errors);
      setFormError('Please correct the highlighted fields.');
      return;
    }

    if (uploading) {
      setFormError('Wait for image uploads to finish before saving.');
      return;
    }

    setFormErrors({});
    setFormError('');
    setBusy(true);
    try {
      const result = await apiFetch<Draft>('/admin/packages', {
        method: 'POST',
        refreshSessionOnUnauthorized: true,
        body: JSON.stringify({
          title: field('title'),
          slug: field('slug'),
          tag: field('tag') || undefined,
          destination: field('destination'),
          description: field('description'),
          difficulty: field('difficulty'),
          startingPrice: Number(field('startingPrice')),
          inclusions,
          exclusions,
          durationDays: Number(field('durationDays')),
          coverMediaId: cover?.id ?? null,
          galleryMediaIds: gallery.map((image) => image.id),
          itinerary: itinerary.map((day) => ({
            title: day.title.trim(),
            body: day.body.trim(),
            location: day.location.trim() || null,
            slots: day.slots.map((slot) => ({
              time: slot.time,
              window: slot.window.trim(),
              activity: slot.activity.trim(),
            })),
          })),
          departure: {
            startDate: field('departureDate'),
            endDate: field('endDate'),
            meetingPoint: field('meetingPoint'),
            capacity: Number(field('capacity')),
            prices: {
              adult: Number(field('adultPrice')),
              child: Number(field('childPrice')),
              infant: Number(field('infantPrice')),
            },
          },
        }),
      });
      setDrafts((old) => [result, ...old]);
      form.reset();
      setCover(null);
      setGallery([]);
      setCoverAlt('');
      setGalleryAlt('');
      setInclusionsText('');
      setExclusionsText('');
      setItinerary([{ ...EMPTY_ITINERARY_DAY }]);
      setDurationDays(3);
      setStartDate('');
      setEndDate('');
      setFormErrors({});
      setMessage(`Draft saved; departure ${result.departureId}.`);
      setShowForm(false);
    } catch (err) {
      const apiError = err as ApiError;
      const serverFields = apiError.error?.fields ?? {};
      const aliases: Record<string, string> = {
        'departure.startDate': 'departureDate',
        'departure.endDate': 'endDate',
        'departure.meetingPoint': 'meetingPoint',
        'departure.capacity': 'capacity',
        'departure.prices.adult': 'adultPrice',
        'departure.prices.child': 'childPrice',
        'departure.prices.infant': 'infantPrice',
      };
      setFormErrors(
        Object.fromEntries(
          Object.entries(serverFields).map(([name, message]) => [
            aliases[name] ?? name,
            message,
          ]),
        ),
      );
      setFormError(apiError.error?.message ?? 'Could not save the package. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadMedia(file: File, alt: string) {
    const formData = new FormData();
    formData.set('file', file);
    formData.set('alt', alt);
    return apiFetch<UploadedMedia>('/admin/media', {
      method: 'POST',
      body: formData,
      refreshSessionOnUnauthorized: true,
    });
  }

  async function uploadImage(
    event: ChangeEvent<HTMLInputElement>,
    kind: 'cover' | 'gallery',
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const alt = (kind === 'cover' ? coverAlt : galleryAlt).trim();
    const altField = kind === 'cover' ? 'coverAlt' : 'galleryAlt';
    const fileField = kind === 'cover' ? 'coverFile' : 'galleryFile';
    if (alt.length < 3 || alt.length > 160) {
      setFormErrors((current) => ({
        ...current,
        [altField]: 'Alt text must be 3–160 characters.',
      }));
      input.value = '';
      return;
    }
    if (file.size < 1 || file.size > MAX_IMAGE_BYTES) {
      setFormErrors((current) => ({
        ...current,
        [fileField]: 'Choose an image no larger than 5 MB.',
      }));
      input.value = '';
      return;
    }
    if (!IMAGE_TYPES.has(file.type)) {
      setFormErrors((current) => ({
        ...current,
        [fileField]: 'Use a JPEG, PNG, WebP, or AVIF image.',
      }));
      input.value = '';
      return;
    }
    if (kind === 'gallery' && gallery.length >= 30) {
      setFormErrors((current) => ({
        ...current,
        galleryFile: 'A package can have up to 30 gallery images.',
      }));
      input.value = '';
      return;
    }

    setFormErrors((current) => {
      const next = { ...current };
      delete next[fileField];
      delete next[altField];
      return next;
    });
    setUploading(true);
    setFormError('');
    try {
      const uploaded = await uploadMedia(file, alt);
      if (kind === 'cover') setCover(uploaded);
      else {
        setGallery((current) => [...current, uploaded]);
        setGalleryAlt('');
      }
    } catch (error) {
      const apiError = error as ApiError;
      setFormErrors((current) => ({
        ...current,
        [fileField]:
          (apiError.error?.code === 'UNAUTHORIZED'
            ? 'Your sign-in session is no longer valid. Sign in again, then upload the image.'
            : undefined) ??
          apiError.error?.fields?.file ??
          apiError.error?.message ??
          'Image upload failed. Try again.',
      }));
    } finally {
      setUploading(false);
      input.value = '';
    }
  }

  async function uploadEditImage(
    event: ChangeEvent<HTMLInputElement>,
    kind: 'cover' | 'gallery',
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    const alt = (kind === 'cover' ? editCoverAlt : editGalleryAlt).trim();
    const fileField = kind === 'cover' ? 'coverFile' : 'galleryFile';
    const altField = kind === 'cover' ? 'coverAlt' : 'galleryAlt';
    if (alt.length < 3 || alt.length > 160) {
      setEditErrors((current) => ({ ...current, [altField]: 'Alt text must be 3–160 characters.' }));
      input.value = '';
      return;
    }
    if (file.size < 1 || file.size > MAX_IMAGE_BYTES) {
      setEditErrors((current) => ({ ...current, [fileField]: 'Choose an image no larger than 5 MB.' }));
      input.value = '';
      return;
    }
    if (!IMAGE_TYPES.has(file.type)) {
      setEditErrors((current) => ({ ...current, [fileField]: 'Use a JPEG, PNG, WebP, or AVIF image.' }));
      input.value = '';
      return;
    }
    if (kind === 'gallery' && editGallery.length >= 30) {
      setEditErrors((current) => ({ ...current, galleryFile: 'A package can have up to 30 gallery images.' }));
      input.value = '';
      return;
    }

    setEditErrors((current) => {
      const next = { ...current };
      delete next[fileField];
      delete next[altField];
      return next;
    });
    setEditUploading(true);
    setEditError('');
    try {
      const uploaded = await uploadMedia(file, alt);
      if (kind === 'cover') {
        setEditCover({ ...uploaded, originalAlt: uploaded.alt });
        setEditCoverAlt(uploaded.alt);
      }
      else {
        setEditGallery((current) => [...current, { ...uploaded, originalAlt: uploaded.alt }]);
        setEditGalleryAlt('');
      }
    } catch (error) {
      const apiError = error as ApiError;
      setEditErrors((current) => ({
        ...current,
        [fileField]:
          (apiError.error?.code === 'UNAUTHORIZED'
            ? 'Your sign-in session is no longer valid. Sign in again, then upload the image.'
            : undefined) ??
          apiError.error?.fields?.file ??
          apiError.error?.message ??
          'Image upload failed. Try again.',
      }));
    } finally {
      setEditUploading(false);
      input.value = '';
    }
  }

  async function publishPackage(pkg: Draft) {
    setPublishingId(pkg.id);
    setPublishError('');
    try {
      const departures = await apiFetch<PackageDeparture[]>(
        `/admin/departures?packageId=${encodeURIComponent(pkg.id)}&pageSize=100`,
        { refreshSessionOnUnauthorized: true },
      );
      const departure =
        (pkg.departureId
          ? departures.find((item) => item.id === pkg.departureId)
          : undefined) ??
        departures.find((item) => item.status === 'Published' || item.status === 'Scheduled') ??
        departures.find((item) => item.status === 'Draft');
      if (!departure) {
        throw new Error('Add a departure before publishing this package.');
      }
      const departureId = departure.id;
      if (departure.status === 'Draft') {
        await apiFetch(`/admin/departures/${encodeURIComponent(departureId)}/publish`, {
          method: 'POST',
          refreshSessionOnUnauthorized: true,
        });
      } else if (departure.status !== 'Published' && departure.status !== 'Scheduled') {
        throw new Error('Only draft, published, or scheduled departures can be published with this package.');
      }

      const published = await apiFetch<Draft>(
        `/admin/packages/${encodeURIComponent(pkg.id)}/publish`,
        { method: 'POST', refreshSessionOnUnauthorized: true },
      );
      setDrafts((current) =>
        current.map((item) =>
          item.id === pkg.id
            ? { ...item, ...published, departureId }
            : item,
        ),
      );
      setMessage(`Published "${pkg.title}" and its departure.`);
    } catch (error) {
      const apiError = error as ApiError;
      setPublishError(
        apiError.error?.message ??
          (error instanceof Error ? error.message : 'Could not publish the package. Please try again.'),
      );
    } finally {
      setPublishingId(null);
    }
  }

  async function openPackageEditor(pkg: Draft) {
    setEditLoadingId(pkg.id);
    setEditError('');
    setEditErrors({});
    try {
      const current = await apiFetch<PackageEditorData>(`/admin/packages/${encodeURIComponent(pkg.id)}`, {
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      const departure = current.departures.find((item) =>
        item.status === 'Draft' || item.status === 'Published' || item.status === 'Scheduled',
      );
      setEditingPackage(current);
      setEditValues({
        title: current.title,
        titleBn: current.titleBn ?? '',
        slug: current.slug,
        destination: current.destination,
        tag: current.tag,
        description: current.description,
        descriptionBn: current.descriptionBn ?? '',
        difficulty: current.difficulty,
        confirmationMode: current.confirmationMode,
        startingPrice: String(current.startingPrice.amount),
        inclusions: current.inclusions.join('\n'),
        exclusions: current.exclusions.join('\n'),
        terms: current.terms ?? '',
        cancellationPolicy: current.cancellationPolicy ?? '',
        durationDays: String(current.durationDays),
        meetingPoint: departure?.meetingPoint ?? '',
        capacity: departure ? String(departure.capacity) : '',
        adultPrice: departure ? String(departure.prices.adult) : '',
        childPrice: departure ? String(departure.prices.child) : '',
        infantPrice: departure ? String(departure.prices.infant) : '',
        departureDate: departure?.startDate.slice(0, 10) ?? '',
        endDate: departure?.endDate.slice(0, 10) ?? '',
      });
      setEditItinerary(current.itinerary.map((day) => ({
        ...day,
        location: day.location ?? '',
      })));
      setEditFaq(current.faq ?? []);
      setEditDepartureId(departure?.id ?? '');
      setEditCover(current.coverImage ? {
        ...current.coverImage,
        originalAlt: current.coverImage.alt,
      } : null);
      setEditGallery(current.galleryImages.map((image) => ({
        ...image,
        originalAlt: image.alt,
      })));
      setEditCoverAlt(current.coverImage?.alt ?? '');
      setEditGalleryAlt('');
    } catch (error) {
      const apiError = error as ApiError;
      setPackagesError(apiError.error?.message ?? 'Could not load this package for editing.');
    } finally {
      setEditLoadingId('');
    }
  }

  async function savePackageEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingPackage || editBusy) return;
    if (editUploading) {
      setEditError('Wait for image uploads to finish before saving.');
      return;
    }

    const errors: Record<string, string> = {};
    const inclusions = editValues.inclusions.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const exclusions = editValues.exclusions.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const packagePayload = {
      title: editValues.title.trim(),
      titleBn: editValues.titleBn.trim() || null,
      slug: editValues.slug.trim(),
      destination: editValues.destination.trim(),
      tag: editValues.tag.trim() || defaultPackageTag(editValues.difficulty),
      description: editValues.description.trim(),
      descriptionBn: editValues.descriptionBn.trim() || null,
      durationDays: Number(editValues.durationDays),
      difficulty: editValues.difficulty,
      confirmationMode: editValues.confirmationMode,
      startingPrice: Number(editValues.startingPrice),
      inclusions,
      exclusions,
      terms: editValues.terms.trim() || null,
      cancellationPolicy: editValues.cancellationPolicy.trim() || null,
      faq: editFaq.map((item) => ({
        question: item.question.trim(),
        answer: item.answer.trim(),
      })),
      coverMediaId: editCover?.id ?? null,
      galleryMediaIds: editGallery.map((image) => image.id),
    };
    const packageResult = packageUpdateSchema.safeParse(packagePayload);
    if (!packageResult.success) addIssues(errors, packageResult.error.issues);

    const durationDays = Number(editValues.durationDays);
    const itineraryPayload = editItinerary.map((day) => ({
      title: day.title.trim(),
      titleBn: day.titleBn?.trim() || null,
      body: day.body.trim(),
      bodyBn: day.bodyBn?.trim() || null,
      location: day.location.trim() || null,
      mediaIds: day.mediaIds ?? [],
      slots: day.slots.map((slot) => ({
        time: slot.time,
        window: slot.window.trim(),
        activity: slot.activity.trim(),
      })),
    }));
    if (editItinerary.length !== durationDays) {
      errors.itinerary = 'Add event details for every day of the trip.';
    }
    itineraryPayload.forEach((day, index) => {
      const result = itineraryDayCreateSchema.safeParse(day);
      if (!result.success) addIssues(errors, result.error.issues, `itinerary.${index}`);
    });
    if (editCover && (editCoverAlt.trim().length < 3 || editCoverAlt.trim().length > 160)) {
      errors.coverAlt = 'Alt text must be 3–160 characters.';
    }
    editGallery.forEach((image, index) => {
      if (image.alt.trim().length < 3 || image.alt.trim().length > 160) {
        errors[`galleryImages.${index}.alt`] = 'Alt text must be 3–160 characters.';
      }
    });

    const selectedDeparture = editingPackage.departures.find((item) => item.id === editDepartureId);
    const isNewDeparture = editDepartureId === 'new';
    const canEditDeparture = isNewDeparture || Boolean(
      selectedDeparture &&
      ['Draft', 'Published', 'Scheduled'].includes(selectedDeparture.status),
    );
    const fullDeparturePayload = {
      startDate: editValues.departureDate,
      endDate: editValues.endDate,
      meetingPoint: editValues.meetingPoint.trim(),
      capacity: Number(editValues.capacity),
      prices: {
        adult: Number(editValues.adultPrice),
        child: Number(editValues.childPrice),
        infant: Number(editValues.infantPrice),
      },
    };
    const departurePayload = isNewDeparture
      ? fullDeparturePayload
      : {
          ...(selectedDeparture?.startDate.slice(0, 10) !== editValues.departureDate
            ? { startDate: editValues.departureDate }
            : {}),
          ...(selectedDeparture?.endDate.slice(0, 10) !== editValues.endDate
            ? { endDate: editValues.endDate }
            : {}),
          meetingPoint: fullDeparturePayload.meetingPoint,
          capacity: fullDeparturePayload.capacity,
          prices: fullDeparturePayload.prices,
        };
    if (canEditDeparture) {
      const departureResult = isNewDeparture
        ? departureCreateSchema.safeParse(fullDeparturePayload)
        : departureUpdateSchema.safeParse(departurePayload);
      if (!departureResult.success) addIssues(errors, departureResult.error.issues, 'departure');
      if (
        selectedDeparture &&
        editValues.departureDate < bangladeshToday() &&
        editValues.departureDate !== selectedDeparture.startDate.slice(0, 10)
      ) {
        errors['departure.startDate'] = 'Choose today or a future departure date.';
      }
      if (
        Number.isSafeInteger(durationDays) &&
        inclusiveCalendarDays(editValues.departureDate, editValues.endDate) !== durationDays
      ) {
        errors['departure.endDate'] = `Return date must make this a ${durationDays}-day trip.`;
      }
      if (selectedDeparture && Number.isSafeInteger(departurePayload.capacity)) {
        const occupied = selectedDeparture.confirmedSeats + selectedDeparture.heldSeats;
        if (departurePayload.capacity < occupied) {
          errors['departure.capacity'] = `Capacity cannot be lower than ${occupied} confirmed or held seats.`;
        }
      }
    }
    if (
      canEditItinerary &&
      Number.isSafeInteger(durationDays) &&
      durationDays !== editingPackage.durationDays &&
      !canEditDeparture
    ) {
      errors.durationDays = 'Select an editable departure or add a new departure before changing trip duration.';
    }

    if (Object.keys(errors).length) {
      setEditErrors(errors);
      setEditError('Please correct the highlighted fields before saving.');
      return;
    }

    setEditErrors({});
    setEditError('');
    setEditBusy(true);
    let stage = 'Package details and images';
    let serverFieldPrefix = '';
    const savedStages: string[] = [];
    let updatedPackage: Draft = editingPackage;
    let persistedDays: PackageEditorData['itinerary'] = [...editingPackage.itinerary];
    let desiredDays = editItinerary.map((day) => ({ ...day }));
    let persistedDepartures = [...editingPackage.departures];
    let persistedCover = editCover;
    let persistedGallery = [...editGallery];
    try {
      stage = 'Image alt text';
      if (
        persistedCover &&
        editCoverAlt.trim() !== (persistedCover.originalAlt ?? persistedCover.alt)
      ) {
        serverFieldPrefix = 'coverAlt';
        const updatedCover = await apiFetch<UploadedMedia>(
          `/admin/media/${encodeURIComponent(persistedCover.id)}`,
          {
            method: 'PATCH',
            forceLive: true,
            refreshSessionOnUnauthorized: true,
            body: JSON.stringify({ alt: editCoverAlt.trim() }),
          },
        );
        persistedCover = { ...updatedCover, originalAlt: updatedCover.alt };
        savedStages.push('Cover image alt text');
      }
      for (const [index, image] of persistedGallery.entries()) {
        if (image.alt.trim() === (image.originalAlt ?? image.alt)) continue;
        serverFieldPrefix = `galleryImages.${index}.alt`;
        const updatedImage = await apiFetch<UploadedMedia>(
          `/admin/media/${encodeURIComponent(image.id)}`,
          {
            method: 'PATCH',
            forceLive: true,
            refreshSessionOnUnauthorized: true,
            body: JSON.stringify({ alt: image.alt.trim() }),
          },
        );
        persistedGallery[index] = { ...updatedImage, originalAlt: updatedImage.alt };
        savedStages.push(`Gallery image ${index + 1} alt text`);
      }

      stage = 'Package details and images';
      serverFieldPrefix = '';
      updatedPackage = await apiFetch<Draft>(`/admin/packages/${encodeURIComponent(editingPackage.id)}`, {
        method: 'PATCH',
        forceLive: true,
        refreshSessionOnUnauthorized: true,
        body: JSON.stringify(packagePayload),
      });
      savedStages.push('Package details and images');
      setDrafts((current) => current.map((item) => item.id === updatedPackage.id ? updatedPackage : item));

      if (editingPackage.status === 'Draft') {
        stage = 'Itinerary';
        const desiredIds = new Set(desiredDays.flatMap((day) => day.id ? [day.id] : []));
        for (const day of [...persistedDays]) {
          if (!desiredIds.has(day.id)) {
            persistedDays = await apiFetch<PackageEditorData['itinerary']>(
              `/admin/packages/${encodeURIComponent(editingPackage.id)}/itinerary/${encodeURIComponent(day.id)}`,
              { method: 'DELETE', forceLive: true, refreshSessionOnUnauthorized: true },
            );
          }
        }
        const targetExistingIds = desiredDays.flatMap((day) => day.id ? [day.id] : []);
        const persistedExistingIds = persistedDays.map((day) => day.id);
        if (
          targetExistingIds.length > 1 &&
          targetExistingIds.some((id, index) => id !== persistedExistingIds[index])
        ) {
          persistedDays = await apiFetch<PackageEditorData['itinerary']>(
            `/admin/packages/${encodeURIComponent(editingPackage.id)}/itinerary/reorder`,
            {
              method: 'PUT',
              forceLive: true,
              refreshSessionOnUnauthorized: true,
              body: JSON.stringify({ orderedDayIds: targetExistingIds }),
            },
          );
        }
        for (const [index, day] of desiredDays.entries()) {
          const payload = itineraryPayload[index];
          if (day.id) {
            serverFieldPrefix = `itinerary.${index}`;
            const updatedDay = await apiFetch<PackageEditorData['itinerary'][number]>(
              `/admin/packages/${encodeURIComponent(editingPackage.id)}/itinerary/${encodeURIComponent(day.id)}`,
              {
                method: 'PATCH',
                forceLive: true,
                refreshSessionOnUnauthorized: true,
                body: JSON.stringify(payload),
              },
            );
            persistedDays = persistedDays.map((item) => item.id === updatedDay.id ? updatedDay : item);
          } else {
            serverFieldPrefix = `itinerary.${index}`;
            const createdDay = await apiFetch<PackageEditorData['itinerary'][number]>(
              `/admin/packages/${encodeURIComponent(editingPackage.id)}/itinerary`,
              {
                method: 'POST',
                forceLive: true,
                refreshSessionOnUnauthorized: true,
                body: JSON.stringify(payload),
              },
            );
            desiredDays = desiredDays.map((item, dayIndex) =>
              dayIndex === index ? { ...item, id: createdDay.id } : item,
            );
            persistedDays = [...persistedDays, createdDay].sort((left, right) => left.dayNumber - right.dayNumber);
          }
        }
        savedStages.push('Itinerary');
      }

      if (canEditDeparture) {
        stage = 'Departure and pricing';
        serverFieldPrefix = 'departure';
        const endpoint = isNewDeparture
          ? `/admin/packages/${encodeURIComponent(editingPackage.id)}/departures`
          : `/admin/departures/${encodeURIComponent(editDepartureId)}`;
        const savedDeparture = await apiFetch<PackageDeparture>(endpoint, {
          method: isNewDeparture ? 'POST' : 'PATCH',
          forceLive: true,
          refreshSessionOnUnauthorized: true,
          body: JSON.stringify(departurePayload),
        });
        persistedDepartures = isNewDeparture
          ? [...persistedDepartures, savedDeparture]
          : persistedDepartures.map((item) => item.id === savedDeparture.id ? savedDeparture : item);
        savedStages.push('Departure and pricing');
      }

      setEditingPackage(null);
      setEditErrors({});
      setMessage(`Updated "${updatedPackage.title}" and saved all editable package changes.`);
    } catch (error) {
      const apiError = error as ApiError;
      const serverFields = apiError.error?.fields ?? {};
      if (Object.keys(serverFields).length) {
        const departureFields = new Set([
          'startDate',
          'endDate',
          'meetingPoint',
          'capacity',
          'prices.adult',
          'prices.child',
          'prices.infant',
        ]);
        setEditErrors(Object.fromEntries(
          Object.entries(serverFields).map(([name, message]) => {
            if (name.startsWith('departure.') || name.startsWith('itinerary.') || name.startsWith('faq.')) {
              return [name, message];
            }
            if (name === 'alt') return [serverFieldPrefix || 'coverAlt', message];
            if (stage === 'Itinerary' && serverFieldPrefix) return [`${serverFieldPrefix}.${name}`, message];
            if (stage === 'Departure and pricing' && departureFields.has(name)) return [`departure.${name}`, message];
            return [name, message];
          }),
        ));
      }
      const details = apiError.error?.message ?? 'Could not save package updates. Please try again.';
      const partial = savedStages.length
        ? ` Previously saved: ${savedStages.join(', ')}. The ${stage.toLowerCase()} step may be partially saved; correct the issue and save again.`
        : '';
      setEditError(`${stage} failed: ${details}${partial}`);
      setEditingPackage((current) => current ? {
        ...current,
        ...updatedPackage,
        itinerary: persistedDays,
        departures: persistedDepartures,
        coverImage: persistedCover,
        galleryImages: persistedGallery,
      } : current);
      setEditItinerary(desiredDays);
      setEditCover(persistedCover);
      setEditGallery(persistedGallery);
    } finally {
      setEditBusy(false);
    }
  }

  async function archivePackage(pkg: Draft) {
    setArchivingId(pkg.id);
    setPackagesError('');
    try {
      const archived = await apiFetch<Draft>(`/admin/packages/${encodeURIComponent(pkg.id)}/archive`, {
        method: 'POST',
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      setDrafts((current) => current.map((item) => item.id === archived.id ? archived : item));
      setMessage(`Archived "${archived.title}". It is no longer listed publicly.`);
      setArchiveTarget(null);
    } catch (error) {
      const apiError = error as ApiError;
      setPackagesError(apiError.error?.message ?? 'Could not archive this package.');
      setArchiveTarget(null);
    } finally {
      setArchivingId('');
    }
  }

  async function restorePackage(pkg: Draft) {
    setRestoringId(pkg.id);
    setPackagesError('');
    try {
      const restored = await apiFetch<Draft>(`/admin/packages/${encodeURIComponent(pkg.id)}/restore`, {
        method: 'POST',
        forceLive: true,
        refreshSessionOnUnauthorized: true,
      });
      setDrafts((current) => current.map((item) => item.id === restored.id ? restored : item));
      setMessage(`Restored "${restored.title}" as a draft. It remains hidden until you publish it.`);
    } catch (error) {
      const apiError = error as ApiError;
      setPackagesError(apiError.error?.message ?? 'Could not restore this package.');
    } finally {
      setRestoringId('');
    }
  }

  const visiblePackages = drafts.filter((pkg) => {
    if (statusFilter !== 'All' && pkg.status !== statusFilter) return false;
    const needle = query.trim().toLowerCase();
    return !needle || `${pkg.title} ${pkg.destination} ${pkg.slug}`.toLowerCase().includes(needle);
  });

  const isInvalid = (name: string) => Boolean(formErrors[name]);
  const errorId = (name: string) => `${name.replaceAll('.', '-')}-error`;
  const editErrorId = (name: string) => `edit-${name.replaceAll('.', '-')}-error`;
  const selectedEditDeparture = editingPackage?.departures.find((item) => item.id === editDepartureId);
  const canEditSelectedDeparture = editDepartureId === 'new' || Boolean(
    selectedEditDeparture &&
    ['Draft', 'Published', 'Scheduled'].includes(selectedEditDeparture.status),
  );
  const canEditItinerary = editingPackage?.status === 'Draft';

  return (
    <AdminShell
      title="Tours and departures"
      subtitle="Manage packages and departure capacity."
      heroAction={
        <button
          type="button"
          className="admin-hero-cta"
          onClick={() => setShowForm(true)}
        >
          + Add package / tour
        </button>
      }
    >
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Total packages</span><span className="admin-kpi-icon tone-teal">✦</span></div>
          <strong>{drafts.length}</strong>
          <small>Across all statuses</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Published</span><span className="admin-kpi-icon tone-mint">✓</span></div>
          <strong>{drafts.filter((item) => item.status === 'Published').length}</strong>
          <small>Visible in the public catalog</small>
        </div>
        <div className="admin-kpi-card">
          <div className="admin-kpi-top"><span>Drafts</span><span className="admin-kpi-icon tone-amber">◷</span></div>
          <strong>{drafts.filter((item) => item.status === 'Draft').length}</strong>
          <small>Ready for review and publishing</small>
        </div>
      </div>
      <div className="admin-toolbar">
        <label className="admin-search-wrap">
          <span className="admin-search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by tour, destination, or slug..."
            aria-label="Search tour packages"
          />
        </label>
        <label className="admin-field tour-status-filter">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(event) => {
              const status = PACKAGE_STATUS_FILTERS.find((value) => value === event.target.value);
              if (status) setStatusFilter(status);
            }}
          >
            <option value="All">All statuses</option>
            <option value="Draft">Draft</option>
            <option value="Published">Published</option>
            <option value="Archived">Archived</option>
          </select>
        </label>
        <span className="admin-badge is-teal">{visiblePackages.length} shown</span>
      </div>

      {message && <p className="admin-toast" role="status">✓ {message}</p>}
      {packagesError && (
        <div className="form-error" role="alert">
          <p>{packagesError}</p>
          <button type="button" className="soft-button" onClick={() => setReloadPackages((value) => value + 1)}>
            Retry
          </button>
        </div>
      )}
      {publishError && <p className="form-error" role="alert">{publishError}</p>}

      <section className="admin-card tour-package-list-card">
        <div className="admin-card-head">
          <div>
            <div className="admin-card-eyebrow">Package inventory</div>
            <h2>Tour packages</h2>
            <p>Edit public details, publish drafts, or archive tours no longer offered.</p>
          </div>
        </div>
        <AdminTable>
          <thead>
            <tr>
              <th>Package</th>
              <th>Destination</th>
              <th>Duration</th>
              <th>Starting price</th>
              <th>Status</th>
              <th>Last updated</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loadingPackages ? (
              <tr><td colSpan={7} className="tour-table-empty">Loading packages…</td></tr>
            ) : visiblePackages.length === 0 ? (
              <tr>
                <td colSpan={7} className="tour-table-empty">
                  {drafts.length ? 'No packages match your search.' : 'No tour packages have been created yet.'}
                </td>
              </tr>
            ) : visiblePackages.map((pkg) => (
              <tr key={pkg.id}>
                <td>
                  <div className="tour-package-name">
                    <strong>{pkg.title}</strong>
                    <small>/{pkg.slug}</small>
                  </div>
                </td>
                <td>{pkg.destination}</td>
                <td>{pkg.durationDays} {pkg.durationDays === 1 ? 'day' : 'days'}</td>
                <td>৳ {pkg.startingPrice.amount.toLocaleString()}</td>
                <td>
                  <span className={`admin-badge ${pkg.status === 'Published' ? 'is-completed' : pkg.status === 'Draft' ? 'is-amber' : 'is-cancelled'}`}>
                    {pkg.status}
                  </span>
                </td>
                <td>{new Date(pkg.updatedAt).toLocaleDateString()}</td>
                <td>
                  <div className="tour-package-actions">
                    {pkg.status === 'Archived' ? (
                      <button
                        type="button"
                        className="admin-row-btn is-primary"
                        onClick={() => void restorePackage(pkg)}
                        disabled={restoringId !== '' || archivingId !== ''}
                      >
                        {restoringId === pkg.id ? 'Restoring…' : 'Restore to Draft'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="admin-row-btn"
                        onClick={() => void openPackageEditor(pkg)}
                        disabled={editLoadingId === pkg.id}
                      >
                        {editLoadingId === pkg.id ? 'Loading…' : 'Edit'}
                      </button>
                    )}
                    {pkg.status === 'Draft' && (
                      <button
                        type="button"
                        className="admin-row-btn is-primary"
                        onClick={() => void publishPackage(pkg)}
                        disabled={publishingId !== null}
                      >
                        {publishingId === pkg.id ? 'Publishing…' : 'Publish'}
                      </button>
                    )}
                    {pkg.status !== 'Archived' && (
                      <button
                        type="button"
                        className="admin-row-btn is-danger"
                        onClick={() => setArchiveTarget(pkg)}
                        disabled={archivingId !== ''}
                      >
                        Archive
                      </button>
                    )}
                    {pkg.status === 'Published' && (
                      <a className="admin-row-btn" href={`/tours/${encodeURIComponent(pkg.slug)}`} target="_blank" rel="noreferrer">
                        View
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

      {editingPackage && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !editBusy) setEditingPackage(null);
          }}
        >
          <div className="admin-modal is-wide tour-studio-modal" role="dialog" aria-modal="true" aria-labelledby="edit-package-title">
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">Update package</span>
                <h3 id="edit-package-title">{editingPackage.title}</h3>
                <p>Changes are saved to MongoDB and reflected on the public tour page.</p>
              </div>
              <button type="button" className="admin-modal-close" aria-label="Close editor" onClick={() => setEditingPackage(null)} disabled={editBusy}>
                ×
              </button>
            </div>
            <form className="admin-modal-body tour-package-edit-form tour-studio-modal-form" onSubmit={savePackageEdit} noValidate>
              {editError && <p className="form-error" role="alert">{editError}</p>}
              <p className="admin-section-note">
                Edit public details, pricing, images, itinerary, and departure information. Updates are validated by the same rules as package creation.
                {editingPackage.status !== 'Draft' && ' Published-package itinerary and trip duration are locked; only Draft itineraries can be changed.'}
              </p>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Package details</h4>
                  <p>These details appear on the public tour page.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Tour title *</span>
                    <input required minLength={3} maxLength={160} placeholder="e.g. Bandarban Cloud Lines"
                      value={editValues.title} aria-invalid={Boolean(editErrors.title)} aria-describedby={editErrorId('title')}
                      onChange={(event) => setEditValues((value) => ({ ...value, title: event.target.value }))} />
                    <FieldError id={editErrorId('title')} message={editErrors.title} />
                  </label>
                  <label className="admin-field">
                    <span>Bengali title (optional)</span>
                    <input maxLength={160} placeholder="বাংলায় ট্যুরের নাম"
                      value={editValues.titleBn} aria-invalid={Boolean(editErrors.titleBn)} aria-describedby={editErrorId('titleBn')}
                      onChange={(event) => setEditValues((value) => ({ ...value, titleBn: event.target.value }))} />
                    <FieldError id={editErrorId('titleBn')} message={editErrors.titleBn} />
                  </label>
                  <label className="admin-field">
                    <span>URL slug *</span>
                    <input required minLength={3} maxLength={120} pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                      placeholder="bandarban-cloud-lines" value={editValues.slug}
                      aria-invalid={Boolean(editErrors.slug)} aria-describedby={editErrorId('slug')}
                      onChange={(event) => setEditValues((value) => ({ ...value, slug: event.target.value }))} />
                    <FieldError id={editErrorId('slug')} message={editErrors.slug} />
                  </label>
                  <label className="admin-field">
                    <span>Destination *</span>
                    <input required minLength={2} maxLength={120} placeholder="e.g. Bandarban" value={editValues.destination}
                      aria-invalid={Boolean(editErrors.destination)} aria-describedby={editErrorId('destination')}
                      onChange={(event) => setEditValues((value) => ({ ...value, destination: event.target.value }))} />
                    <FieldError id={editErrorId('destination')} message={editErrors.destination} />
                  </label>
                  <label className="admin-field">
                    <span>Highlight tag</span>
                    <input maxLength={60} placeholder="e.g. Most loved" value={editValues.tag}
                      aria-invalid={Boolean(editErrors.tag)} aria-describedby={editErrorId('tag')}
                      onChange={(event) => setEditValues((value) => ({ ...value, tag: event.target.value }))} />
                    <FieldError id={editErrorId('tag')} message={editErrors.tag} />
                  </label>
                  <label className="admin-field">
                    <span>Difficulty *</span>
                    <select value={editValues.difficulty} aria-invalid={Boolean(editErrors.difficulty)} aria-describedby={editErrorId('difficulty')}
                      onChange={(event) => {
                        const difficulty = event.target.value;
                        if (difficulty === 'easy' || difficulty === 'moderate' || difficulty === 'challenging') {
                          setEditValues((value) => ({ ...value, difficulty }));
                        }
                      }}>
                      <option value="easy">Easy</option>
                      <option value="moderate">Moderate</option>
                      <option value="challenging">Challenging</option>
                    </select>
                    <FieldError id={editErrorId('difficulty')} message={editErrors.difficulty} />
                  </label>
                  <label className="admin-field">
                    <span>Confirmation mode *</span>
                    <select value={editValues.confirmationMode} aria-invalid={Boolean(editErrors.confirmationMode)} aria-describedby={editErrorId('confirmationMode')}
                      onChange={(event) => {
                        const confirmationMode = event.target.value;
                        if (confirmationMode === 'AutoPayment' || confirmationMode === 'AdminApproval') {
                          setEditValues((value) => ({ ...value, confirmationMode }));
                        }
                      }}>
                      <option value="AdminApproval">Admin approval</option>
                      <option value="AutoPayment">Automatic after payment</option>
                    </select>
                    <FieldError id={editErrorId('confirmationMode')} message={editErrors.confirmationMode} />
                  </label>
                  <label className="admin-field">
                    <span>Trip duration (days) *</span>
                    <input type="number" min={1} max={90} step={1} required placeholder="e.g. 3"
                      value={editValues.durationDays} disabled={!canEditItinerary}
                      aria-invalid={Boolean(editErrors.durationDays)} aria-describedby={editErrorId('durationDays')}
                      onChange={(event) => setEditValues((value) => ({ ...value, durationDays: event.target.value }))} />
                    <small>{Number(editValues.durationDays) > 0 ? `${editValues.durationDays} days / ${Number(editValues.durationDays) - 1} nights` : 'Enter a trip length.'}</small>
                    <FieldError id={editErrorId('durationDays')} message={editErrors.durationDays} />
                  </label>
                  <label className="admin-field">
                    <span>Catalog-card starting price (BDT) *</span>
                    <input type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} required placeholder="e.g. 12000"
                      value={editValues.startingPrice} aria-invalid={Boolean(editErrors.startingPrice)} aria-describedby={editErrorId('startingPrice')}
                      onChange={(event) => setEditValues((value) => ({ ...value, startingPrice: event.target.value }))} />
                    <small>Displayed on tour cards; departure prices control checkout.</small>
                    <FieldError id={editErrorId('startingPrice')} message={editErrors.startingPrice} />
                  </label>
                  <label className="admin-field is-full">
                    <span>Description *</span>
                    <textarea required minLength={20} maxLength={30_000} rows={5}
                      placeholder="Describe the trip highlights and guest experience." value={editValues.description}
                      aria-invalid={Boolean(editErrors.description)} aria-describedby={editErrorId('description')}
                      onChange={(event) => setEditValues((value) => ({ ...value, description: event.target.value }))} />
                    <small>20–30,000 characters; maximum 500 words.</small>
                    <FieldError id={editErrorId('description')} message={editErrors.description} />
                  </label>
                  <label className="admin-field is-full">
                    <span>Bengali description</span>
                    <textarea maxLength={5000} rows={4} placeholder="ভ্রমণের বিবরণ বাংলায় লিখুন"
                      value={editValues.descriptionBn} aria-invalid={Boolean(editErrors.descriptionBn)} aria-describedby={editErrorId('descriptionBn')}
                      onChange={(event) => setEditValues((value) => ({ ...value, descriptionBn: event.target.value }))} />
                    <FieldError id={editErrorId('descriptionBn')} message={editErrors.descriptionBn} />
                  </label>
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>What guests receive</h4>
                  <p>One item per line; each item can be up to 240 characters.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Included in package</span>
                    <textarea rows={4} maxLength={24_000} placeholder={'Transport from Dhaka\nAccommodation\nBreakfast and dinner'}
                      value={editValues.inclusions} aria-invalid={Boolean(editErrors.inclusions)} aria-describedby={editErrorId('inclusions')}
                      onChange={(event) => setEditValues((value) => ({ ...value, inclusions: event.target.value }))} />
                    <FieldError id={editErrorId('inclusions')} message={editErrors.inclusions} />
                  </label>
                  <label className="admin-field">
                    <span>Not included / exclusions</span>
                    <textarea rows={4} maxLength={24_000} placeholder={'Personal shopping\nTravel insurance'}
                      value={editValues.exclusions} aria-invalid={Boolean(editErrors.exclusions)} aria-describedby={editErrorId('exclusions')}
                      onChange={(event) => setEditValues((value) => ({ ...value, exclusions: event.target.value }))} />
                    <FieldError id={editErrorId('exclusions')} message={editErrors.exclusions} />
                  </label>
                  <label className="admin-field">
                    <span>Terms and conditions</span>
                    <textarea rows={4} maxLength={5000} placeholder="Add any terms guests should know."
                      value={editValues.terms} aria-invalid={Boolean(editErrors.terms)} aria-describedby={editErrorId('terms')}
                      onChange={(event) => setEditValues((value) => ({ ...value, terms: event.target.value }))} />
                    <FieldError id={editErrorId('terms')} message={editErrors.terms} />
                  </label>
                  <label className="admin-field">
                    <span>Cancellation policy</span>
                    <textarea rows={4} maxLength={5000} placeholder="Explain cancellation and refund conditions."
                      value={editValues.cancellationPolicy} aria-invalid={Boolean(editErrors.cancellationPolicy)} aria-describedby={editErrorId('cancellationPolicy')}
                      onChange={(event) => setEditValues((value) => ({ ...value, cancellationPolicy: event.target.value }))} />
                    <FieldError id={editErrorId('cancellationPolicy')} message={editErrors.cancellationPolicy} />
                  </label>
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <div>
                    <h4>Frequently asked questions</h4>
                    <p>Optional answers shown with the package.</p>
                  </div>
                  <button type="button" className="soft-button" disabled={editFaq.length >= 50}
                    onClick={() => setEditFaq((current) => [...current, { question: '', answer: '' }])}>
                    + Add question
                  </button>
                </div>
                {editFaq.map((item, index) => (
                  <div className="admin-form-grid tour-faq-row" key={index}>
                    <label className="admin-field">
                      <span>Question {index + 1}</span>
                      <input maxLength={500} placeholder="e.g. What should I bring?"
                        value={item.question} aria-invalid={Boolean(editErrors[`faq.${index}.question`])}
                        aria-describedby={editErrorId(`faq.${index}.question`)}
                        onChange={(event) => setEditFaq((current) => current.map((faq, faqIndex) =>
                          faqIndex === index ? { ...faq, question: event.target.value } : faq,
                        ))} />
                      <FieldError id={editErrorId(`faq.${index}.question`)} message={editErrors[`faq.${index}.question`]} />
                    </label>
                    <label className="admin-field">
                      <span>Answer</span>
                      <textarea maxLength={2000} rows={3} placeholder="Write a helpful answer."
                        value={item.answer} aria-invalid={Boolean(editErrors[`faq.${index}.answer`])}
                        aria-describedby={editErrorId(`faq.${index}.answer`)}
                        onChange={(event) => setEditFaq((current) => current.map((faq, faqIndex) =>
                          faqIndex === index ? { ...faq, answer: event.target.value } : faq,
                        ))} />
                      <FieldError id={editErrorId(`faq.${index}.answer`)} message={editErrors[`faq.${index}.answer`]} />
                    </label>
                    <button type="button" className="admin-row-btn is-danger" aria-label={`Remove FAQ ${index + 1}`}
                      onClick={() => setEditFaq((current) => current.filter((_, faqIndex) => faqIndex !== index))}>
                      Remove question
                    </button>
                  </div>
                ))}
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <div>
                    <h4>Departure and pricing</h4>
                    <p>Return date must match the package duration; prices are validated before saving.</p>
                  </div>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field is-full">
                    <span>Departure to edit</span>
                    <select value={editDepartureId} onChange={(event) => {
                      const value = event.target.value;
                      setEditDepartureId(value);
                      const departure = editingPackage.departures.find((item) => item.id === value);
                      setEditValues((current) => ({
                        ...current,
                        meetingPoint: departure?.meetingPoint ?? '',
                        capacity: departure ? String(departure.capacity) : '',
                        adultPrice: departure ? String(departure.prices.adult) : '',
                        childPrice: departure ? String(departure.prices.child) : '',
                        infantPrice: departure ? String(departure.prices.infant) : '',
                        departureDate: departure?.startDate.slice(0, 10) ?? '',
                        endDate: departure?.endDate.slice(0, 10) ?? '',
                      }));
                    }}>
                      <option value="">Do not change a departure</option>
                      {editingPackage.departures.map((departure) => (
                        <option value={departure.id} key={departure.id}>
                          {departure.startDate.slice(0, 10)} · {departure.status} · {departure.meetingPoint}
                        </option>
                      ))}
                      <option value="new">+ Add a departure</option>
                    </select>
                  </label>
                  {editDepartureId === 'new' && (
                    <p className="admin-section-note is-full">This creates a new departure and its adult, child, and infant checkout price tiers.</p>
                  )}
                  {selectedEditDeparture && !canEditSelectedDeparture && (
                    <p className="form-error is-full">This departure is {selectedEditDeparture.status.toLowerCase()} and cannot be changed. Select another departure or add a new one.</p>
                  )}
                  {editDepartureId !== '' && (
                    <>
                      <label className="admin-field">
                        <span>Meeting point *</span>
                        <input required minLength={3} maxLength={300} placeholder="e.g. Dhanmondi, Dhaka"
                          disabled={!canEditSelectedDeparture} value={editValues.meetingPoint}
                          aria-invalid={Boolean(editErrors['departure.meetingPoint'])} aria-describedby={editErrorId('departure.meetingPoint')}
                          onChange={(event) => setEditValues((value) => ({ ...value, meetingPoint: event.target.value }))} />
                        <FieldError id={editErrorId('departure.meetingPoint')} message={editErrors['departure.meetingPoint']} />
                      </label>
                      <label className="admin-field">
                        <span>Seat capacity *</span>
                        <input type="number" min={1} max={10_000} step={1} required placeholder="e.g. 12"
                          disabled={!canEditSelectedDeparture} value={editValues.capacity}
                          aria-invalid={Boolean(editErrors['departure.capacity'])} aria-describedby={editErrorId('departure.capacity')}
                          onChange={(event) => setEditValues((value) => ({ ...value, capacity: event.target.value }))} />
                        <small>{selectedEditDeparture ? `${selectedEditDeparture.confirmedSeats} confirmed · ${selectedEditDeparture.heldSeats} on hold` : 'Set the maximum guest capacity.'}</small>
                        <FieldError id={editErrorId('departure.capacity')} message={editErrors['departure.capacity']} />
                      </label>
                      {([
                        ['adultPrice', 'Adult price (BDT)', 'adult'],
                        ['childPrice', 'Child price (BDT)', 'child'],
                        ['infantPrice', 'Infant price (BDT)', 'infant'],
                      ] as const).map(([field, label, priceType]) => (
                        <label className="admin-field" key={field}>
                          <span>{label} *</span>
                          <input type="number" min={0} max={Number.MAX_SAFE_INTEGER} step={1} required placeholder="e.g. 12000"
                            disabled={!canEditSelectedDeparture} value={editValues[field]}
                            aria-invalid={Boolean(editErrors[`departure.prices.${priceType}`])}
                            aria-describedby={editErrorId(`departure.prices.${priceType}`)}
                            onChange={(event) => setEditValues((value) => ({ ...value, [field]: event.target.value }))} />
                          <FieldError id={editErrorId(`departure.prices.${priceType}`)} message={editErrors[`departure.prices.${priceType}`]} />
                        </label>
                      ))}
                      <label className="admin-field">
                        <span>Departure date *</span>
                        <input type="date" required min={bangladeshToday()} disabled={!canEditSelectedDeparture}
                          value={editValues.departureDate}
                          aria-invalid={Boolean(editErrors['departure.startDate'])} aria-describedby={editErrorId('departure.startDate')}
                          onChange={(event) => setEditValues((value) => ({ ...value, departureDate: event.target.value }))} />
                        <FieldError id={editErrorId('departure.startDate')} message={editErrors['departure.startDate']} />
                      </label>
                      <label className="admin-field">
                        <span>Return date *</span>
                        <input type="date" required min={editValues.departureDate || bangladeshToday()} disabled={!canEditSelectedDeparture}
                          value={editValues.endDate}
                          aria-invalid={Boolean(editErrors['departure.endDate'])} aria-describedby={editErrorId('departure.endDate')}
                          onChange={(event) => setEditValues((value) => ({ ...value, endDate: event.target.value }))} />
                        <FieldError id={editErrorId('departure.endDate')} message={editErrors['departure.endDate']} />
                      </label>
                    </>
                  )}
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <div>
                    <h4>Day-by-day event details</h4>
                    <p>Enter one activity plan for each trip day. Timed schedule slots are also checkpoints.</p>
                  </div>
                  {canEditItinerary && (
                    <button type="button" className="soft-button"
                      disabled={editItinerary.length >= Number(editValues.durationDays) || editItinerary.length >= 90}
                      onClick={() => setEditItinerary((current) => [...current, { ...EMPTY_ITINERARY_DAY }])}>
                      + Add day
                    </button>
                  )}
                </div>
                {editErrors.itinerary && <p className="form-error" role="alert">{editErrors.itinerary}</p>}
                {!canEditItinerary && <p className="admin-section-note">Published itineraries are locked to protect already-booked guests.</p>}
                <div className="itinerary-builder-list">
                  {editItinerary.map((day, index) => {
                    const updateDay = (patch: Partial<ItineraryDraft>) => setEditItinerary((current) =>
                      current.map((item, dayIndex) => dayIndex === index ? { ...item, ...patch } : item),
                    );
                    return (
                      <div className="itinerary-day-editor" key={day.id ?? `new-day-${index}`}>
                        <div className="itinerary-day-editor-head">
                          <span className="itinerary-day-badge">DAY {String(index + 1).padStart(2, '0')}</span>
                          {canEditItinerary && editItinerary.length > 1 && (
                            <button type="button" className="soft-button"
                              onClick={() => setEditItinerary((current) => current.filter((_, dayIndex) => dayIndex !== index))}>
                              Remove day
                            </button>
                          )}
                        </div>
                        <div className="admin-form-grid">
                          <label className="admin-field">
                            <span>Event title *</span>
                            <input minLength={3} maxLength={160} required placeholder="e.g. Arrive softly"
                              disabled={!canEditItinerary} value={day.title}
                              aria-invalid={Boolean(editErrors[`itinerary.${index}.title`])}
                              aria-describedby={editErrorId(`itinerary.${index}.title`)}
                              onChange={(event) => updateDay({ title: event.target.value })} />
                            <FieldError id={editErrorId(`itinerary.${index}.title`)} message={editErrors[`itinerary.${index}.title`]} />
                          </label>
                          <label className="admin-field">
                            <span>Bengali event title</span>
                            <input maxLength={160} placeholder="দিনের শিরোনাম"
                              disabled={!canEditItinerary} value={day.titleBn ?? ''}
                              aria-invalid={Boolean(editErrors[`itinerary.${index}.titleBn`])}
                              aria-describedby={editErrorId(`itinerary.${index}.titleBn`)}
                              onChange={(event) => updateDay({ titleBn: event.target.value })} />
                            <FieldError id={editErrorId(`itinerary.${index}.titleBn`)} message={editErrors[`itinerary.${index}.titleBn`]} />
                          </label>
                          <label className="admin-field">
                            <span>Location (optional)</span>
                            <input maxLength={240} placeholder="e.g. Ruilui Para"
                              disabled={!canEditItinerary} value={day.location}
                              aria-invalid={Boolean(editErrors[`itinerary.${index}.location`])}
                              aria-describedby={editErrorId(`itinerary.${index}.location`)}
                              onChange={(event) => updateDay({ location: event.target.value })} />
                            <FieldError id={editErrorId(`itinerary.${index}.location`)} message={editErrors[`itinerary.${index}.location`]} />
                          </label>
                          <label className="admin-field is-full">
                            <span>Event details *</span>
                            <textarea minLength={10} maxLength={30_000} required rows={4}
                              placeholder="Describe the day's activities and guest experience."
                              disabled={!canEditItinerary} value={day.body}
                              aria-invalid={Boolean(editErrors[`itinerary.${index}.body`])}
                              aria-describedby={editErrorId(`itinerary.${index}.body`)}
                              onChange={(event) => updateDay({ body: event.target.value })} />
                            <small>10–30,000 characters; maximum 500 words.</small>
                            <FieldError id={editErrorId(`itinerary.${index}.body`)} message={editErrors[`itinerary.${index}.body`]} />
                          </label>
                          <label className="admin-field is-full">
                            <span>Bengali event details</span>
                            <textarea maxLength={5000} rows={3} placeholder="দিনের বিবরণ বাংলায় লিখুন"
                              disabled={!canEditItinerary} value={day.bodyBn ?? ''}
                              aria-invalid={Boolean(editErrors[`itinerary.${index}.bodyBn`])}
                              aria-describedby={editErrorId(`itinerary.${index}.bodyBn`)}
                              onChange={(event) => updateDay({ bodyBn: event.target.value })} />
                            <FieldError id={editErrorId(`itinerary.${index}.bodyBn`)} message={editErrors[`itinerary.${index}.bodyBn`]} />
                          </label>
                        </div>
                        <div className="itinerary-slots-box">
                          <div className="tour-studio-section-head">
                            <div>
                              <strong>Timed schedule (optional)</strong>
                              <p>Timed slots create initial checkpoints; manage existing checkpoint updates on the Checkpoints screen.</p>
                            </div>
                            {canEditItinerary && (
                              <button type="button" className="soft-button" disabled={day.slots.length >= 24}
                                onClick={() => updateDay({ slots: [...day.slots, { time: '08:00', window: 'Morning', activity: '' }] })}>
                                + Add time slot
                              </button>
                            )}
                          </div>
                          {day.slots.map((slot, slotIndex) => {
                            const slotKey = `itinerary.${index}.slots.${slotIndex}`;
                            return (
                              <div className="itinerary-slot-editor" key={slotIndex}>
                                <label className="admin-field">
                                  <span className="sr-only">Time for day {index + 1}</span>
                                  <input type="time" required disabled={!canEditItinerary} value={slot.time}
                                    aria-invalid={Boolean(editErrors[`${slotKey}.time`])}
                                    aria-describedby={editErrorId(`${slotKey}.time`)}
                                    onChange={(event) => updateDay({ slots: day.slots.map((item, itemIndex) => itemIndex === slotIndex ? { ...item, time: event.target.value } : item) })} />
                                  <FieldError id={editErrorId(`${slotKey}.time`)} message={editErrors[`${slotKey}.time`]} />
                                </label>
                                <label className="admin-field">
                                  <span className="sr-only">Time of day for day {index + 1}</span>
                                  <input required minLength={2} maxLength={40} list="edit-itinerary-time-windows"
                                    placeholder="Morning / Night" disabled={!canEditItinerary} value={slot.window}
                                    aria-invalid={Boolean(editErrors[`${slotKey}.window`])}
                                    aria-describedby={editErrorId(`${slotKey}.window`)}
                                    onChange={(event) => updateDay({ slots: day.slots.map((item, itemIndex) => itemIndex === slotIndex ? { ...item, window: event.target.value } : item) })} />
                                  <FieldError id={editErrorId(`${slotKey}.window`)} message={editErrors[`${slotKey}.window`]} />
                                </label>
                                <label className="admin-field">
                                  <span className="sr-only">Activity for day {index + 1}</span>
                                  <input required minLength={3} maxLength={30_000} placeholder="What happens at this time?"
                                    disabled={!canEditItinerary} value={slot.activity}
                                    aria-invalid={Boolean(editErrors[`${slotKey}.activity`])}
                                    aria-describedby={editErrorId(`${slotKey}.activity`)}
                                    onChange={(event) => updateDay({ slots: day.slots.map((item, itemIndex) => itemIndex === slotIndex ? { ...item, activity: event.target.value } : item) })} />
                                  <FieldError id={editErrorId(`${slotKey}.activity`)} message={editErrors[`${slotKey}.activity`]} />
                                </label>
                                {canEditItinerary && (
                                  <button type="button" className="admin-row-btn is-danger" aria-label={`Remove time slot ${slotIndex + 1} from day ${index + 1}`}
                                    onClick={() => updateDay({ slots: day.slots.filter((_, itemIndex) => itemIndex !== slotIndex) })}>
                                    ×
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <datalist id="edit-itinerary-time-windows">
                  <option value="Dawn" /><option value="Morning" /><option value="Midday" />
                  <option value="Afternoon" /><option value="Evening" /><option value="Night" />
                  <option value="Overnight" />
                </datalist>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Package images</h4>
                  <p>JPEG, PNG, WebP, or AVIF; maximum 5 MB. Alt text must be 3–160 characters.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Cover image alt text</span>
                    <input maxLength={160} placeholder="Describe the cover image" value={editCoverAlt}
                      aria-invalid={Boolean(editErrors.coverAlt)} aria-describedby={editErrorId('coverAlt')}
                      onChange={(event) => setEditCoverAlt(event.target.value)} />
                    <FieldError id={editErrorId('coverAlt')} message={editErrors.coverAlt} />
                  </label>
                  <label className="admin-field">
                    <span>Upload or replace cover</span>
                    <input type="file" accept="image/avif,image/jpeg,image/png,image/webp" disabled={editUploading}
                      aria-invalid={Boolean(editErrors.coverFile)} aria-describedby={editErrorId('coverFile')}
                      onChange={(event) => void uploadEditImage(event, 'cover')} />
                    <FieldError id={editErrorId('coverFile')} message={editErrors.coverFile} />
                  </label>
                  {editCover && (
                    <div className="tour-upload-preview is-full">
                      {editCover.url ? <img src={editCover.url} alt={editCover.alt} /> : <span>Preview unavailable</span>}
                      <span>Cover · {editCover.alt}</span>
                      <button type="button" className="soft-button" disabled={editBusy} onClick={() => setEditCover(null)}>Remove cover</button>
                    </div>
                  )}
                  <FieldError id={editErrorId('coverMediaId')} message={editErrors.coverMediaId} />
                  <label className="admin-field">
                    <span>Alt text for next gallery image</span>
                    <input maxLength={160} placeholder="Describe the gallery image" value={editGalleryAlt}
                      aria-invalid={Boolean(editErrors.galleryAlt)} aria-describedby={editErrorId('galleryAlt')}
                      onChange={(event) => setEditGalleryAlt(event.target.value)} />
                    <FieldError id={editErrorId('galleryAlt')} message={editErrors.galleryAlt} />
                  </label>
                  <label className="admin-field">
                    <span>Upload gallery image ({editGallery.length}/30)</span>
                    <input type="file" accept="image/avif,image/jpeg,image/png,image/webp"
                      disabled={editUploading || editGallery.length >= 30}
                      aria-invalid={Boolean(editErrors.galleryFile)} aria-describedby={editErrorId('galleryFile')}
                      onChange={(event) => void uploadEditImage(event, 'gallery')} />
                    <FieldError id={editErrorId('galleryFile')} message={editErrors.galleryFile} />
                    <FieldError id={editErrorId('galleryMediaIds')} message={editErrors.galleryMediaIds} />
                  </label>
                  {editGallery.map((image, index) => (
                    <div className="tour-upload-preview" key={image.id}>
                      {image.url ? <img src={image.url} alt={image.alt} /> : <span>Preview unavailable</span>}
                      <label className="admin-field tour-image-alt-edit">
                        <span>Gallery image alt text</span>
                        <input minLength={3} maxLength={160} value={image.alt}
                          aria-invalid={Boolean(editErrors[`galleryImages.${index}.alt`])}
                          aria-describedby={editErrorId(`galleryImages.${index}.alt`)}
                          onChange={(event) => setEditGallery((current) => current.map((item) =>
                            item.id === image.id ? { ...item, alt: event.target.value } : item,
                          ))} />
                        <FieldError
                          id={editErrorId(`galleryImages.${index}.alt`)}
                          message={editErrors[`galleryImages.${index}.alt`]}
                        />
                      </label>
                      <button type="button" className="soft-button" disabled={editBusy}
                        onClick={() => setEditGallery((current) => current.filter((item) => item.id !== image.id))}>
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                {editUploading && <p role="status">Uploading image…</p>}
              </section>

              <div className="admin-modal-footer">
                <button type="submit" className="primary-button" disabled={editBusy || editUploading}>
                  {editBusy ? 'Saving changes…' : 'Save updates'}
                </button>
                <button type="button" className="soft-button" onClick={() => setEditingPackage(null)} disabled={editBusy || editUploading}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {archiveTarget && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget && !archivingId) setArchiveTarget(null);
          }}
        >
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="archive-package-title">
            <div className="admin-modal-header">
              <div>
                <span className="admin-hero-badge">Remove from public listings</span>
                <h3 id="archive-package-title">Archive “{archiveTarget.title}”?</h3>
                <p>This hides the tour from the public catalog while preserving booking and history records.</p>
              </div>
              <button type="button" className="admin-modal-close" aria-label="Close archive confirmation" onClick={() => setArchiveTarget(null)} disabled={Boolean(archivingId)}>
                ×
              </button>
            </div>
            <div className="admin-modal-footer">
              <button type="button" className="admin-row-btn is-danger" onClick={() => void archivePackage(archiveTarget)} disabled={Boolean(archivingId)}>
                {archivingId === archiveTarget.id ? 'Archiving…' : 'Archive tour'}
              </button>
              <button type="button" className="soft-button" onClick={() => setArchiveTarget(null)} disabled={Boolean(archivingId)}>
                Keep tour
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div
          className="admin-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowForm(false);
          }}
        >
          <div
            className="admin-modal is-wide tour-studio-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="live-tour-modal-title"
          >
            <div className="admin-modal-header">
              <div>
                <h3 id="live-tour-modal-title">
                  Create a tour package and departure
                </h3>
                <p>
                  Add the public tour details, itinerary, pricing, and images.
                </p>
              </div>
              <button
                type="button"
                className="admin-modal-close"
                aria-label="Close tour package form"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            <form
              className="admin-modal-body live-tour-modal-form"
              onSubmit={submit}
              noValidate
            >
              {formError && (
                <p className="form-error" role="alert">
                  {formError}
                </p>
              )}
              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Package details</h4>
                  <p>These details appear on the public tour page.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Title</span>
                    <input
                      name="title"
                      maxLength={160}
                      aria-invalid={isInvalid('title')}
                      aria-describedby={errorId('title')}
                      required
                      autoFocus
                      placeholder="e.g. Bandarban Cloud Lines"
                    />
                    <FieldError id={errorId('title')} message={formErrors.title} />
                  </label>
                  <label className="admin-field">
                    <span>URL slug</span>
                    <input
                      name="slug"
                      maxLength={120}
                      placeholder="bandarban-cloud-lines"
                      aria-invalid={isInvalid('slug')}
                      aria-describedby={errorId('slug')}
                      required
                    />
                    <FieldError id={errorId('slug')} message={formErrors.slug} />
                  </label>
                  <label className="admin-field">
                    <span>Destination</span>
                    <input
                      name="destination"
                      maxLength={120}
                      aria-invalid={isInvalid('destination')}
                      aria-describedby={errorId('destination')}
                      required
                      placeholder="e.g. Bandarban"
                    />
                    <FieldError
                      id={errorId('destination')}
                      message={formErrors.destination}
                    />
                  </label>
                  <label className="admin-field">
                    <span>Highlight badge / tag (optional)</span>
                    <input
                      name="tag"
                      maxLength={60}
                      placeholder="e.g. Most loved, Beach days"
                      aria-invalid={isInvalid('tag')}
                      aria-describedby={errorId('tag')}
                    />
                    <FieldError id={errorId('tag')} message={formErrors.tag} />
                  </label>
                  <label className="admin-field">
                    <span>Meeting point</span>
                    <input
                      name="meetingPoint"
                      maxLength={300}
                      aria-invalid={isInvalid('meetingPoint')}
                      aria-describedby={errorId('meetingPoint')}
                      required
                      placeholder="e.g. Dhanmondi, Dhaka"
                    />
                    <FieldError
                      id={errorId('meetingPoint')}
                      message={formErrors.meetingPoint}
                    />
                  </label>
                  <label className="admin-field is-full">
                    <span>Description</span>
                    <textarea
                      name="description"
                      minLength={20}
                      maxLength={30_000}
                      aria-invalid={isInvalid('description')}
                      aria-describedby={errorId('description')}
                      required
                      placeholder="Describe the journey, landscapes, and highlights."
                    />
                    <small>20–30,000 characters; maximum 500 words.</small>
                    <FieldError
                      id={errorId('description')}
                      message={formErrors.description}
                    />
                  </label>
                  <label className="admin-field">
                    <span>Difficulty</span>
                    <select name="difficulty" defaultValue="easy">
                      <option value="easy">Easy</option>
                      <option value="moderate">Moderate</option>
                      <option value="challenging">Challenging</option>
                    </select>
                  </label>
                  <label className="admin-field">
                    <span>Trip duration (days)</span>
                    <input
                      name="durationDays"
                      type="number"
                      min={1}
                      max={90}
                      step={1}
                      value={durationDays || ''}
                      placeholder="e.g. 3"
                      aria-invalid={isInvalid('durationDays')}
                      aria-describedby={errorId('durationDays')}
                      onChange={(event) => setDurationDays(Number(event.target.value))}
                      required
                    />
                    <small>
                      {durationDays > 0
                        ? `${durationDays} days / ${Math.max(0, durationDays - 1)} nights`
                        : 'Enter a trip length to calculate nights.'}
                    </small>
                    <FieldError
                      id={errorId('durationDays')}
                      message={formErrors.durationDays}
                    />
                  </label>
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>What guests receive</h4>
                  <p>List package inclusions and exclusions, one item per line.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Included in package</span>
                    <textarea
                      name="inclusions"
                      rows={4}
                      maxLength={24_000}
                      value={inclusionsText}
                      placeholder={'Transport from Dhaka\nAccommodation\nBreakfast and dinner'}
                      aria-invalid={isInvalid('inclusions')}
                      aria-describedby={errorId('inclusions')}
                      onChange={(event) => setInclusionsText(event.target.value)}
                    />
                    <FieldError
                      id={errorId('inclusions')}
                      message={formErrors.inclusions}
                    />
                  </label>
                  <label className="admin-field">
                    <span>Not included / exclusions</span>
                    <textarea
                      name="exclusions"
                      rows={4}
                      maxLength={24_000}
                      value={exclusionsText}
                      placeholder={'Personal shopping\nTravel insurance'}
                      aria-invalid={isInvalid('exclusions')}
                      aria-describedby={errorId('exclusions')}
                      onChange={(event) => setExclusionsText(event.target.value)}
                    />
                    <FieldError
                      id={errorId('exclusions')}
                      message={formErrors.exclusions}
                    />
                  </label>
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Departure and pricing</h4>
                  <p>
                    Return date follows the trip length; one-day trips use the
                    same departure and return date.
                  </p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Seat capacity</span>
                    <input
                      name="capacity"
                      type="number"
                      min={1}
                      max={10_000}
                      step={1}
                      aria-invalid={isInvalid('capacity')}
                      aria-describedby={errorId('capacity')}
                      required
                      placeholder="e.g. 12"
                    />
                    <FieldError id={errorId('capacity')} message={formErrors.capacity} />
                  </label>
                  {[
                    ['startingPrice', 'Starting price (BDT)'],
                    ['adultPrice', 'Adult price (BDT)'],
                    ['childPrice', 'Child price (BDT)'],
                    ['infantPrice', 'Infant price (BDT)'],
                  ].map(([name, label]) => (
                    <label className="admin-field" key={name}>
                      <span>{label}</span>
                      <input
                        name={name}
                        type="number"
                        min={0}
                        max={Number.MAX_SAFE_INTEGER}
                        step={1}
                        aria-invalid={isInvalid(name)}
                        aria-describedby={errorId(name)}
                        required
                        placeholder="e.g. 12000"
                      />
                      <FieldError id={errorId(name)} message={formErrors[name]} />
                    </label>
                  ))}
                  <label className="admin-field">
                    <span>Departure date</span>
                    <input
                      name="departureDate"
                      type="date"
                      min={bangladeshToday()}
                      value={startDate}
                      aria-invalid={isInvalid('departureDate')}
                      aria-describedby={errorId('departureDate')}
                      onChange={(event) => setStartDate(event.target.value)}
                      required
                    />
                    <FieldError
                      id={errorId('departureDate')}
                      message={formErrors.departureDate}
                    />
                  </label>
                  <label className="admin-field">
                    <span>Return date</span>
                    <input
                      name="endDate"
                      type="date"
                      min={startDate || bangladeshToday()}
                      value={endDate}
                      onChange={(event) => setEndDate(event.target.value)}
                      aria-invalid={isInvalid('endDate')}
                      aria-describedby={errorId('endDate')}
                      required
                    />
                    <FieldError id={errorId('endDate')} message={formErrors.endDate} />
                  </label>
                </div>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Day-by-day event details</h4>
                  <button
                    type="button"
                    className="soft-button"
                    disabled={itinerary.length >= durationDays || durationDays < 1}
                    onClick={() =>
                      setItinerary((current) => [
                        ...current,
                        { ...EMPTY_ITINERARY_DAY },
                      ])
                    }
                  >
                    + Add day
                  </button>
                </div>
                <p>Enter one activity plan for each trip day. These details appear in the tour itinerary.</p>
                {formErrors.itinerary && (
                  <p className="form-error" role="alert">{formErrors.itinerary}</p>
                )}
                <div className="itinerary-builder-list">
                  {itinerary.map((day, index) => {
                    const titleKey = `itinerary.${index}.title`;
                    const locationKey = `itinerary.${index}.location`;
                    const bodyKey = `itinerary.${index}.body`;
                    return (
                      <div className="itinerary-day-editor" key={index}>
                        <div className="itinerary-day-editor-head">
                          <span className="itinerary-day-badge">DAY {String(index + 1).padStart(2, '0')}</span>
                          {itinerary.length > 1 && (
                            <button
                              type="button"
                              className="soft-button"
                              onClick={() =>
                                setItinerary((current) =>
                                  current.filter((_, dayIndex) => dayIndex !== index),
                                )
                              }
                            >
                              Remove day
                            </button>
                          )}
                        </div>
                        <div className="admin-form-grid">
                          <label className="admin-field">
                            <span>Event title</span>
                            <input
                              maxLength={160}
                              value={day.title}
                              aria-invalid={isInvalid(titleKey)}
                              aria-describedby={errorId(titleKey)}
                              placeholder="e.g. Arrive softly"
                              onChange={(event) =>
                                setItinerary((current) =>
                                  current.map((item, dayIndex) =>
                                    dayIndex === index
                                      ? { ...item, title: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            <FieldError id={errorId(titleKey)} message={formErrors[titleKey]} />
                          </label>
                          <label className="admin-field">
                            <span>Location (optional)</span>
                            <input
                              maxLength={240}
                              value={day.location}
                              aria-invalid={isInvalid(locationKey)}
                              aria-describedby={errorId(locationKey)}
                              placeholder="e.g. Ruilui Para"
                              onChange={(event) =>
                                setItinerary((current) =>
                                  current.map((item, dayIndex) =>
                                    dayIndex === index
                                      ? { ...item, location: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            <FieldError
                              id={errorId(locationKey)}
                              message={formErrors[locationKey]}
                            />
                          </label>
                          <label className="admin-field is-full">
                            <span>Event details</span>
                            <textarea
                              minLength={10}
                              maxLength={30_000}
                              value={day.body}
                              aria-invalid={isInvalid(bodyKey)}
                              aria-describedby={errorId(bodyKey)}
                              placeholder="Describe the day's activities and guest experience."
                              onChange={(event) =>
                                setItinerary((current) =>
                                  current.map((item, dayIndex) =>
                                    dayIndex === index
                                      ? { ...item, body: event.target.value }
                                      : item,
                                  ),
                                )
                              }
                            />
                            <small>10–30,000 characters; maximum 500 words.</small>
                            <FieldError id={errorId(bodyKey)} message={formErrors[bodyKey]} />
                          </label>
                        </div>
                        <div className="itinerary-slots-box">
                          <div className="tour-studio-section-head">
                            <div>
                              <strong>Timed schedule (optional)</strong>
                              <p>Saved time slots also become checkpoints for this departure.</p>
                            </div>
                            <button
                              type="button"
                              className="soft-button"
                              disabled={day.slots.length >= 24}
                              onClick={() =>
                                setItinerary((current) =>
                                  current.map((item, dayIndex) =>
                                    dayIndex === index
                                      ? {
                                          ...item,
                                          slots: [
                                            ...item.slots,
                                            {
                                              time: '08:00',
                                              window: 'Morning',
                                              activity: '',
                                            },
                                          ],
                                        }
                                      : item,
                                  ),
                                )
                              }
                            >
                              + Add time slot
                            </button>
                          </div>
                          {day.slots.map((slot, slotIndex) => {
                            const slotKey = `itinerary.${index}.slots.${slotIndex}`;
                            return (
                              <div className="itinerary-slot-editor" key={slotIndex}>
                                <label className="admin-field">
                                  <span className="sr-only">Time for day {index + 1}</span>
                                  <input
                                    type="time"
                                    value={slot.time}
                                    aria-invalid={isInvalid(`${slotKey}.time`)}
                                    aria-describedby={errorId(`${slotKey}.time`)}
                                    onChange={(event) =>
                                      setItinerary((current) =>
                                        current.map((item, dayIndex) =>
                                          dayIndex === index
                                            ? {
                                                ...item,
                                                slots: item.slots.map((entry, entryIndex) =>
                                                  entryIndex === slotIndex
                                                    ? { ...entry, time: event.target.value }
                                                    : entry,
                                                ),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                  />
                                  <FieldError
                                    id={errorId(`${slotKey}.time`)}
                                    message={formErrors[`${slotKey}.time`]}
                                  />
                                </label>
                                <label className="admin-field">
                                  <span className="sr-only">Time of day for day {index + 1}</span>
                                  <input
                                    value={slot.window}
                                    list="live-itinerary-time-windows"
                                    aria-invalid={isInvalid(`${slotKey}.window`)}
                                    aria-describedby={errorId(`${slotKey}.window`)}
                                    onChange={(event) =>
                                      setItinerary((current) =>
                                        current.map((item, dayIndex) =>
                                          dayIndex === index
                                            ? {
                                                ...item,
                                                slots: item.slots.map((entry, entryIndex) =>
                                                  entryIndex === slotIndex
                                                    ? { ...entry, window: event.target.value }
                                                    : entry,
                                                ),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    placeholder="Morning / Night"
                                  />
                                  <FieldError
                                    id={errorId(`${slotKey}.window`)}
                                    message={formErrors[`${slotKey}.window`]}
                                  />
                                </label>
                                <label className="admin-field">
                                  <span className="sr-only">Activity for day {index + 1}</span>
                                  <input
                                    maxLength={30_000}
                                    value={slot.activity}
                                    aria-invalid={isInvalid(`${slotKey}.activity`)}
                                    aria-describedby={errorId(`${slotKey}.activity`)}
                                    onChange={(event) =>
                                      setItinerary((current) =>
                                        current.map((item, dayIndex) =>
                                          dayIndex === index
                                            ? {
                                                ...item,
                                                slots: item.slots.map((entry, entryIndex) =>
                                                  entryIndex === slotIndex
                                                    ? { ...entry, activity: event.target.value }
                                                    : entry,
                                                ),
                                              }
                                            : item,
                                        ),
                                      )
                                    }
                                    placeholder="What happens at this time?"
                                  />
                                  <FieldError
                                    id={errorId(`${slotKey}.activity`)}
                                    message={formErrors[`${slotKey}.activity`]}
                                  />
                                </label>
                                <button
                                  type="button"
                                  className="admin-row-btn is-danger"
                                  aria-label={`Remove time slot ${slotIndex + 1} from day ${index + 1}`}
                                  onClick={() =>
                                    setItinerary((current) =>
                                      current.map((item, dayIndex) =>
                                        dayIndex === index
                                          ? {
                                              ...item,
                                              slots: item.slots.filter(
                                                (_, entryIndex) => entryIndex !== slotIndex,
                                              ),
                                            }
                                          : item,
                                      ),
                                    )
                                  }
                                >
                                  ×
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <datalist id="live-itinerary-time-windows">
                  <option value="Dawn" />
                  <option value="Morning" />
                  <option value="Midday" />
                  <option value="Afternoon" />
                  <option value="Evening" />
                  <option value="Night" />
                  <option value="Overnight" />
                </datalist>
              </section>

              <section className="tour-studio-section">
                <div className="tour-studio-section-head">
                  <h4>Package images</h4>
                  <p>JPEG, PNG, WebP, or AVIF; 5 MB maximum. Images upload to Cloudinary and are saved with the package.</p>
                </div>
                <div className="admin-form-grid">
                  <label className="admin-field">
                    <span>Cover image alt text</span>
                    <input
                      maxLength={160}
                      value={coverAlt}
                      aria-invalid={isInvalid('coverAlt')}
                      aria-describedby={errorId('coverAlt')}
                      onChange={(event) => setCoverAlt(event.target.value)}
                      placeholder="Describe the cover image"
                    />
                    <FieldError id={errorId('coverAlt')} message={formErrors.coverAlt} />
                  </label>
                  <div className="tour-image-upload-control">
                    <label className="admin-field">
                      <span>Upload cover image</span>
                      <input
                        type="file"
                        accept="image/avif,image/jpeg,image/png,image/webp"
                        aria-invalid={isInvalid('coverFile')}
                        aria-describedby={errorId('coverFile')}
                        onChange={(event) => void uploadImage(event, 'cover')}
                        disabled={uploading}
                      />
                      <FieldError id={errorId('coverFile')} message={formErrors.coverFile} />
                    </label>
                  </div>
                  {cover && (
                    <div className="tour-upload-preview is-full">
                      <img src={cover.url} alt={cover.alt} />
                      <span>Cover image uploaded</span>
                      <button type="button" className="soft-button" onClick={() => setCover(null)}>
                        Remove
                      </button>
                    </div>
                  )}
                  <label className="admin-field">
                    <span>Gallery image alt text</span>
                    <input
                      maxLength={160}
                      value={galleryAlt}
                      aria-invalid={isInvalid('galleryAlt')}
                      aria-describedby={errorId('galleryAlt')}
                      onChange={(event) => setGalleryAlt(event.target.value)}
                      placeholder="Describe the next image"
                    />
                    <FieldError id={errorId('galleryAlt')} message={formErrors.galleryAlt} />
                  </label>
                  <div className="tour-image-upload-control">
                    <label className="admin-field">
                      <span>Upload gallery image ({gallery.length}/30)</span>
                      <input
                        type="file"
                        accept="image/avif,image/jpeg,image/png,image/webp"
                        aria-invalid={isInvalid('galleryFile')}
                        aria-describedby={errorId('galleryFile')}
                        onChange={(event) => void uploadImage(event, 'gallery')}
                        disabled={uploading || gallery.length >= 30}
                      />
                      <FieldError id={errorId('galleryFile')} message={formErrors.galleryFile} />
                    </label>
                  </div>
                  {gallery.map((image) => (
                    <div className="tour-upload-preview" key={image.id}>
                      <img src={image.url} alt={image.alt} />
                      <span>{image.alt}</span>
                      <button
                        type="button"
                        className="soft-button"
                        onClick={() =>
                          setGallery((current) =>
                            current.filter((item) => item.id !== image.id),
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                {uploading && <p role="status">Uploading image…</p>}
              </section>

              <div className="admin-modal-footer">
                <button type="submit" className="primary-button" disabled={busy || uploading}>
                  {busy ? 'Saving…' : uploading ? 'Uploading image…' : 'Save package draft'}
                </button>
                <button
                  type="button"
                  className="soft-button"
                  onClick={() => setShowForm(false)}
                  disabled={busy || uploading}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
