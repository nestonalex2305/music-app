export type LiveUser = {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  emailVerified: boolean;
};

export type Track = {
  id: string;
  title: string;
  durationSec: number | null;
  audioUrl: string | null;
};

export type Performance = {
  id: string;
  title: string;
  description: string;
  genre: string;
  status: 'DRAFT' | 'PUBLISHED';
  mediaAsset: { publicUrl: string | null } | null;
  hiddenAt?: string | null;
};

export type ArtistProfile = {
  id: string;
  slug: string;
  displayName: string;
  headline: string;
  imageUrl: string;
  coverUrl: string;
  bio: string;
  city: string;
  country: string;
  genres: string[];
  languages: string[];
  isPublished: boolean;
  verifiedAt?: string | null;
  hiddenAt?: string | null;
  hiddenReason?: string;
  _count?: { followers: number };
  performances?: Performance[];
  releases?: Array<{ id: string; title: string; status: string; hiddenAt?: string | null; tracks: Track[] }>;
};

export type OrchestraProfile = {
  id: string;
  slug: string;
  displayName: string;
  headline: string;
  imageUrl: string;
  coverUrl: string;
  bio: string;
  city: string;
  country: string;
  travelArea: string;
  genres: string[];
  languages: string[];
  ensembleSize: string;
  startingPriceMinor: number | null;
  currency: string;
  isPublished: boolean;
  membershipRole?: string;
  /** Example content with nobody behind it; it cannot be booked. */
  isSample?: boolean;
  verifiedAt?: string | null;
  hiddenAt?: string | null;
  hiddenReason?: string;
  _count?: { followers: number };
  performances?: Performance[];
  servicePackages?: Array<{ id: string; name: string; description: string; priceMinor: number | null; currency: string }>;
};

export type ProfileKind = 'artist' | 'orchestra';
export type Profile = (ArtistProfile & { kind: 'artist' }) | (OrchestraProfile & { kind: 'orchestra' });

export type BookingQuote = {
  id: string;
  revision: number;
  amountMinor: number;
  currency: string;
  inclusions: string;
  exclusions: string;
  paymentTerms: string;
  cancellationTerms: string;
  status: 'SENT' | 'ACCEPTED' | 'REPLACED' | 'WITHDRAWN';
  createdBy: { displayName: string };
};

export type Booking = {
  id: string;
  contactName: string;
  customerPhone: string;
  eventType: string;
  eventDate: string;
  city: string;
  guestCount: number;
  musicPreference: string;
  durationMinutes: number | null;
  budgetMinor: number | null;
  notes: string;
  status: string;
  customerId: string;
  customer: { id: string; displayName: string; email: string };
  orchestraProfile: { id: string; displayName: string; city: string };
  quotes: BookingQuote[];
  history: Array<{ status: string; note: string; createdAt: string; actor: { displayName: string } }>;
};

export type BookingAction = 'request-details' | 'details' | 'request-changes' | 'cancel' | 'complete';

export const REPORT_REASONS = ['Fake or impersonation', 'Offensive content', 'Copyright', 'Scam or misleading', 'Other'];

export type AdminProfile = {
  id: string;
  displayName: string;
  city: string;
  isPublished: boolean;
  verifiedAt: string | null;
  hiddenAt: string | null;
  hiddenReason: string;
};
export type AdminOverview = {
  reports: Array<{ id: string; reason: string; details: string; createdAt: string; reportedBy: string; video: { id: string; title: string } | null; kind: ProfileKind; profile: AdminProfile }>;
  profiles: Array<AdminProfile & { kind: ProfileKind }>;
};
export type AdminContent = {
  profile: { headline: string; bio: string; imageUrl: string; coverUrl: string };
  videos: Array<{ id: string; title: string; description: string; hiddenAt: string | null; mediaAsset: { publicUrl: string | null } | null }>;
  releases: Array<{ id: string; title: string; hiddenAt: string | null; tracks: Array<{ title: string }> }>;
};

type RequestOptions = Omit<RequestInit, 'body'> & { body?: unknown };

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  if (response.status === 204) return undefined as T;
  const result = await response.json() as { error?: string } & T;
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

export const liveApi = {
  report: (kind: ProfileKind, id: string, body: { reason: string; details: string; performanceId?: string }) =>
    request<{ reported: boolean }>(`/api/profiles/${kind}/${encodeURIComponent(id)}/reports`, { method: 'POST', body }),
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),
  adminContent: (kind: ProfileKind, id: string) => request<AdminContent>(`/api/admin/profiles/${kind}/${encodeURIComponent(id)}/content`),
  adminProfile: (kind: ProfileKind, id: string, body: { verified?: boolean; hidden?: boolean; reason?: string }) =>
    request<void>(`/api/admin/profiles/${kind}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  adminHideContent: (type: 'performances' | 'releases', id: string, hidden: boolean) =>
    request<void>(`/api/admin/${type}/${encodeURIComponent(id)}`, { method: 'PATCH', body: { hidden } }),
  adminResolveReport: (id: string) => request<void>(`/api/admin/reports/${encodeURIComponent(id)}/resolve`, { method: 'POST' }),
  deleteAccount: (password: string) => request<void>('/api/auth/delete-account', { method: 'POST', body: { password } }),
  uploadConfig: () => request<{ enabled: boolean }>('/api/uploads/config'),
  /** Sends a file to storage and returns the link to save on the profile. */
  upload: async (kind: ProfileKind, id: string, file: File): Promise<string> => {
    const target = await request<{ uploadUrl: string; publicUrl: string }>(`/api/profiles/${kind}/${encodeURIComponent(id)}/uploads`, { method: 'POST', body: { contentType: file.type, size: file.size } });
    const sent = await fetch(target.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
    if (!sent.ok) throw new Error('The file could not be uploaded. Check its size and type, then try again.');
    return target.publicUrl;
  },
  authConfig: () => request<{ inviteRequired: boolean; emailEnabled: boolean }>('/api/auth/config'),
  forgotPassword: (email: string) => request<{ sent: boolean }>('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token: string, password: string) =>
    request<{ user: LiveUser }>('/api/auth/reset-password', { method: 'POST', body: { token, password } }),
  verifyEmail: (token: string) => request<{ verified: boolean }>('/api/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: () => request<{ sent: boolean }>('/api/auth/resend-verification', { method: 'POST' }),
  register: (body: { displayName: string; email: string; password: string; inviteCode?: string }) =>
    request<{ user: LiveUser }>('/api/auth/register', { method: 'POST', body }),
  guest: () => request<{ user: LiveUser }>('/api/auth/guest', { method: 'POST' }),
  login: (body: { email: string; password: string }) =>
    request<{ user: LiveUser }>('/api/auth/login', { method: 'POST', body }),
  me: () => request<{ user: LiveUser }>('/api/auth/me'),
  logout: () => request<void>('/api/auth/logout', { method: 'POST' }),
  profiles: (filters: { q?: string; city?: string; genre?: string } = {}) => {
    const query = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])));
    return request<{ artists: ArtistProfile[]; orchestras: OrchestraProfile[] }>(`/api/profiles${query.size ? `?${query}` : ''}`);
  },
  profile: (kind: ProfileKind, id: string) =>
    request<{ kind: 'artist'; profile: ArtistProfile } | { kind: 'orchestra'; profile: OrchestraProfile }>(`/api/profiles/${kind}/${encodeURIComponent(id)}`),
  myProfiles: () => request<{ artists: ArtistProfile[]; orchestras: OrchestraProfile[] }>('/api/me/profiles'),
  createArtist: (body: { displayName: string; bio: string; city: string; country: string; genres: string[]; languages: string[] }) =>
    request<{ profile: ArtistProfile }>('/api/profiles/artist', { method: 'POST', body }),
  createOrchestra: (body: { displayName: string; bio: string; city: string; country: string; travelArea: string; genres: string[]; languages: string[]; ensembleSize: string; startingPriceMinor: number | null }) =>
    request<{ profile: OrchestraProfile }>('/api/profiles/orchestra', { method: 'POST', body }),
  updateProfile: (kind: ProfileKind, id: string, body: Record<string, unknown>) =>
    request<{ profile: ArtistProfile | OrchestraProfile }>(`/api/profiles/${kind}/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  updatePerformance: (id: string, body: Record<string, unknown>) =>
    request<{ performance: Performance }>(`/api/performances/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  updateRelease: (id: string, body: { isPublished: boolean }) =>
    request<{ release: { id: string; title: string; status: string } }>(`/api/releases/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  addPerformance: (kind: ProfileKind, id: string, body: { title: string; description: string; genre: string; mediaUrl: string; isPublished: boolean }) =>
    request<{ performance: Performance }>(`/api/profiles/${kind}/${encodeURIComponent(id)}/performances`, { method: 'POST', body }),
  addTrack: (releaseId: string, body: { title: string; audioUrl?: string }) =>
    request<{ track: Track }>(`/api/releases/${encodeURIComponent(releaseId)}/tracks`, { method: 'POST', body }),
  updateTrack: (id: string, body: { title?: string; audioUrl?: string | null }) =>
    request<{ track: Track }>(`/api/tracks/${encodeURIComponent(id)}`, { method: 'PATCH', body }),
  deleteTrack: (id: string) => request<void>(`/api/tracks/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  addRelease: (artistId: string, body: { title: string; tracks: string[]; isPublished: boolean }) =>
    request<{ release: { id: string; title: string; status: string; tracks: Track[] } }>(`/api/profiles/artist/${encodeURIComponent(artistId)}/releases`, { method: 'POST', body }),
  follow: (kind: ProfileKind, id: string, follow: boolean) =>
    request<{ following: boolean; followerCount: number }>(`/api/profiles/${kind}/${encodeURIComponent(id)}/follow`, { method: follow ? 'POST' : 'DELETE' }),
  follows: () => request<{ artists: ArtistProfile[]; orchestras: OrchestraProfile[] }>('/api/me/follows'),
  shortlist: () => request<{ orchestras: OrchestraProfile[] }>('/api/me/shortlist'),
  setShortlist: (id: string, shortlisted: boolean) =>
    request<{ shortlisted: boolean }>(`/api/orchestras/${encodeURIComponent(id)}/shortlist`, { method: shortlisted ? 'DELETE' : 'PUT' }),
  savedTracks: () => request<{ savedTracks: Array<{ track: Track & { release: { title: string; artistProfile: ArtistProfile } } }> }>('/api/me/saved-tracks'),
  saveTrack: (id: string, save: boolean) =>
    request<{ saved: boolean }>(`/api/tracks/${encodeURIComponent(id)}/save`, { method: save ? 'PUT' : 'DELETE' }),
  bookings: () => request<{ bookings: Booking[] }>('/api/bookings'),
  createBooking: (orchestraId: string, body: Record<string, unknown>) =>
    request<{ booking: Booking }>(`/api/orchestras/${encodeURIComponent(orchestraId)}/booking-requests`, { method: 'POST', body }),
  sendQuote: (bookingId: string, body: Record<string, unknown>) =>
    request<{ quote: BookingQuote }>(`/api/bookings/${encodeURIComponent(bookingId)}/quotes`, { method: 'POST', body }),
  acceptQuote: (bookingId: string, quoteId: string) =>
    request<{ booking: Booking; quote: BookingQuote }>(`/api/bookings/${encodeURIComponent(bookingId)}/quotes/${encodeURIComponent(quoteId)}/accept`, { method: 'POST' }),
  confirmBooking: (bookingId: string) =>
    request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(bookingId)}/confirm`, { method: 'POST' }),
  declineBooking: (bookingId: string) =>
    request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(bookingId)}/decline`, { method: 'POST' }),
  bookingAction: (bookingId: string, action: BookingAction, note?: string) =>
    request<{ booking: Booking }>(`/api/bookings/${encodeURIComponent(bookingId)}/${action}`, { method: 'POST', body: note === undefined ? undefined : { note } }),
  setUnavailable: (orchestraId: string, body: { date: string; reason: string }) =>
    request<{ slot: { date: string; kind: string; reason: string } }>(`/api/orchestras/${encodeURIComponent(orchestraId)}/availability`, { method: 'POST', body }),
  availability: (orchestraId: string) =>
    request<{ slots: Array<{ date: string; kind: string; reason?: string }> }>(`/api/orchestras/${encodeURIComponent(orchestraId)}/availability`),
  clearUnavailable: (orchestraId: string, date: string) =>
    request<void>(`/api/orchestras/${encodeURIComponent(orchestraId)}/availability/${encodeURIComponent(date)}`, { method: 'DELETE' }),
};
