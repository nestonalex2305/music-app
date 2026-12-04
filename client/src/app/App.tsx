import { useEffect, useMemo, useRef, useState } from 'react';
import MusicStudio from './MusicStudio';
import LiveWorkspace from '../features/live/LiveWorkspace';

type Persona =
  | 'Artist'
  | 'Fan'
  | 'Event Booker'
  | 'Music Director'
  | 'Event Organiser'
  | 'Venue'
  | 'Brand'
  | 'Sales / BD'
  | 'Admin';

type Release = { title: string; type: string; streams: string; status: string };
type Product = { name: string; kind: string; price: number; stock: string };
type EventItem = { name: string; city: string; date: string; capacity: number; sold: number; status: string };
type Booking = { venue: string; date: string; status: string };
type BookingRequest = {
  id: string;
  customerName: string;
  phone: string;
  email: string;
  eventType: string;
  eventDate: string;
  city: string;
  guestCount: number;
  musicPreference: string;
  duration: string;
  budget: string;
  notes: string;
  status: 'Enquiry received' | 'Quote sent' | 'Confirmed' | 'Declined';
  quoteAmount?: number;
  quoteIncludes?: string;
  createdAt: string;
};
type LocalVideo = { id: string; title: string; genre: string; fileName: string; previewUrl: string };
type Project = { name: string; artist: string; status: string; split: string };
type LedgerEntry = {
  id: string;
  source: string;
  gross: number;
  fee: number;
  split: number;
  net: number;
  createdAt: string;
};

type DemoState = {
  followed: string[];
  savedTracks: string[];
  subscription: string;
  cart: string[];
  ticketClaims: string[];
  releases: Release[];
  products: Product[];
  events: EventItem[];
  bookings: Booking[];
  bookingRequests: BookingRequest[];
  projects: Project[];
  payoutRequested: boolean;
  ledgerEntries: LedgerEntry[];
  journeyStep: number;
};

type ModalField = { name: string; label: string; placeholder?: string; type?: string; required?: boolean; min?: number; options?: string[]; multiline?: boolean };
type ModalSpec = {
  title: string;
  description: string;
  fields: ModalField[];
  onSave: (values: Record<string, string>) => void;
};

const personas: Persona[] = [
  'Artist',
  'Fan',
  'Event Booker',
  'Music Director',
  'Event Organiser',
  'Venue',
  'Brand',
  'Sales / BD',
  'Admin',
];

const navByPersona: Record<Persona, string[]> = {
  Artist: ['Overview', 'My Audience', 'My Music', 'My Earnings', 'Live & Touring', 'Booking Enquiries', 'Benchmarks', 'Store', 'Venue Bookings', 'Brand & EPK', 'Collaborations', 'AI Studio'],
  Fan: ['Fan Page', 'Discover', 'Artist Profile', 'My Artists', 'My Year', 'Tickets & Events', 'Subscription', 'Shop'],
  'Event Booker': ['Browse Orchestras', 'My Enquiries'],
  'Music Director': ['Projects', 'Split Agreements', 'Rights & Credits', 'AI Studio'],
  'Event Organiser': ['Overview', 'Plan an Event', 'Venue Marketplace', 'Ticketing & Presale', 'Settlement'],
  Venue: ['Overview', 'Venue Listing', 'Booking Requests', 'Calendar & Escrow', 'Reputation'],
  Brand: ['Overview', 'Campaign Briefs', 'Matched Artists', 'Campaign Results'],
  'Sales / BD': ['Pipeline', 'Qualify & Pitch', 'Migration Plans', 'Activation'],
  Admin: ['Command Center', 'Artist Roster', 'Revenue & Payouts', 'Growth & Retention', 'Trust & Safety', 'Roles & Permissions'],
};

const initialState: DemoState = {
  followed: [],
  savedTracks: [],
  subscription: '',
  cart: [],
  ticketClaims: [],
  releases: [
    { title: 'Paper Moons', type: 'Single', streams: '128.4K', status: 'Live' },
    { title: 'Rooms We Remember', type: 'EP', streams: '86.2K', status: 'Live' },
    { title: 'After the Rain', type: 'Single', streams: '—', status: 'Scheduled · 18 Jun' },
  ],
  products: [
    { name: 'Midnight Bloom — Vinyl', kind: 'Limited · 180g', price: 28, stock: '42 left' },
    { name: 'Tour Tee', kind: 'Made to order', price: 32, stock: 'Available' },
    { name: 'Studio Session Pack', kind: 'Digital stems', price: 12, stock: 'Instant download' },
  ],
  events: [
    { name: 'The Paper Moons Tour', city: 'Chennai', date: '18 Jun 2026', capacity: 420, sold: 318, status: 'On sale' },
    { name: 'Rooftop Sessions', city: 'Bengaluru', date: '02 Jul 2026', capacity: 180, sold: 76, status: 'Presale' },
  ],
  bookings: [{ venue: 'The Foundry Hall', date: '18 Jun 2026', status: 'Enquiry received' }],
  bookingRequests: [],
  projects: [
    { name: 'Paper Moons (Deluxe)', artist: 'Aanya Rao', status: 'Awaiting final approval', split: '40 / 30 / 20 / 10' },
    { name: 'Monsoon Sessions', artist: 'Kaveri Collective', status: 'In progress', split: 'Not agreed' },
  ],
  payoutRequested: false,
  ledgerEntries: [],
  journeyStep: 0,
};

const artists = [
  { id: 'artist-aanya', name: 'Aanya Rao', genre: 'Indie electronic', country: 'Chennai, India', listeners: '84.2K', followers: 6840, match: '98%', image: 'AR', bio: 'Independent artist blending intimate songwriting with electronic textures.', tracks: [{ title: 'Paper Moons', genre: 'Indie electronic', duration: '3:42', type: 'Single' }, { title: 'Rooms We Remember', genre: 'Melody', duration: '4:08', type: 'EP' }, { title: 'After the Rain', genre: 'Indie electronic', duration: '3:18', type: 'Single' }] },
  { id: 'artist-northstar', name: 'Northstar Echo', genre: 'Alternative', country: 'Mumbai, India', listeners: '52.8K', followers: 4210, match: '94%', image: 'NE', bio: 'A spacious alternative sound built for small rooms and big sing-alongs.', tracks: [{ title: 'Small Hours', genre: 'Alternative', duration: '3:51', type: 'Single' }, { title: 'Borrowed Light', genre: 'Alternative', duration: '4:02', type: 'EP' }] },
  { id: 'artist-kaveri', name: 'Kaveri Collective', genre: 'Indie folk', country: 'Bengaluru, India', listeners: '31.6K', followers: 2804, match: '91%', image: 'KC', bio: 'Acoustic folk stories carried by strings, hand percussion and many voices.', tracks: [{ title: 'Monsoon Room', genre: 'Indie folk', duration: '4:16', type: 'Single' }, { title: 'River Song', genre: 'Folk', duration: '3:54', type: 'Single' }] },
];

const venueList = [
  { name: 'The Foundry Hall', city: 'Chennai', capacity: '420', rate: '$1,800', tag: 'Full backline' },
  { name: 'Terrace 27', city: 'Bengaluru', capacity: '180', rate: '$950', tag: 'Rooftop · sound included' },
  { name: 'The Green Room', city: 'Mumbai', capacity: '650', rate: '$2,400', tag: 'Accessible · full backline' },
];

const initialBrandBriefs = [
  { brand: 'Sonder Audio', title: 'Independent voices, unfiltered', budget: '$8,000', fit: '98% fit' },
  { brand: 'Monsoon Coffee', title: 'Soundtrack your slow mornings', budget: '$4,500', fit: '92% fit' },
];

const money = (value: number) => `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function readDemoState(): DemoState {
  try {
    const raw = window.localStorage.getItem('prakash-music-demo-state');
    if (!raw) return initialState;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return initialState;
    const value = parsed as Partial<DemoState>;
    return {
      ...initialState,
      ...value,
      followed: Array.isArray(value.followed) ? value.followed : initialState.followed,
      savedTracks: Array.isArray(value.savedTracks) ? value.savedTracks : initialState.savedTracks,
      cart: Array.isArray(value.cart) ? value.cart : initialState.cart,
      ticketClaims: Array.isArray(value.ticketClaims) ? value.ticketClaims : initialState.ticketClaims,
      releases: Array.isArray(value.releases) ? value.releases : initialState.releases,
      products: Array.isArray(value.products) ? value.products : initialState.products,
      events: Array.isArray(value.events) ? value.events : initialState.events,
      bookings: Array.isArray(value.bookings) ? value.bookings : initialState.bookings,
      bookingRequests: Array.isArray(value.bookingRequests) ? value.bookingRequests : initialState.bookingRequests,
      projects: Array.isArray(value.projects) ? value.projects : initialState.projects,
      ledgerEntries: Array.isArray(value.ledgerEntries) ? value.ledgerEntries : initialState.ledgerEntries,
      journeyStep: Number.isInteger(value.journeyStep) ? Math.min(Math.max(value.journeyStep ?? 0, 0), 4) : 0,
    };
  } catch {
    return initialState;
  }
}

function Icon({ children }: { children: string }) {
  return <span className="nav-icon" aria-hidden="true">{children}</span>;
}

function Metric({ label, value, change, note }: { label: string; value: string; change?: string; note?: string }) {
  return (
    <article className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {change && <small className="metric-change">{change}</small>}
      {note && <small className="metric-note">{note}</small>}
    </article>
  );
}

function Panel({ title, eyebrow, action, children, className = '' }: { title: string; eyebrow?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          {eyebrow && <span className="panel-eyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Button({ children, onClick, variant = 'primary', disabled = false }: { children: React.ReactNode; onClick: () => void; variant?: 'primary' | 'secondary' | 'quiet'; disabled?: boolean }) {
  return <button className={`action-button ${variant}`} type="button" onClick={onClick} disabled={disabled}>{children}</button>;
}

function BarChart({ labels, values, color = 'violet' }: { labels: string[]; values: number[]; color?: string }) {
  const max = Math.max(...values, 1);
  return (
    <div className="bar-chart" role="img" aria-label="Bar chart">
      {values.map((value, index) => (
        <div className="bar-column" key={`${labels[index]}-${index}`}>
          <span className={`bar-fill ${color}`} style={{ height: `${Math.max(4, value / max * 100)}%` }} />
          <small>{labels[index]}</small>
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="empty-state"><span className="empty-orbit">✳</span><strong>{title}</strong><p>{description}</p>{action}</div>;
}

export default function App() {
  const [appMode, setAppMode] = useState<'live' | 'demo'>('live');
  const [persona, setPersona] = useState<Persona>('Artist');
  const [page, setPage] = useState(navByPersona.Artist[0]);
  const [state, setState] = useState<DemoState>(readDemoState);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState<ModalSpec | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [briefs, setBriefs] = useState(initialBrandBriefs);
  const [localVideos, setLocalVideos] = useState<LocalVideo[]>([]);
  const [videoGenre, setVideoGenre] = useState('Folk');
  const [selectedArtistId, setSelectedArtistId] = useState('artist-aanya');
  const localVideoUrls = useRef(new Set<string>());

  useEffect(() => () => {
    localVideoUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('prakash-music-demo-state', JSON.stringify(state));
    } catch {
      setToast('Could not save this demo session in this browser.');
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const navigate = (nextPage: string) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const switchPersona = (nextPersona: Persona) => {
    setPersona(nextPersona);
    setPage(navByPersona[nextPersona][0]);
  };

  const openModal = (spec: ModalSpec) => {
    setFormValues({});
    setModal(spec);
  };

  const saveModal = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal) return;
    modal.onSave(formValues);
    setModal(null);
  };

  const updateState = (updater: (current: DemoState) => DemoState) => setState((current) => updater(current));

  const priceForCartItem = (item: string, products: Product[]) => {
    const product = products.find((candidate) => item === candidate.name);
    if (product) return product.price;
    if (item === 'Membership: Supporter') return 4;
    if (item === 'Membership: Insider') return 9;
    if (item === 'Membership: Inner Circle') return 18;
    if (item.startsWith('Ticket: ')) return 24;
    return 0;
  };

  const addToCart = (item: string) => {
    updateState((current) => ({ ...current, cart: current.cart.includes(item) ? current.cart : [...current.cart, item] }));
    setToast(`${item} added to your demo cart.`);
  };

  const checkout = () => {
    if (!state.cart.length) {
      setToast('Your cart is empty. Add a membership, ticket or item first.');
      return;
    }
    const continuesJourney = state.journeyStep === 2 && state.cart.some((item) => item.startsWith('Membership: '));
    const now = new Date().toISOString();
    updateState((current) => {
      const purchasedMembership = current.cart.find((item) => item.startsWith('Membership: '));
      const purchasedTickets = current.cart.filter((item) => item.startsWith('Ticket: ')).map((item) => item.replace('Ticket: ', ''));
      const purchasedItems = current.cart.map((item, index) => {
        const gross = priceForCartItem(item, current.products);
        const fee = Math.round(gross * 0.05 * 100) / 100;
        const split = Math.round((gross - fee) * 0.1 * 100) / 100;
        return {
          id: `${Date.now()}-${index}`,
          source: item.replace(/^(Membership|Ticket): /, ''),
          gross,
          fee,
          split,
          net: Math.round((gross - fee - split) * 100) / 100,
          createdAt: now,
        };
      });
      return {
        ...current,
        cart: [],
        subscription: purchasedMembership ? purchasedMembership.replace('Membership: ', '') : current.subscription,
        ticketClaims: [...new Set([...current.ticketClaims, ...purchasedTickets])],
        events: current.events.map((event) => purchasedTickets.includes(event.name)
          ? { ...event, sold: Math.min(event.capacity, event.sold + 1) }
          : event),
        ledgerEntries: [...purchasedItems, ...current.ledgerEntries],
        journeyStep: current.journeyStep === 2 && purchasedMembership ? 3 : current.journeyStep,
      };
    });
    setToast('Demo checkout complete. The order is now reflected in the artist ledger; no payment was collected.');
    if (continuesJourney) navigate('Discover');
  };

  const startConnectedJourney = () => {
    updateState((current) => ({
      ...current,
      followed: current.followed.filter((id) => id !== 'artist-aanya'),
      subscription: '',
      cart: current.cart.filter((item) => !item.startsWith('Membership: ')),
      journeyStep: 1,
      releases: current.releases.some((release) => release.title === 'First Light')
        ? current.releases
        : [{ title: 'First Light', type: 'Single', streams: '0', status: 'Live · demo release' }, ...current.releases],
    }));
    switchPersona('Fan');
    navigate('Discover');
    setToast('Aanya published “First Light”. Continue as a fan to follow and support her.');
  };

  const followAanya = () => {
    updateState((current) => ({
      ...current,
      followed: current.followed.includes('artist-aanya') ? current.followed : [...current.followed, 'artist-aanya'],
      journeyStep: current.journeyStep === 1 ? 2 : current.journeyStep,
    }));
    setToast('You followed Aanya. Your fan activity is reflected in the shared demo journey.');
  };

  const toggleAanyaFollow = () => {
    if (!state.followed.includes('artist-aanya')) {
      followAanya();
      return;
    }
    updateState((current) => ({
      ...current,
      followed: current.followed.filter((id) => id !== 'artist-aanya'),
      journeyStep: current.journeyStep === 2 ? 1 : current.journeyStep,
    }));
  };

  const toggleArtistFollow = (artistId: string) => {
    if (artistId === 'artist-aanya') {
      toggleAanyaFollow();
      return;
    }
    const isFollowing = state.followed.includes(artistId);
    updateState((current) => ({
      ...current,
      followed: isFollowing
        ? current.followed.filter((id) => id !== artistId)
        : [...current.followed, artistId],
    }));
    const artist = artists.find((item) => item.id === artistId);
    setToast(isFollowing ? `You unfollowed ${artist?.name ?? 'this artist'}.` : `You followed ${artist?.name ?? 'this artist'}.`);
  };

  const toggleSavedTrack = (trackTitle: string) => {
    const isSaved = state.savedTracks.includes(trackTitle);
    updateState((current) => ({
      ...current,
      savedTracks: isSaved
        ? current.savedTracks.filter((title) => title !== trackTitle)
        : [...current.savedTracks, trackTitle],
    }));
    setToast(isSaved ? `Removed “${trackTitle}” from your saved music.` : `Saved “${trackTitle}” to your fan page.`);
  };

  const viewJourneyEarnings = () => {
    switchPersona('Artist');
    navigate('My Earnings');
    updateState((current) => ({ ...current, journeyStep: 4 }));
  };

  const updateBooking = (index: number) => {
    const flow = ['Enquiry received', 'Date held · 48h', 'Contract sent', 'Deposit in escrow', 'Confirmed'];
    updateState((current) => ({
      ...current,
      bookings: current.bookings.map((booking, bookingIndex) => bookingIndex === index
        ? { ...booking, status: flow[Math.min(flow.indexOf(booking.status) + 1, flow.length - 1)] }
        : booking),
    }));
    setToast('Booking status advanced in this demo.');
  };

  const exportAudience = () => {
    const csv = [
      'segment,count,consent_status',
      'Inner Circle,148,aggregate only',
      'Insider,612,aggregate only',
      'Supporter,1840,aggregate only',
      'Engaged listeners,4260,aggregate only',
    ].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'softwave-audience-aggregates.csv';
    anchor.click();
    URL.revokeObjectURL(url);
    setToast('Downloaded an aggregate-only audience export. No individual fan data is included.');
  };

  const createRelease = () => openModal({
    title: 'Add a release',
    description: 'Create a draft release. Upload and rights checks are represented as demo states.',
    fields: [
      { name: 'title', label: 'Release title', placeholder: 'e.g. Monsoon Sessions', required: true },
      { name: 'type', label: 'Release type', placeholder: 'Single, EP or Album' },
    ],
    onSave: (values) => {
      if (!values.title?.trim()) return;
      updateState((current) => ({ ...current, releases: [{ title: values.title.trim(), type: values.type || 'Single', streams: '—', status: 'Draft · rights review' }, ...current.releases] }));
      setToast('Draft created. Rights and asset processing are simulated.');
    },
  });

  const createProduct = () => openModal({
    title: 'Create a store item',
    description: 'Add a product to the artist storefront. Fulfilment is not connected in this demo.',
    fields: [
      { name: 'name', label: 'Product name', placeholder: 'e.g. Limited tour poster', required: true },
      { name: 'price', label: 'Price (USD)', type: 'number', placeholder: '24', required: true },
    ],
    onSave: (values) => {
      const price = Number(values.price);
      if (!values.name?.trim() || !Number.isFinite(price) || price <= 0) return;
      updateState((current) => ({ ...current, products: [{ name: values.name.trim(), kind: 'Limited · demo item', price, stock: 'Available' }, ...current.products] }));
      setToast('Store item added to the demo catalog.');
    },
  });

  const createEvent = () => openModal({
    title: 'Plan a live event',
    description: 'Create an event draft with transparent all-in ticket pricing and a held superfan allocation.',
    fields: [
      { name: 'name', label: 'Event name', placeholder: 'e.g. Aanya Rao — Live', required: true },
      { name: 'city', label: 'City', placeholder: 'Chennai', required: true },
      { name: 'date', label: 'Date', type: 'date' },
      { name: 'capacity', label: 'Capacity', type: 'number', placeholder: '250' },
    ],
    onSave: (values) => {
      if (!values.name?.trim() || !values.city?.trim()) return;
      const capacity = Math.max(1, Number(values.capacity) || 250);
      const date = values.date ? new Date(`${values.date}T12:00:00`).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Date to be confirmed';
      updateState((current) => ({ ...current, events: [{ name: values.name.trim(), city: values.city.trim(), date, capacity, sold: 0, status: 'Draft · presale allocation held' }, ...current.events] }));
      setToast('Event draft created. Payment and ticket issuance are simulated.');
    },
  });

  const createBooking = (venue: string) => {
    updateState((current) => ({ ...current, bookings: [{ venue, date: 'Date to be confirmed', status: 'Enquiry received' }, ...current.bookings] }));
    setToast(`Booking enquiry sent to ${venue}. No payment was collected.`);
  };

  const createOrchestraEnquiry = () => openModal({
    title: 'Request an orchestra booking',
    description: 'Share the event details. This local demo enquiry goes to the orchestra workspace; it does not reserve the date or collect payment.',
    fields: [
      { name: 'customerName', label: 'Your name', placeholder: 'Name of the host', required: true },
      { name: 'phone', label: 'Phone number', placeholder: '+91 ...', required: true },
      { name: 'email', label: 'Email', type: 'email', placeholder: 'you@example.com' },
      { name: 'eventType', label: 'Function type', options: ['Wedding', 'Reception', 'Engagement', 'Birthday', 'Anniversary', 'Housewarming', 'Temple / cultural event', 'Other'], required: true },
      { name: 'eventDate', label: 'Preferred date', type: 'date', required: true },
      { name: 'city', label: 'City / location', placeholder: 'Chennai', required: true },
      { name: 'guestCount', label: 'Expected guests', type: 'number', placeholder: '250', required: true },
      { name: 'musicPreference', label: 'Music preferences', placeholder: 'Folk, melody, cinema songs; Tamil and Telugu' },
      { name: 'duration', label: 'Performance duration', options: ['1 hour', '2 hours', '3 hours', '4+ hours', 'Not sure yet'] },
      { name: 'budget', label: 'Approximate budget', options: ['Under ₹50,000', '₹50,000–₹1,00,000', '₹1,00,000–₹2,00,000', 'Above ₹2,00,000', 'Need a quote'] },
      { name: 'notes', label: 'Anything else the orchestra should know?', placeholder: 'Venue, sound system, special songs, schedule...', multiline: true },
    ],
    onSave: (values) => {
      if (!values.customerName?.trim() || !values.phone?.trim() || !values.eventDate || !values.city?.trim()) return;
      const request: BookingRequest = {
        id: `booking-${Date.now()}`,
        customerName: values.customerName.trim(),
        phone: values.phone.trim(),
        email: values.email?.trim() ?? '',
        eventType: values.eventType || 'Other',
        eventDate: values.eventDate,
        city: values.city.trim(),
        guestCount: Math.max(1, Number(values.guestCount) || 1),
        musicPreference: values.musicPreference?.trim() || 'Open to orchestra suggestions',
        duration: values.duration || 'Not sure yet',
        budget: values.budget || 'Need a quote',
        notes: values.notes?.trim() ?? '',
        status: 'Enquiry received',
        createdAt: new Date().toISOString(),
      };
      updateState((current) => ({ ...current, bookingRequests: [request, ...current.bookingRequests] }));
      setPersona('Event Booker');
      setPage('My Enquiries');
      setToast('Enquiry sent in the demo. No date has been reserved.');
    },
  });

  const sendOrchestraQuote = (request: BookingRequest) => openModal({
    title: `Quote for ${request.customerName}`,
    description: 'Send an indicative package quote. This does not create a contract or collect an advance.',
    fields: [
      { name: 'amount', label: 'Total quote (₹)', type: 'number', placeholder: '85000', min: 1, required: true },
      { name: 'includes', label: 'Package includes', placeholder: '8 musicians, 2-hour set, sound system, travel', multiline: true, required: true },
    ],
    onSave: (values) => {
      const amount = Number(values.amount);
      if (!Number.isFinite(amount) || amount <= 0 || !values.includes?.trim()) {
        setToast('Enter a quote amount greater than zero and describe what it includes.');
        return;
      }
      updateState((current) => ({
        ...current,
        bookingRequests: current.bookingRequests.map((item) => item.id === request.id
          ? { ...item, status: 'Quote sent', quoteAmount: amount, quoteIncludes: values.includes.trim() }
          : item),
      }));
      setToast('Quote sent to the customer in this demo.');
    },
  });

  const uploadPerformanceVideo = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setToast('Choose a video file to add a performance sample.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setToast('Video files must be 100 MB or smaller in this prototype.');
      return;
    }
    const previewUrl = URL.createObjectURL(file);
    localVideoUrls.current.add(previewUrl);
    setLocalVideos((current) => [...current, {
      id: `${Date.now()}-${file.name}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      genre: videoGenre,
      fileName: file.name,
      previewUrl,
    }]);
    setToast('Video added for this browser session. It is not uploaded to a server.');
  };

  const removePerformanceVideo = (video: LocalVideo) => {
    URL.revokeObjectURL(video.previewUrl);
    localVideoUrls.current.delete(video.previewUrl);
    setLocalVideos((current) => current.filter((item) => item.id !== video.id));
  };

  const createProject = () => openModal({
    title: 'Start a collaboration',
    description: 'Create a shared workspace for a release, versioned stems, credits and split approvals.',
    fields: [
      { name: 'name', label: 'Project name', placeholder: 'e.g. Summer single', required: true },
      { name: 'artist', label: 'Artist', placeholder: 'Artist name' },
    ],
    onSave: (values) => {
      if (!values.name?.trim()) return;
      updateState((current) => ({ ...current, projects: [{ name: values.name.trim(), artist: values.artist || 'New artist', status: 'Brief created · invite collaborators', split: 'Not agreed' }, ...current.projects] }));
      setToast('Collaboration workspace created in this demo.');
    },
  });

  const createBrief = () => openModal({
    title: 'Create a campaign brief',
    description: 'Share campaign goals and a budget range. Artists choose whether to opt in.',
    fields: [
      { name: 'brand', label: 'Brand', placeholder: 'Your brand', required: true },
      { name: 'title', label: 'Campaign goal', placeholder: 'What story do you want to tell?', required: true },
      { name: 'budget', label: 'Budget', placeholder: '$5,000' },
    ],
    onSave: (values) => {
      if (!values.brand?.trim() || !values.title?.trim()) return;
      setBriefs((current) => [{ brand: values.brand.trim(), title: values.title.trim(), budget: values.budget || 'To be discussed', fit: 'New brief' }, ...current]);
      setToast('Campaign brief created. Artist matches are demo data.');
    },
  });

  const cartTotal = useMemo(() => state.cart.reduce((total, item) => {
    return total + priceForCartItem(item, state.products);
  }, 0), [state.cart, state.products]);
  const demoNetEarnings = state.ledgerEntries.reduce((total, entry) => total + entry.net, 0);
  const demoGrossEarnings = state.ledgerEntries.reduce((total, entry) => total + entry.gross, 0);

  if (appMode === 'live') return <LiveWorkspace onOpenDemo={() => setAppMode('demo')} />;

  const renderArtist = () => {
    if (page === 'AI Studio') return <MusicStudio />;

    if (page === 'Booking Enquiries') return (
      <>
        <div className="notice-strip"><span>♫</span><div><strong>Private functions: enquiry → quote → customer acceptance</strong><small>These demo requests do not reserve dates or collect advances. Confirm availability and terms directly before any real booking.</small></div></div>
        <Panel title="Orchestra booking requests" eyebrow={`${state.bookingRequests.length} LOCAL ${state.bookingRequests.length === 1 ? 'ENQUIRY' : 'ENQUIRIES'}`}>
          {state.bookingRequests.length ? (
            <div className="booking-request-list">
              {state.bookingRequests.map((request) => (
                <article className="booking-request-card" key={request.id}>
                  <div className="booking-request-heading">
                    <div><span className="panel-eyebrow">{request.eventType.toUpperCase()} · {new Date(`${request.eventDate}T12:00:00`).toLocaleDateString()}</span><h3>{request.customerName} · {request.city}</h3></div>
                    <span className={`status-chip ${request.status === 'Confirmed' ? 'green' : request.status === 'Declined' ? 'red' : request.status === 'Quote sent' ? 'violet' : 'amber'}`}>{request.status}</span>
                  </div>
                  <div className="booking-detail-grid">
                    <div><span>Expected guests</span><strong>{request.guestCount}</strong></div>
                    <div><span>Music preferences</span><strong>{request.musicPreference}</strong></div>
                    <div><span>Set length</span><strong>{request.duration}</strong></div>
                    <div><span>Budget range</span><strong>{request.budget}</strong></div>
                  </div>
                  {(request.notes || request.email || request.phone) && <p className="booking-notes">{request.notes || 'No extra notes provided.'} <small>Contact: {request.phone}{request.email ? ` · ${request.email}` : ''}</small></p>}
                  {request.status === 'Quote sent' && <p className="quote-summary"><strong>Quote: ₹{request.quoteAmount?.toLocaleString('en-IN')}</strong> · {request.quoteIncludes}</p>}
                  {request.status === 'Enquiry received' && <div className="booking-actions"><Button onClick={() => sendOrchestraQuote(request)}>Send a quote</Button><Button variant="quiet" onClick={() => updateState((current) => ({ ...current, bookingRequests: current.bookingRequests.map((item) => item.id === request.id ? { ...item, status: 'Declined' } : item) }))}>Decline</Button></div>}
                </article>
              ))}
            </div>
          ) : <EmptyState title="No family-function enquiries yet" description="Once a customer submits a booking request from the Event Booker view, the full details will appear here." />}
        </Panel>
      </>
    );

    if (page === 'Overview') return (
      <>
        <Panel title="Walk through a connected artist → fan → earnings journey" eyebrow="LOCAL PROTOTYPE · GIT RELEASE V0.1">
          <div className="journey-intro">
            <div>
              <strong>See one action travel across both sides of the platform.</strong>
              <p>Publish a sample release, follow Aanya as a fan, choose a membership, then inspect the resulting ledger entry. All amounts and actions are simulated and stay in this browser.</p>
            </div>
            <Button onClick={startConnectedJourney}>Start guided demo</Button>
          </div>
        </Panel>
        <div className="metric-grid four">
          <Metric label="Monthly listeners" value="84.2K" change="+12.8% this month" />
          <Metric label="Owned fans" value={(6840 + Number(state.followed.includes('artist-aanya'))).toLocaleString()} change={state.followed.includes('artist-aanya') ? '+1 from this demo journey' : '+8.4% sample growth'} />
          <Metric label="Total earnings" value={money(12480 + demoGrossEarnings)} change={demoGrossEarnings ? `Includes ${money(demoGrossEarnings)} in local demo orders` : '+18.2% vs last month'} />
          <Metric label="Income streams" value="5 of 6" note="One setup away from diversified income" />
        </div>
        <div className="content-grid two">
          <Panel title="Your audience is growing" eyebrow="LAST 6 MONTHS" action={<span className="period-pill">Monthly</span>}>
            <div className="chart-legend"><span><i className="legend-dot violet" />Listeners</span><span><i className="legend-dot green" />Followers</span></div>
            <BarChart labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} values={[38, 48, 42, 63, 72, 91]} />
          </Panel>
          <Panel title="One fan graph. More ways to earn." eyebrow="INCOME MIX">
            <div className="income-list">
              {[['Live & tickets', '$7,920', 73], ['Subscriptions', '$2,640', 48], ['Merch', '$1,240', 30], ['Streaming', '$680', 18]].map(([label, amount, width]) => (
                <div className="income-row" key={label as string}><div><span>{label}</span><strong>{amount}</strong></div><i><b style={{ width: `${width}%` }} /></i></div>
              ))}
            </div>
            <p className="panel-footnote">Illustrative sample figures only. Checkout activity from this browser is reflected in the earnings ledger.</p>
          </Panel>
        </div>
        <Panel title="Your next best moves" eyebrow="ARTIST INTELLIGENCE">
          <div className="recommendations">
            <div className="recommendation"><span className="rec-icon">↗</span><div><strong>148 fans are ready for Inner Circle</strong><p>Invite engaged listeners who already replay and save your releases.</p></div><Button variant="secondary" onClick={() => navigate('My Audience')}>View audience</Button></div>
            <div className="recommendation"><span className="rec-icon amber">◷</span><div><strong>Your Bengaluru presale is gaining momentum</strong><p>76 of 180 tickets claimed. Share the presale with eligible superfans.</p></div><Button variant="secondary" onClick={() => navigate('Live & Touring')}>Open event</Button></div>
          </div>
        </Panel>
      </>
    );

    if (page === 'My Music') return (
      <>
        <Panel title="Release catalogue" eyebrow="CATALOG & INGESTION" action={<Button onClick={createRelease}>＋ Add release</Button>}>
          <div className="table-scroll"><table><thead><tr><th>Release</th><th>Type</th><th>Streams</th><th>Rights & delivery</th><th /></tr></thead><tbody>
            {state.releases.map((release, index) => <tr key={`${release.title}-${index}`}><td><strong>{release.title}</strong><small>{index === 0 ? 'Released 12 May 2026' : 'Artist-owned catalog'}</small></td><td>{release.type}</td><td>{release.streams}</td><td><span className={`status-chip ${release.status.startsWith('Live') ? 'green' : release.status.startsWith('Draft') ? 'amber' : 'violet'}`}>{release.status}</span></td><td><button className="text-button" onClick={() => setToast('Track metadata, credits and rights review are shown in this prototype.')}>Details</button></td></tr>)}
          </tbody></table></div>
          <div className="notice-strip"><span>✓</span><div><strong>Reach stays yours to grow</strong><small>Keep external DSP distribution on while building your direct fan relationship.</small></div><span className="status-chip green">DSP links active</span></div>
        </Panel>
        <Panel title="Ingestion checklist" eyebrow="RIGHTS & DELIVERY">
          <div className="check-list"><p><span className="check-ok">✓</span> Metadata and contributor credits captured</p><p><span className="check-ok">✓</span> Split agreement attached to each release</p><p><span className="check-pending">◷</span> Fingerprint and rights checks run before publishing</p><p><span className="check-ok">✓</span> Direct-first release access can be scheduled for subscribers</p></div>
        </Panel>
      </>
    );

    if (page === 'My Audience') return (
      <>
        <div className="metric-grid four"><Metric label="Followers" value={(6840 + Number(state.followed.includes('artist-aanya'))).toLocaleString()} change={state.followed.includes('artist-aanya') ? '+1 from this demo journey' : '+8.4% sample growth'} /><Metric label="Engaged listeners" value="4,260" change="62% sample rate" /><Metric label="Superfans" value="760" change="11.1% of sample audience" /><Metric label="Likely to subscribe" value="148" note="Sample recommendation" /></div>
        <div className="content-grid two">
          <Panel title="Listener → superfan funnel" eyebrow="OWNED AUDIENCE">
            <div className="funnel"><div><span>Monthly listeners</span><strong>84.2K</strong><i style={{ width: '100%' }} /></div><div><span>Followers</span><strong>6.8K</strong><i style={{ width: '68%' }} /></div><div><span>Engaged</span><strong>4.2K</strong><i style={{ width: '48%' }} /></div><div><span>Subscribers</span><strong>760</strong><i style={{ width: '24%' }} /></div></div>
          </Panel>
          <Panel title="Where your fans listen" eyebrow="AGGREGATE ONLY">
            <div className="country-list">{[['India', '48%'], ['United States', '21%'], ['United Kingdom', '14%'], ['Other', '17%']].map(([country, amount], index) => <div className="country-row" key={country}><span className="country-rank">0{index + 1}</span><span>{country}</span><strong>{amount}</strong></div>)}</div>
          </Panel>
        </div>
        <Panel title="Audience insights" eyebrow="PRIVACY BY DESIGN" action={<Button variant="secondary" onClick={exportAudience}>↓ Export aggregate CSV</Button>}>
          <div className="privacy-callout"><span className="privacy-lock">⌑</span><div><strong>Artists see cohorts, never individual identities.</strong><p>Demographic and engagement breakdowns are suppressed below a cohort size of 25. This demo export contains segment totals only—no fan contact information.</p></div></div>
          <div className="segment-grid">{[['Inner Circle', '148', 'High engagement'], ['Insider', '612', 'Repeat listeners'], ['Supporter', '1,840', 'Following & saving'], ['Engaged listeners', '4,260', 'Active this month']].map(([name, count, label]) => <div className="segment-card" key={name}><span>{label}</span><strong>{count}</strong><small>{name}</small></div>)}</div>
        </Panel>
      </>
    );

    if (page === 'My Earnings') return (
      <>
        {state.journeyStep === 4 && <div className="journey-complete" role="status"><strong>Journey complete: fan activity → artist earnings.</strong><span>Your local demo checkout appears at the top of the ledger below. No payment was collected.</span></div>}
        <div className="metric-grid four"><Metric label="Available balance" value={money(4280.5 + demoNetEarnings)} note="Sample balance + local demo orders" /><Metric label="This month" value={money(12480 + demoGrossEarnings)} change={demoGrossEarnings ? `Includes ${money(demoGrossEarnings)} local demo sales` : '+18.2% (sample)' } /><Metric label="Pending settlement" value="$1,320.00" note="Sample figure · not payable" /><Metric label="Ledger accuracy" value="100%" change="Illustrative demo data" /></div>
        <Panel title="Income by source" eyebrow="YOUR REVENUE ONLY">
          <div className="earnings-bars">{[['Tickets & live', 7920, 100], ['Subscriptions', 2640, 62], ['Merch', 1240, 40], ['Streaming', 680, 27]].map(([name, amount, width]) => <div className="earning-bar-row" key={name as string}><span>{name}</span><i><b style={{ width: `${width}%` }} /></i><strong>{money(amount as number)}</strong></div>)}</div>
        </Panel>
        <Panel title="Transparent ledger" eyebrow="FAN EVENT → GROSS → FEE → SPLIT → NET" action={<Button variant="secondary" onClick={() => setToast('Ledger statement downloaded for this demo period.')}>↓ Statement</Button>}>
          <div className="table-scroll"><table><thead><tr><th>Source event</th><th>Gross</th><th>Platform fee</th><th>Contributor split</th><th>Net to you</th><th>Reconciliation</th></tr></thead><tbody>
            {state.ledgerEntries.map((entry) => <tr key={entry.id}><td><strong>{entry.source}</strong><small>Fan order · {new Date(entry.createdAt).toLocaleString()}</small></td><td>{money(entry.gross)}</td><td>{money(entry.fee)}</td><td>{money(entry.split)}</td><td><strong>{money(entry.net)}</strong></td><td><span className="status-chip violet">Local demo</span></td></tr>)}
            {[['Ticket sale · Chennai', '$120.00', '$6.00', '$11.40', '$102.60'], ['Inner Circle · June', '$9.00', '$0.90', '$0.81', '$7.29'], ['Vinyl bundle · #038', '$42.00', '$3.36', '$3.86', '$34.78'], ['Stream pool · May', '$0.84', '$0.08', '$0.08', '$0.68']].map(([source, gross, fee, split, net]) => <tr key={source}><td><strong>{source}</strong><small>Source event linked · immutable entry</small></td><td>{gross}</td><td>{fee}</td><td>{split}</td><td><strong>{net}</strong></td><td><span className="status-chip green">Reconciled</span></td></tr>)}
          </tbody></table></div>
          <div className="ledger-footer"><span>Split agreement v3 applied automatically</span><Button onClick={() => { updateState((current) => ({ ...current, payoutRequested: true })); setToast('Demo payout request recorded. No funds were transferred.'); }} disabled={state.payoutRequested}>{state.payoutRequested ? 'Payout requested' : 'Request payout'}</Button></div>
          {state.payoutRequested && <p className="panel-footnote">Payout request is a demo state. Connect a compliant payout provider and verification before enabling real transfers.</p>}
        </Panel>
      </>
    );

    if (page === 'Benchmarks') return (
      <>
        <div className="metric-grid four"><Metric label="Genre percentile" value="Top 18%" note="Indie electronic · India" /><Metric label="Save rate" value="12.8%" change="Above 8% strong-signal mark" /><Metric label="Follower conversion" value="8.1%" note="Anonymised peer band: 4–9%" /><Metric label="Audience sentiment" value="84 / 100" change="+6 pts this quarter" /></div>
        <div className="content-grid two">
          <Panel title="Your position in the roster" eyebrow="ANONYMISED COMPARISON">
            <div className="benchmark-scale"><span>Emerging</span><span>Growing</span><span>Established</span><i><b /></i><small>You · 82nd percentile</small></div>
            <p className="panel-footnote">Peer artists are never named. Percentile bands are aggregated within genre and career tier.</p>
          </Panel>
          <Panel title="What your listeners respond to" eyebrow="GENRE DEMAND">
            <div className="genre-list">{[['Indie electronic', 84], ['Alternative', 66], ['Ambient pop', 48], ['Live sessions', 37]].map(([genre, pct]) => <div key={genre as string}><span>{genre}</span><strong>{pct}%</strong></div>)}</div>
          </Panel>
        </div>
        <Panel title="Audience sentiment" eyebrow="YOUR OWN CHANNELS ONLY">
          <div className="sentiment-row">{[['Positive', '72%', 'green'], ['Neutral', '21%', 'violet'], ['Needs attention', '7%', 'amber']].map(([label, percent, color]) => <div key={label}><span className={`sentiment-dot ${color}`} /><span>{label}</span><strong>{percent}</strong></div>)}</div>
          <p className="panel-footnote">No other artist’s performance or payout data is visible in this workspace.</p>
        </Panel>
      </>
    );

    if (page === 'Store') return (
      <>
        <div className="store-toolbar"><div><span className="status-chip green">Fan-graph connected</span><span className="status-chip violet">Tier-exclusive drops supported</span></div><Button onClick={createProduct}>＋ Add product</Button></div>
        <div className="product-grid">{state.products.map((product, index) => <article className="product-card" key={`${product.name}-${index}`}><div className={`product-art art-${index % 3}`}><span>{index === 0 ? '◉' : index === 1 ? '✳' : '♫'}</span><small>{product.kind}</small></div><div className="product-info"><div><h3>{product.name}</h3><span>{product.stock}</span></div><div className="product-buy"><strong>{money(product.price)}</strong><Button variant="secondary" onClick={() => addToCart(product.name)}>Add to cart</Button></div></div></article>)}</div>
        <Panel title="Unified fan checkout" eyebrow="STORE · TICKETS · MEMBERSHIPS">
          {state.cart.length ? <><div className="cart-list">{state.cart.map((item, index) => <div key={`${item}-${index}`}><span>{item}</span><button className="text-button" onClick={() => updateState((current) => ({ ...current, cart: current.cart.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button></div>)}</div><div className="cart-total"><span>Transparent all-in demo total</span><strong>{money(cartTotal)}</strong><Button onClick={checkout}>Complete demo checkout</Button></div></> : <p className="muted-copy">Your demo cart is empty. Items added here can be checked out with tickets and memberships in the fan view.</p>}
        </Panel>
      </>
    );

    if (page === 'Live & Touring') return (
      <>
        <Panel title="Shows & ticketing" eyebrow="SUPERFAN PRESALE · ALL-IN PRICING" action={<Button onClick={createEvent}>＋ Create event</Button>}>
          <div className="event-grid">{state.events.map((event, index) => <article className="event-card" key={`${event.name}-${index}`}><div className="event-date"><strong>{event.date.split(' ')[0]}</strong><span>{event.date.split(' ').slice(1).join(' ')}</span></div><div className="event-details"><h3>{event.name}</h3><p>{event.city} · {event.capacity} capacity</p><div className="sellthrough"><span>{event.sold} / {event.capacity} tickets</span><strong>{Math.round(event.sold / Math.max(event.capacity, 1) * 100)}%</strong></div><i><b style={{ width: `${Math.round(event.sold / Math.max(event.capacity, 1) * 100)}%` }} /></i><div className="event-meta"><span className="status-chip violet">{event.status}</span><span>18% platform fee breakdown visible</span></div></div></article>)}</div>
        </Panel>
        <Panel title="Fan-first ticket protections" eyebrow="TICKET CONTROLS">
          <div className="feature-grid"><div><span>01</span><strong>Superfan presale</strong><p>Held allocation for verified supporters before general sale.</p></div><div><span>02</span><strong>Named tickets</strong><p>Transfer limits and face-value resale queue help deter scalping.</p></div><div><span>03</span><strong>Clear all-in price</strong><p>Artist, venue and platform amounts are visible before checkout.</p></div><div><span>04</span><strong>Fan graph follow-up</strong><p>Attendance can deepen a fan relationship—with consent.</p></div></div>
        </Panel>
      </>
    );

    if (page === 'Venue Bookings') return (
      <>
        <Panel title="Find the right room" eyebrow="VENUE MARKETPLACE">
          <div className="filter-row"><input aria-label="Filter venues by city" placeholder="City, venue or capacity" onChange={(event) => setToast(event.target.value ? `Filtering demo venues for “${event.target.value}”.` : '')} /><select aria-label="Booking type"><option>Any event type</option><option>Live music</option><option>Private / corporate</option></select><select aria-label="Capacity"><option>Any capacity</option><option>Under 250</option><option>250–700</option></select></div>
          <div className="venue-grid">{venueList.map((venue) => <article className="venue-card" key={venue.name}><div className="venue-art"><span>⌂</span><small>{venue.tag}</small></div><div className="venue-info"><h3>{venue.name}</h3><p>{venue.city} · {venue.capacity} guests</p><div><strong>{venue.rate}</strong><small> venue hire · all-in estimate</small></div><Button variant="secondary" onClick={() => createBooking(venue.name)}>Request a date</Button></div></article>)}</div>
        </Panel>
        <Panel title="Your booking requests" eyebrow="ENQUIRY → HOLD → CONTRACT → DEPOSIT → CONFIRMATION">
          {state.bookings.length ? <div className="table-scroll"><table><thead><tr><th>Venue</th><th>Date</th><th>Status</th><th>Next step</th></tr></thead><tbody>{state.bookings.map((booking, index) => <tr key={`${booking.venue}-${index}`}><td><strong>{booking.venue}</strong></td><td>{booking.date}</td><td><span className="status-chip amber">{booking.status}</span></td><td><Button variant="secondary" onClick={() => updateBooking(index)}>{booking.status === 'Confirmed' ? 'View contract' : 'Advance demo flow'}</Button></td></tr>)}</tbody></table></div> : <EmptyState title="No venue requests yet" description="Browse right-fit rooms and send an enquiry when you find a date." /> }
          <p className="panel-footnote">Deposits, escrow release, contracts and calendar holds are simulated—not real financial transactions.</p>
        </Panel>
      </>
    );

    if (page === 'Brand & EPK') return (
      <>
        <div className="content-grid two">
          <Panel title="Artist press kit" eyebrow="YOUR PUBLIC PROFILE" action={<Button variant="secondary" onClick={() => setToast('Artist profile link copied in this demo.')}>↗ Share EPK</Button>}>
            <div className="epk-card"><div className="epk-avatar">AR</div><div><span className="verified-badge">✓ Verified artist</span><h3>Aanya Rao</h3><p>Independent artist blending intimate songwriting with electronic textures. Chennai, India.</p><div className="epk-stats"><span><strong>84.2K</strong> monthly listeners</span><span><strong>6,840</strong> owned fans</span></div></div></div>
          </Panel>
          <Panel title="Privacy-safe audience proof" eyebrow="BRAND READY">
            <div className="audience-proof"><div><span>Top market</span><strong>India · 48%</strong></div><div><span>Engagement</span><strong>Above genre median</strong></div><div><span>Superfan cohort</span><strong>760 supporters</strong></div><small>Aggregate insights only. No individual fan identities are exposed to brands.</small></div>
          </Panel>
        </div>
        <Panel title="Performance videos & orchestra booking profile" eyebrow="PUBLIC SHOWCASE · LOCAL UPLOAD PREVIEW">
          <div className="orchestra-profile-summary">
            <div><span className="verified-badge">♪ Folk · Melody · Cinema songs</span><h3>Swaranjali Orchestra</h3><p>Live orchestra for weddings, receptions, birthdays and family celebrations. Chennai-based · available for selected South India travel.</p></div>
            <div className="orchestra-profile-facts"><span>Ensemble <strong>8–12 artists</strong></span><span>Set options <strong>1–4 hours</strong></span><span>Languages <strong>Tamil · Telugu · Hindi</strong></span></div>
          </div>
          <div className="video-upload-toolbar">
            <label className="video-genre-select">Video genre<select value={videoGenre} onChange={(event) => setVideoGenre(event.target.value)}><option>Folk</option><option>Melody</option><option>Cinema songs</option><option>Devotional</option><option>Mixed set</option></select></label>
            <label className="action-button secondary video-upload-button">＋ Add performance video<input type="file" accept="video/*" onChange={uploadPerformanceVideo} /></label>
          </div>
          {localVideos.length ? <div className="performance-video-grid">{localVideos.map((video) => <article className="performance-video-card" key={video.id}><video controls preload="metadata" src={video.previewUrl} aria-label={`${video.genre} performance: ${video.title}`} /><div><span className="status-chip violet">{video.genre}</span><strong>{video.title}</strong><small>{video.fileName} · local preview only</small><button className="text-button" type="button" onClick={() => removePerformanceVideo(video)}>Remove video</button></div></article>)}</div> : <p className="muted-copy">No videos added in this session. Choose a short video (up to 100 MB) to preview how an orchestra can showcase its performances.</p>}
          <p className="panel-footnote">Prototype only: selected videos stay in this browser tab and disappear on refresh. They are not uploaded or shared publicly. A real release needs secure video storage and moderation.</p>
        </Panel>
        <Panel title="Campaign opportunities" eyebrow="ARTIST OPT-IN REQUIRED">
          {initialBrandBriefs.map((brief) => <div className="recommendation" key={brief.brand}><span className="rec-icon amber">◎</span><div><strong>{brief.brand} · {brief.title}</strong><p>{brief.budget} estimated · privacy-safe audience fit · disclosure required</p></div><Button variant="secondary" onClick={() => setToast(`You opted in to explore the ${brief.brand} demo campaign.`)}>View & opt in</Button></div>)}
        </Panel>
      </>
    );

    if (page === 'Collaborations') return (
      <>
        <Panel title="Creative workspaces" eyebrow="CREDITS THAT TRAVEL WITH THE RELEASE" action={<Button onClick={createProject}>＋ New project</Button>}>
          <div className="table-scroll"><table><thead><tr><th>Project</th><th>Artist</th><th>Workspace status</th><th>Split agreement</th><th /></tr></thead><tbody>{state.projects.map((project, index) => <tr key={`${project.name}-${index}`}><td><strong>{project.name}</strong><small>Stems · comments · approvals</small></td><td>{project.artist}</td><td><span className="status-chip violet">{project.status}</span></td><td>{project.split}</td><td><button className="text-button" onClick={() => setToast('Project history and versioned stems are demo content.')}>Open workspace</button></td></tr>)}</tbody></table></div>
        </Panel>
        <Panel title="Split agreement preview" eyebrow="CAPTURE ONCE · APPLY TO EVERY LEDGER POSTING">
          <div className="split-list">{[['Aanya Rao', '40%'], ['Rishi Menon · Producer', '30%'], ['Mira Das · Composer', '20%'], ['Session musicians', '10%']].map(([name, percent]) => <div key={name}><span>{name}</span><strong>{percent}</strong></div>)}</div>
          <div className="notice-strip"><span>✓</span><div><strong>Split total: 100%</strong><small>Version 3 · approvals and e-signatures are represented, not legally executed, in this prototype.</small></div></div>
        </Panel>
      </>
    );
    return <EmptyState title="Artist workspace" description="Choose a section from the sidebar to manage your music, fans and income." />;
  };

  const renderFan = () => {
    if (page === 'Fan Page') {
      const followedArtists = artists.filter((artist) => state.followed.includes(artist.id));
      const savedTracks = artists.flatMap((artist) => artist.tracks
        .filter((track) => state.savedTracks.includes(track.title))
        .map((track) => ({ ...track, artist })));
      return (
        <>
          <div className="fan-profile-hero">
            <span className="fan-profile-avatar">JD</span>
            <div className="fan-profile-copy"><span className="panel-eyebrow">YOUR SOFTWAVE FAN PAGE · DEMO</span><h2>Jordan Davis</h2><p>A home for the artists and music you want to keep close.</p></div>
            <Button variant="secondary" onClick={() => navigate('Discover')}>Discover artists</Button>
          </div>
          <div className="metric-grid four">
            <Metric label="Following" value={String(followedArtists.length)} note="Artists in your orbit" />
            <Metric label="Saved music" value={String(savedTracks.length)} note="Tracks in your library" />
            <Metric label="Events saved" value={String(state.ticketClaims.length)} note="Demo ticket claims" />
            <Metric label="Membership" value={state.subscription || 'None'} note="Optional demo support" />
          </div>
          <div className="content-grid two">
            <Panel title="Artists you follow" eyebrow="YOUR FAN GRAPH" action={<Button variant="secondary" onClick={() => navigate('My Artists')}>Manage follows</Button>}>
              {followedArtists.length ? <div className="artist-list">{followedArtists.map((artist) => (
                <div className="artist-row" key={artist.id}>
                  <span className="artist-avatar">{artist.image}</span>
                  <div><strong>{artist.name}</strong><small>{artist.genre} · {artist.followers.toLocaleString()} sample followers</small></div>
                  <Button variant="secondary" onClick={() => { setSelectedArtistId(artist.id); navigate('Artist Profile'); }}>View profile</Button>
                </div>
              ))}</div> : <EmptyState title="Your fan graph starts here" description="Follow an artist to keep new music, performances and updates close." action={<Button onClick={() => navigate('Discover')}>Find artists</Button>} />}
            </Panel>
            <Panel title="Saved for later" eyebrow="YOUR MUSIC LIBRARY">
              {savedTracks.length ? <div className="saved-track-list">{savedTracks.map((item) => (
                <div className="saved-track-row" key={`${item.artist.id}-${item.title}`}>
                  <span className="saved-track-icon">♫</span><div><strong>{item.title}</strong><small>{item.artist.name} · {item.type} · {item.duration}</small></div>
                  <button className="text-button" onClick={() => setToast(`Playing a demo preview of “${item.title}”.`)}>▶ Play</button>
                </div>
              ))}</div> : <p className="muted-copy">Save a track from an artist profile and it will appear here. Your library is stored in this browser for the prototype.</p>}
            </Panel>
          </div>
          <Panel title="Your upcoming music moments" eyebrow="FAN ACTIVITY">
            {state.events.length ? state.events.map((event) => <div className="fan-event" key={event.name}><div className="event-date"><strong>{event.date.split(' ')[0]}</strong><span>{event.date.split(' ').slice(1).join(' ')}</span></div><div className="event-details"><h3>{event.name}</h3><p>{event.city} · sample event</p></div><Button variant="secondary" onClick={() => navigate('Tickets & Events')}>View event</Button></div>) : <p className="muted-copy">Follow artists to see their upcoming performances here.</p>}
          </Panel>
          <p className="demo-disclaimer">Fan identity, follows, saved music and activity shown here are local prototype data, not a production account.</p>
        </>
      );
    }
    if (page === 'My Year') return (
      <>
        <div className="wrapped-hero"><div><span className="panel-eyebrow">YOUR LISTENING STORY · 2026</span><h2>Every track has a memory.</h2><p>You spent 126 hours with music that feels like home.</p></div><div className="wrapped-disc"><span>♫</span></div></div>
        <div className="metric-grid four"><Metric label="Hours listened" value="126 h" note="Across 34 days" /><Metric label="Artists discovered" value="48" change="+12 this month" /><Metric label="Top genre" value="Indie electronic" note="32% of your listening" /><Metric label="Early listener" value="Top 8%" note="You showed up before the crowd" /></div>
        <div className="content-grid two"><Panel title="Your listening, month by month" eyebrow="HOURS"><BarChart labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} values={[24, 38, 31, 55, 62, 82]} color="pink" /></Panel><Panel title="Your genre mix" eyebrow="THIS YEAR"><div className="genre-list">{[['Indie electronic', 32], ['Alternative', 26], ['Indie folk', 18], ['Jazz & soul', 14], ['Other', 10]].map(([genre, pct]) => <div key={genre as string}><span>{genre}</span><strong>{pct}%</strong></div>)}</div></Panel></div>
      </>
    );
    if (page === 'My Artists') return (
      <Panel title="The artists in your orbit" eyebrow="YOUR LIBRARY">
        {artists.filter((artist) => state.followed.includes(artist.id)).length ? <div className="artist-list">{artists.filter((artist) => state.followed.includes(artist.id)).map((artist) => <div className="artist-row" key={artist.id}><span className="artist-avatar">{artist.image}</span><div><strong>{artist.name}</strong><small>{artist.genre} · {artist.country}</small></div><span className="artist-listen">{(artist.followers + Number(state.followed.includes(artist.id))).toLocaleString()} followers</span><Button variant="secondary" onClick={() => { setSelectedArtistId(artist.id); navigate('Artist Profile'); }}>View profile</Button><Button variant="quiet" onClick={() => toggleArtistFollow(artist.id)}>Following ✓</Button></div>)}</div> : <EmptyState title="No followed artists yet" description="Browse artist pages, explore their performances and follow the ones you love." action={<Button onClick={() => navigate('Discover')}>Discover artists</Button>} />}
      </Panel>
    );
    if (page === 'Discover') return (
      <>
        {state.journeyStep >= 1 && state.journeyStep <= 3 && (
          <div className="journey-guide">
            <span className="journey-step">GUIDED DEMO · STEP {state.journeyStep === 1 ? '2' : state.journeyStep === 2 ? '3' : '4'} OF 4</span>
            {state.journeyStep === 1 && <><strong>“First Light” is live. Follow Aanya to continue.</strong><p>This fan action updates the artist’s audience state in the same browser.</p><Button onClick={followAanya}>Follow Aanya and continue</Button></>}
            {state.journeyStep === 2 && <><strong>You’re following Aanya. Now support her music.</strong><p>Choose an optional membership; the next step records a sample order in her ledger.</p><Button onClick={() => navigate('Subscription')}>Explore memberships</Button></>}
            {state.journeyStep === 3 && <><strong>Your demo order is recorded.</strong><p>Switch back to the artist workspace to see how the order appears in earnings.</p><Button onClick={viewJourneyEarnings}>View artist earnings</Button></>}
          </div>
        )}
        <Panel title="A good next listen" eyebrow="MATCHED TO YOUR TASTE">
          <div className="artist-grid">{artists.map((artist, index) => <article className="discover-card" key={artist.id}><div className={`discover-art tone-${index}`}><span>{artist.image}</span><button className="round-play" aria-label={`Play ${artist.name}`} onClick={() => setToast(`Playing a demo preview by ${artist.name}.`)}>▶</button></div><div className="discover-info"><div><strong>{artist.name}</strong><span>{artist.genre} · {artist.match} match</span><small>{(artist.followers + Number(state.followed.includes(artist.id))).toLocaleString()} followers · {artist.listeners} listeners</small></div><div className="discover-actions"><Button variant="secondary" onClick={() => { setSelectedArtistId(artist.id); navigate('Artist Profile'); }}>Profile</Button><Button variant={state.followed.includes(artist.id) ? 'quiet' : 'secondary'} onClick={() => toggleArtistFollow(artist.id)}>{state.followed.includes(artist.id) ? 'Following' : '＋ Follow'}</Button></div></div></article>)}</div>
        </Panel>
        <Panel title="Trending in your genres" eyebrow="RISING RELEASES">
          <div className="table-scroll"><table><thead><tr><th>Release</th><th>Artist</th><th>Followers</th><th /></tr></thead><tbody>{artists.flatMap((artist) => artist.tracks.slice(0, 1).map((track) => ({ artist, track }))).map(({ artist, track }) => <tr key={`${artist.id}-${track.title}`}><td><strong>{track.title}</strong><small>{track.type} · {track.duration}</small></td><td>{artist.name}</td><td>{(artist.followers + Number(state.followed.includes(artist.id))).toLocaleString()}</td><td><button className="text-button" onClick={() => { setSelectedArtistId(artist.id); navigate('Artist Profile'); }}>View performance</button></td></tr>)}</tbody></table></div>
        </Panel>
      </>
    );
    if (page === 'Artist Profile') {
      const artist = artists.find((item) => item.id === selectedArtistId) ?? artists[0];
      return (
        <>
          <section className="artist-profile-hero">
            <div className={`artist-profile-art tone-${artists.findIndex((item) => item.id === artist.id)}`}><span>{artist.image}</span></div>
            <div className="artist-profile-copy"><span className="panel-eyebrow">ARTIST PROFILE · SAMPLE PAGE</span><h2>{artist.name}</h2><p>{artist.bio}</p><div className="artist-profile-tags"><span>{artist.genre}</span><span>{artist.country}</span><span>{artist.listeners} monthly listeners</span></div><div className="artist-profile-actions"><Button onClick={() => toggleArtistFollow(artist.id)}>{state.followed.includes(artist.id) ? 'Following ✓' : '＋ Follow artist'}</Button>{artist.id === 'artist-aanya' && <Button variant="secondary" onClick={() => navigate('Tickets & Events')}>Upcoming shows</Button>}</div></div>
          </section>
          <div className="metric-grid four"><Metric label="Followers" value={(artist.followers + Number(state.followed.includes(artist.id))).toLocaleString()} note="Sample count · includes your follow" /><Metric label="Monthly listeners" value={artist.listeners} note="Illustrative demo metric" /><Metric label="Performances & releases" value={String(artist.tracks.length)} note="Sample catalogue" /><Metric label="Fan match" value={artist.match} note="Based on demo preferences" /></div>
          <Panel title="Performances & releases" eyebrow={`${artist.name.toUpperCase()} · DEMO CATALOG`}>
            <div className="performance-list">{artist.tracks.map((track, index) => (
              <article className="performance-card" key={track.title}>
                <div className={`performance-art tone-${index % 3}`}><span>♫</span><button className="round-play" aria-label={`Play ${track.title} demo preview`} onClick={() => setToast(`Playing a demo preview of “${track.title}”.`)}>▶</button></div>
                <div className="performance-copy"><span className="status-chip violet">{track.type}</span><h3>{track.title}</h3><p>{track.genre} · {track.duration}</p><small>Sample performance listing · no artist recording is streamed.</small></div>
                <div className="performance-actions"><Button variant="secondary" onClick={() => toggleSavedTrack(track.title)}>{state.savedTracks.includes(track.title) ? 'Saved ✓' : '♡ Save'}</Button><button className="text-button" onClick={() => setToast(`Playing a demo preview of “${track.title}”.`)}>▶ Preview</button></div>
              </article>
            ))}</div>
          </Panel>
          <p className="demo-disclaimer">This profile, follower count, catalogue and preview behavior are sample data for the local prototype. Follows and saves stay in this browser; no real media is uploaded or streamed.</p>
        </>
      );
    }
    if (page === 'Tickets & Events') return (
      <>
        <Panel title="Shows picked for you" eyebrow="FROM ARTISTS YOU FOLLOW">
          {state.events.map((event, index) => <div className="fan-event" key={`${event.name}-${index}`}><div className="event-date"><strong>{event.date.split(' ')[0]}</strong><span>{event.date.split(' ').slice(1).join(' ')}</span></div><div className="event-details"><h3>{event.name}</h3><p>{event.city} · doors 7:30 pm</p><span className="status-chip violet">Superfan presale</span></div><div className="ticket-side"><strong>$24.00</strong><small>all-in · no checkout surprises</small><Button onClick={() => addToCart(`Ticket: ${event.name}`)} disabled={state.ticketClaims.includes(event.name)}>{state.ticketClaims.includes(event.name) ? 'Claimed ✓' : 'Get presale ticket'}</Button></div></div>)}
        </Panel>
        <Panel title="Your fan-first protections" eyebrow="TRUST AT THE DOOR"><div className="feature-grid"><div><span>✓</span><strong>Named to you</strong><p>Digital demo ticket shows the attendee, not a resale listing.</p></div><div><span>✓</span><strong>Face-value resale</strong><p>If plans change, a fan can return tickets to a fair-price queue.</p></div><div><span>✓</span><strong>One fan wallet</strong><p>Tickets, memberships and store orders live together.</p></div><div><span>✓</span><strong>Presale access</strong><p>Supporter tiers unlock early access when an artist enables it.</p></div></div></Panel>
      </>
    );
    if (page === 'Subscription') return (
      <>
        <Panel title="Support the music you love" eyebrow="MEMBERSHIP · CANCEL ANYTIME">
          <div className="tier-grid">{[['Supporter', '$4', 'Early listening · supporter badge'], ['Insider', '$9', 'Exclusive drops · 10% store discount'], ['Inner Circle', '$18', 'Presale access · private listening room']].map(([tier, price, perks], index) => <article className={`tier-card ${index === 2 ? 'featured' : ''}`} key={tier}><span className="tier-label">{index === 0 ? 'A LITTLE CLOSER' : index === 1 ? 'MOST LOVED' : 'FRONT ROW'}</span><h3>{tier}</h3><strong className="tier-price">{price}<small>/ month</small></strong><p>{perks}</p><ul><li>Directly supports Aanya</li><li>Unlocks with one demo wallet</li><li>Pause or cancel any time</li></ul><Button variant={state.subscription === tier ? 'quiet' : 'primary'} onClick={() => addToCart(`Membership: ${tier}`)}>{state.subscription === tier ? 'Your current tier' : `Choose ${tier}`}</Button></article>)}</div>
        </Panel>
        <Panel title="Membership checkout" eyebrow="CLEAR PRICE · NO SURPRISES">
          {state.subscription && <p className="active-membership">You're currently supporting Aanya as an <strong>{state.subscription}</strong>.</p>}
          {state.cart.length ? <div className="cart-total"><span>{state.cart.join(' · ')}</span><strong>{money(cartTotal)}</strong><Button onClick={checkout}>Complete demo checkout</Button></div> : <p className="muted-copy">Choose a tier to add it to your unified cart. Checkout is simulated and no payment details are collected.</p>}
        </Panel>
      </>
    );
    if (page === 'Shop') return (
      <>
        <Panel title="A drop from the artists you follow" eyebrow="MERCH THAT MEANS SOMETHING">
          <div className="product-grid">{state.products.map((product, index) => <article className="product-card" key={`${product.name}-${index}`}><div className={`product-art art-${index % 3}`}><span>{index === 0 ? '◉' : index === 1 ? '✳' : '♫'}</span><small>{product.kind}</small></div><div className="product-info"><div><h3>{product.name}</h3><span>{product.stock}</span></div><div className="product-buy"><strong>{money(product.price)}</strong><Button variant="secondary" onClick={() => addToCart(product.name)}>Add</Button></div></div></article>)}</div>
        </Panel>
        <Panel title="Your unified cart" eyebrow="MUSIC · MERCH · TICKETS · MEMBERSHIPS">{state.cart.length ? <><div className="cart-list">{state.cart.map((item, index) => <div key={`${item}-${index}`}><span>{item}</span><button className="text-button" onClick={() => updateState((current) => ({ ...current, cart: current.cart.filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button></div>)}</div><div className="cart-total"><span>Transparent all-in total</span><strong>{money(cartTotal)}</strong><Button onClick={checkout}>Pay in demo checkout</Button></div></> : <p className="muted-copy">Your cart is empty. Shop drops from artists you follow, or add a ticket or membership.</p>}</Panel>
      </>
    );
    return <EmptyState title="Your fan home" description="Discover an artist, follow their journey, and support only when it feels right." />;
  };

  const renderEventBooker = () => {
    if (page === 'Browse Orchestras') return (
      <>
        <Panel title="Book live music for your celebration" eyebrow="FAMILY FUNCTIONS · CULTURAL EVENTS">
          <div className="orchestra-profile-summary">
            <div><span className="verified-badge">♪ Folk · Melody · Cinema songs</span><h3>Swaranjali Orchestra</h3><p>Live orchestra for weddings, receptions, birthdays and family celebrations. Chennai-based · available for selected South India travel.</p></div>
            <div className="orchestra-profile-facts"><span>Ensemble <strong>8–12 artists</strong></span><span>Set options <strong>1–4 hours</strong></span><span>Languages <strong>Tamil · Telugu · Hindi</strong></span></div>
          </div>
          <div className="booking-profile-actions"><div><strong>Planning a function?</strong><small>Send the date, venue, audience size and music preferences. The orchestra will respond with availability and a quote.</small></div><Button onClick={createOrchestraEnquiry}>Request a booking</Button></div>
        </Panel>
        <Panel title="Watch performance samples" eyebrow="LISTEN BEFORE YOU ENQUIRE">
          {localVideos.length ? <div className="performance-video-grid">{localVideos.map((video) => <article className="performance-video-card" key={video.id}><video controls preload="metadata" src={video.previewUrl} aria-label={`${video.genre} performance: ${video.title}`} /><div><span className="status-chip violet">{video.genre}</span><strong>{video.title}</strong><small>Sample video · available in this browser session</small></div></article>)}</div> : <EmptyState title="Performance videos will appear here" description="The orchestra can add folk, melody and cinema-song samples in its Artist → Brand & EPK workspace. Videos added in that session preview locally only." />}
        </Panel>
        <Panel title="How booking works" eyebrow="NO PAYMENT UNTIL TERMS ARE AGREED">
          <div className="plan-steps">{[['01', 'Send enquiry', 'Tell us about your function, date, location and music preferences'], ['02', 'Check availability', 'The orchestra reviews the date and event requirements'], ['03', 'Receive a quote', 'Get a package, duration and transparent price'], ['04', 'Confirm together', 'Accept the quote; contract and payment are handled separately for now']].map(([num, title, description]) => <div key={num}><span>{num}</span><strong>{title}</strong><p>{description}</p></div>)}</div>
          <p className="panel-footnote">Prototype workflow only. An enquiry is not a reservation or contract.</p>
        </Panel>
      </>
    );
    if (page === 'My Enquiries') return (
      <Panel title="Your orchestra enquiries" eyebrow="REQUEST → QUOTE → ACCEPTANCE">
        {state.bookingRequests.length ? <div className="booking-request-list">{state.bookingRequests.map((request) => (
          <article className="booking-request-card" key={request.id}>
            <div className="booking-request-heading"><div><span className="panel-eyebrow">{request.eventType.toUpperCase()} · {new Date(`${request.eventDate}T12:00:00`).toLocaleDateString()}</span><h3>Swaranjali Orchestra · {request.city}</h3></div><span className={`status-chip ${request.status === 'Confirmed' ? 'green' : request.status === 'Declined' ? 'red' : request.status === 'Quote sent' ? 'violet' : 'amber'}`}>{request.status}</span></div>
            <p className="booking-notes">{request.guestCount} guests · {request.duration} · {request.musicPreference}<small>Request sent {new Date(request.createdAt).toLocaleString()}</small></p>
            {request.status === 'Quote sent' && <><p className="quote-summary"><strong>Quote: ₹{request.quoteAmount?.toLocaleString('en-IN')}</strong> · {request.quoteIncludes}</p><div className="booking-actions"><Button onClick={() => updateState((current) => ({ ...current, bookingRequests: current.bookingRequests.map((item) => item.id === request.id ? { ...item, status: 'Confirmed' } : item) }))}>Accept quote</Button><Button variant="quiet" onClick={() => setToast('You can contact the orchestra to discuss this quote. Messaging is not connected yet.')}>Ask a question</Button></div><p className="panel-footnote">Accepting marks the demo request as confirmed only; it does not reserve a real date or take payment.</p></>}
            {request.status === 'Enquiry received' && <p className="panel-footnote">Waiting for the orchestra to check availability and send a quote.</p>}
            {request.status === 'Confirmed' && <p className="panel-footnote">Demo confirmation recorded. Contract, calendar reservation and payment are not connected.</p>}
            {request.status === 'Declined' && <p className="panel-footnote">The orchestra declined this enquiry. No payment was made.</p>}
          </article>
        ))}</div> : <EmptyState title="No enquiries sent yet" description="Browse the orchestra profile and send an enquiry for your family function." action={<Button onClick={() => navigate('Browse Orchestras')}>Browse orchestra</Button>} />}
      </Panel>
    );
    return <EmptyState title="Event booker" description="Browse an orchestra and request live music for your family function." />;
  };

  const renderDirector = () => {
    if (page === 'AI Studio') return <MusicStudio />;
    if (page === 'Projects') return <Panel title="Your creative workspaces" eyebrow="MUSIC DIRECTOR / COMPOSER" action={<Button onClick={createProject}>＋ Start a project</Button>}><div className="table-scroll"><table><thead><tr><th>Project</th><th>Artist</th><th>Workspace</th><th>Revenue split</th><th /></tr></thead><tbody>{state.projects.map((project, index) => <tr key={`${project.name}-${index}`}><td><strong>{project.name}</strong><small>Brief · stems · versions · comments</small></td><td>{project.artist}</td><td><span className="status-chip violet">{project.status}</span></td><td>{project.split}</td><td><button className="text-button" onClick={() => setToast('Opening the versioned demo workspace.')}>Open project</button></td></tr>)}</tbody></table></div></Panel>;
    if (page === 'Split Agreements') return <><Panel title="Agreements awaiting your review" eyebrow="CREDIT AND FAIR PAY"><div className="split-agreement"><div><span className="panel-eyebrow">PAPER MOONS (DELUXE) · VERSION 3</span><h3>Proposed contributor split</h3><p>Review the percentage and contributor credit before release approval.</p></div><span className="status-chip amber">Awaiting your approval</span></div><div className="split-list">{[['Aanya Rao · Artist', '40%'], ['Rishi Menon · Producer', '30%'], ['Mira Das · Composer', '20%'], ['Session players', '10%']].map(([name, pct]) => <div key={name}><span>{name}</span><strong>{pct}</strong></div>)}</div><div className="ledger-footer"><span>Total allocation <strong>100%</strong></span><Button onClick={() => setToast('Demo approval recorded. E-signature and legal enforcement are not connected.')}>Approve demo split</Button></div></Panel><Panel title="How your credit travels" eyebrow="CAPTURE ONCE · APPLY AUTOMATICALLY"><div className="feature-grid"><div><span>01</span><strong>Agree once</strong><p>Versioned split agreement records contributors and percentages.</p></div><div><span>02</span><strong>Rights cleared</strong><p>Samples, features and session work have a clear status.</p></div><div><span>03</span><strong>Release ready</strong><p>Approved credits attach to the published catalog metadata.</p></div><div><span>04</span><strong>Paid fairly</strong><p>Each ledger posting computes contributor shares transparently.</p></div></div></Panel></>;
    if (page === 'Rights & Credits') return <Panel title="Clearances & credits" eyebrow="RELEASE READINESS"><div className="check-list"><p><span className="check-ok">✓</span> Paper Moons — composition credits confirmed</p><p><span className="check-ok">✓</span> Session musicians — contributor splits attached</p><p><span className="check-pending">◷</span> Monsoon Sessions — sample clearance requested</p></div><Button onClick={() => setToast('Clearance request added to the demo project activity.')}>＋ Add clearance record</Button></Panel>;
    return <EmptyState title="Creative workspace" description="Manage projects, splits, rights and credits from one place." />;
  };

  const renderOrganizer = () => {
    if (page === 'Overview' || page === 'Plan an Event') return (
      <>
        <div className="metric-grid four"><Metric label="Upcoming events" value={String(state.events.length)} change="Across 2 cities" /><Metric label="Tickets sold" value="394" change="+14% this week" /><Metric label="Presale claims" value="68%" note="Verified superfans" /><Metric label="Settlement ready" value="$8,420" note="Held until event completion" /></div>
        <Panel title="Plan the next room-filling night" eyebrow="DEMAND-LED EVENT SETUP" action={<Button onClick={createEvent}>＋ Create event</Button>}>
          <div className="plan-steps">{[['01', 'Plan', 'Choose event type, city, date and budget'], ['02', 'Secure venue', 'Find a room; request a time-boxed hold'], ['03', 'Set ticket tiers', 'Reserve a verified superfan allocation'], ['04', 'Run & settle', 'Scan named tickets; reconcile payout']].map(([num, name, desc]) => <div key={num}><span>{num}</span><strong>{name}</strong><p>{desc}</p></div>)}</div>
        </Panel>
        <Panel title="Your events" eyebrow="SELL TO REAL FANS"><div className="table-scroll"><table><thead><tr><th>Event</th><th>City & date</th><th>Capacity</th><th>Sell-through</th><th>Status</th></tr></thead><tbody>{state.events.map((event, index) => <tr key={`${event.name}-${index}`}><td><strong>{event.name}</strong></td><td>{event.city} · {event.date}</td><td>{event.capacity}</td><td>{Math.round(event.sold / Math.max(event.capacity, 1) * 100)}%</td><td><span className="status-chip violet">{event.status}</span></td></tr>)}</tbody></table></div></Panel>
      </>
    );
    if (page === 'Venue Marketplace') return <Panel title="Right-fit venues" eyebrow="DATE HOLD · CONTRACT · DEPOSIT · SETTLEMENT"><div className="venue-grid">{venueList.map((venue) => <article className="venue-card" key={venue.name}><div className="venue-art"><span>⌂</span><small>{venue.tag}</small></div><div className="venue-info"><h3>{venue.name}</h3><p>{venue.city} · {venue.capacity} capacity</p><div><strong>{venue.rate}</strong><small> indicative venue hire</small></div><Button variant="secondary" onClick={() => createBooking(venue.name)}>Request hold</Button></div></article>)}</div></Panel>;
    if (page === 'Ticketing & Presale') return <><Panel title="Presale & general on-sale" eyebrow="ALL-IN PRICE · HELD SUPERFAN ALLOCATION"><div className="ticket-tier-list">{[['Inner Circle presale', '68 / 90 held', '$24.00', 'Available to verified superfans'], ['Insider presale', 'Opens 12 Jun', '$24.00', 'Time-boxed early access'], ['General admission', 'On sale 14 Jun', '$24.00', 'Same transparent all-in price']].map(([name, inventory, price, note]) => <div key={name}><div><strong>{name}</strong><small>{note}</small></div><span>{inventory}</span><strong>{price}</strong><button className="text-button" onClick={() => setToast(`${name}: demo allocation updated.`)}>Manage</button></div>)}</div></Panel><Panel title="Ticket integrity" eyebrow="ANTI-SCALPING CONTROLS"><div className="feature-grid"><div><strong>Named tickets</strong><p>Attendee identity attached to demo ticket.</p></div><div><strong>Transfer limit</strong><p>Transfers are limited and traceable.</p></div><div><strong>Face-value resale</strong><p>Resales return through a fair-price queue.</p></div><div><strong>Presale allocation</strong><p>Verified top fans get the first claim window.</p></div></div></Panel></>;
    if (page === 'Settlement') return <Panel title="Event settlement" eyebrow="ESCROW HELD UNTIL COMPLETION"><div className="settlement-card"><span className="settlement-icon">$</span><div><span className="panel-eyebrow">THE PAPER MOONS TOUR · CHENNAI</span><h3>$8,420.00</h3><p>Settlement estimate · artist, venue and platform shares itemised</p></div><span className="status-chip amber">Held · event pending</span></div><div className="split-list">{[['Artist share', '$6,820.20'], ['Venue share', '$1,179.80'], ['Platform ticket fee', '$420.00']].map(([name, amount]) => <div key={name}><span>{name}</span><strong>{amount}</strong></div>)}</div><Button onClick={() => setToast('Demo settlement marked ready. No funds were transferred.')}>Mark event completed (demo)</Button></Panel>;
    return <EmptyState title="Event organiser workspace" description="Plan events, book venues, reach real fans and reconcile a transparent settlement." />;
  };

  const renderVenue = () => {
    if (page === 'Overview') return <><div className="metric-grid four"><Metric label="Available dates" value="12" change="Next 90 days" /><Metric label="Booking enquiries" value={String(state.bookings.length + 4)} change="+2 this week" /><Metric label="Escrow protected" value="$3,600" note="Upcoming events" /><Metric label="Venue rating" value="4.9 / 5" change="From 38 events" /></div><Panel title="Your venue activity" eyebrow="VENUE OPERATOR"><div className="table-scroll"><table><thead><tr><th>Request</th><th>Date</th><th>Type</th><th>Status</th><th /></tr></thead><tbody>{state.bookings.map((booking, index) => <tr key={`${booking.venue}-${index}`}><td><strong>{booking.venue}</strong><small>Artist booking request</small></td><td>{booking.date}</td><td>Live event</td><td><span className="status-chip amber">{booking.status}</span></td><td><Button variant="secondary" onClick={() => updateBooking(index)}>Advance booking</Button></td></tr>)}</tbody></table></div></Panel></>;
    if (page === 'Venue Listing') return <><Panel title="Your venue profile" eyebrow="SEARCHABLE LISTING"><div className="content-grid two"><div className="venue-profile"><span className="venue-profile-art">⌂</span><div><span className="verified-badge">✓ Venue verified</span><h3>The Foundry Hall</h3><p>Chennai, Tamil Nadu · 420 standing / 260 seated</p><span className="status-chip green">Available for bookings</span></div></div><div className="venue-facts">{[['Rate card', '$1,800 / night'], ['Backline', 'Full band setup'], ['Accessibility', 'Step-free entry'], ['Cancellation', 'Standard 30-day terms']].map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}</div></div><div className="ledger-footer"><span>Venue media, calendar and technical rider</span><Button variant="secondary" onClick={() => setToast('Venue listing edit form opened in demo mode.')}>Edit listing</Button></div></Panel></>;
    if (page === 'Booking Requests' || page === 'Calendar & Escrow') return <><Panel title="Booking requests" eyebrow="TIME-BOXED HOLDS PREVENT DOUBLE-BOOKING"><div className="table-scroll"><table><thead><tr><th>Artist / organiser</th><th>Requested date</th><th>Event type</th><th>Request state</th><th>Action</th></tr></thead><tbody>{state.bookings.map((booking, index) => <tr key={`${booking.venue}-${index}`}><td><strong>{booking.venue}</strong><small>Requested by Aanya Rao team</small></td><td>{booking.date}</td><td>Live performance</td><td><span className="status-chip amber">{booking.status}</span></td><td><Button variant="secondary" onClick={() => updateBooking(index)}>Advance flow</Button></td></tr>)}</tbody></table></div></Panel><Panel title="Booking lifecycle" eyebrow="ENQUIRY → HOLD → CONTRACT → ESCROW → SETTLEMENT"><div className="plan-steps">{[['01', 'Enquiry', 'Review fit and requested date'], ['02', 'Place hold', 'Temporarily reserve an available date'], ['03', 'Agree terms', 'Use a standard contract and cancellation terms'], ['04', 'Secure deposit', 'Deposit remains in escrow until conditions are met']].map(([num, title, description]) => <div key={num}><span>{num}</span><strong>{title}</strong><p>{description}</p></div>)}</div><p className="panel-footnote">Calendar locking, signatures and escrow payments are simulated for this prototype.</p></Panel></>;
    if (page === 'Reputation') return <Panel title="Reputation & operations" eyebrow="TWO-WAY ACCOUNTABILITY"><div className="metric-grid three"><Metric label="Artist rating" value="4.9 / 5" note="Verified post-event reviews" /><Metric label="On-time settlement" value="100%" note="Across completed demo events" /><Metric label="Cancellation rate" value="2.1%" note="Last 12 months" /></div><Button variant="secondary" onClick={() => setToast('Venue review history is demo content.')}>View review history</Button></Panel>;
    return <EmptyState title="Venue workspace" description="Manage your venue listing, calendar, booking requests and protected settlement." />;
  };

  const renderBrand = () => {
    if (page === 'Overview' || page === 'Campaign Briefs') return <><div className="metric-grid four"><Metric label="Open briefs" value={String(briefs.length)} change="2 matched to your goals" /><Metric label="Artist opt-ins" value="14" change="+4 this week" /><Metric label="Campaign reach" value="284K" note="Aggregate audience estimate" /><Metric label="Measured ROI" value="3.8×" change="Across completed campaigns" /></div><Panel title="Campaign briefs" eyebrow="AUTHENTIC MATCHES · OPT-IN ONLY" action={<Button onClick={createBrief}>＋ New brief</Button>}><div className="brief-list">{briefs.map((brief, index) => <article className="brief-card" key={`${brief.brand}-${index}`}><div className="brief-icon">◎</div><div className="brief-copy"><span>{brief.brand} · {brief.fit}</span><h3>{brief.title}</h3><p>Budget {brief.budget} · Aggregate audience proof · Artist opt-in required</p></div><Button variant="secondary" onClick={() => setToast(`Brief opened: ${brief.title}. Individual fan data is never exposed.`)}>View brief</Button></article>)}</div></Panel></>;
    if (page === 'Matched Artists') return <Panel title="Matched to your brief" eyebrow="PRIVACY-SAFE AUDIENCE INSIGHTS"><div className="artist-list">{artists.map((artist) => <div className="artist-row" key={artist.id}><span className="artist-avatar">{artist.image}</span><div><strong>{artist.name}</strong><small>{artist.genre} · {artist.country} · Verified</small></div><span className="artist-listen">Audience fit <b>{artist.match}</b></span><span className="status-chip green">Aggregate verified</span><Button variant="secondary" onClick={() => setToast(`Interest request sent to ${artist.name}. Artist opt-in is required.`)}>Invite to opt in</Button></div>)}</div><p className="privacy-note">Brands see aggregated audience groups only. Artist participation is voluntary; no personal fan identities or contact details are available.</p></Panel>;
    if (page === 'Campaign Results') return <><Panel title="Campaign performance" eyebrow="OUTCOMES, NOT VANITY IMPRESSIONS"><div className="metric-grid four"><Metric label="Verified reach" value="124,800" note="Aggregate unique audience" /><Metric label="Engagement rate" value="8.6%" change="+2.1 pts vs benchmark" /><Metric label="Track visits" value="4,620" note="Attributed campaign links" /><Metric label="Conversion value" value="$18,240" change="3.8× return on spend" /></div><BarChart labels={['Reach', 'Engage', 'Visit', 'Support']} values={[100, 72, 42, 28]} color="pink" /></Panel><Panel title="Deliverables & milestones" eyebrow="MILESTONE-BASED PAYMENT"><div className="check-list"><p><span className="check-ok">✓</span> Sponsored release placement — approved</p><p><span className="check-ok">✓</span> Artist disclosure published — complete</p><p><span className="check-pending">◷</span> Post-campaign results — review pending</p></div><Button onClick={() => setToast('Milestone approved in demo. Escrow and payments are not connected.')}>Approve demo milestone</Button></Panel></>;
    return <EmptyState title="Brand partnership studio" description="Create briefs, find verified audiences and measure disclosed campaigns." />;
  };

  const renderSales = () => {
    if (page === 'Pipeline') return <><div className="metric-grid four"><Metric label="Qualified pipeline" value="$284K" change="+12% this month" /><Metric label="Artists in onboarding" value="18" note="Migration plans active" /><Metric label="First value reached" value="72%" change="First drop or booking" /><Metric label="At-risk accounts" value="4" note="Follow-up recommended" /></div><Panel title="Migration-led pipeline" eyebrow="CONSULTATIVE · CONSENT-BASED"><div className="table-scroll"><table><thead><tr><th>Prospect</th><th>Type</th><th>Opportunity</th><th>Stage</th><th>Next step</th></tr></thead><tbody>{[['Kaveri Collective', 'Artist', '$18K annual', 'Qualified', 'Schedule demo'], ['Blue Room Group', 'Venue', '$24K annual', 'Discovery', 'Share booking workflow'], ['Sonder Audio', 'Brand', '$8K campaign', 'Matched', 'Invite to brief']].map(([name, type, value, stage, next]) => <tr key={name}><td><strong>{name}</strong><small>Consent recorded · last contact 2d ago</small></td><td>{type}</td><td>{value}</td><td><span className="status-chip violet">{stage}</span></td><td><button className="text-button" onClick={() => setToast(`${next} added to the demo CRM activity.`)}>{next} ↗</button></td></tr>)}</tbody></table></div></Panel></>;
    if (page === 'Qualify & Pitch') return <><Panel title="Artist value conversation" eyebrow="KEEP REACH · DIVERSIFY INCOME"><div className="content-grid two"><div className="value-compare"><span className="panel-eyebrow">FRAGMENTED STACK TODAY</span><strong>6–10 tools</strong><p>Separate distributor, fan club, store, ticketing, merch and analytics.</p><div className="tool-pills"><span>DSP</span><span>Membership</span><span>Store</span><span>Ticketing</span><span>Analytics</span></div></div><div className="value-compare highlighted"><span className="panel-eyebrow">SOFTWAVE · ONE FAN GRAPH</span><strong>One relationship</strong><p>Keep external reach while memberships, merch, live and ledger work together.</p><div className="tool-pills"><span>Music</span><span>Fans</span><span>Wallet</span><span>Ledger</span></div></div></div><div className="notice-strip"><span>↗</span><div><strong>Never pitch an all-or-nothing switch.</strong><small>Explain fees clearly, respect prospect consent and show an incremental migration plan.</small></div><Button variant="secondary" onClick={() => navigate('Migration Plans')}>Build migration plan</Button></div></Panel></>;
    if (page === 'Migration Plans') return <Panel title="White-glove migration plan" eyebrow="FIRST SESSION TO FIRST VALUE"><div className="check-list">{[['Profile & verification', 'Scaffold artist EPK; verify identity'], ['Catalogue import', 'Map metadata, credits, rights & DSP links'], ['Fan graph seed', 'Import only consented contact and follow data'], ['Income activation', 'Configure tiers, store, live, booking and brand'], ['First activation', 'Schedule first direct drop or booking']].map(([title, detail], index) => <p key={title}><span className="check-pending">{String(index + 1).padStart(2, '0')}</span><span><strong>{title}</strong><small>{detail}</small></span><button className="text-button" onClick={() => setToast(`${title} marked complete in the demo plan.`)}>Mark done</button></p>)}</div></Panel>;
    if (page === 'Activation') return <><Panel title="Time to first value" eyebrow="ACTIVATION MILESTONES"><div className="plan-steps">{[['01', 'First release', 'Catalog imported and rights cleared'], ['02', 'First supporter', 'Fan invited to a paid membership tier'], ['03', 'First order', 'Merch or digital bundle checked out'], ['04', 'First booking', 'Venue request or show confirmed']].map(([num, name, detail]) => <div key={num}><span>{num}</span><strong>{name}</strong><p>{detail}</p><button className="text-button" onClick={() => setToast(`${name} milestone recorded in this demo.`)}>Record milestone</button></div>)}</div></Panel><Panel title="Expansion & retention signals" eyebrow="HEALTH SCORE"><div className="recommendations"><div className="recommendation"><span className="rec-icon amber">!</span><div><strong>Four artists have no upcoming release</strong><p>Offer a catalog planning review before churn risk rises.</p></div><Button variant="secondary" onClick={() => setToast('Follow-up task added to the demo CRM.')}>Create follow-up</Button></div></div></Panel></>;
    return <EmptyState title="Sales & business development" description="Grow the platform through respectful, migration-led onboarding and activation." />;
  };

  const renderAdmin = () => {
    if (page === 'Command Center') return <><div className="metric-grid four"><Metric label="Active artists" value="2,481" change="+8.4% month over month" /><Metric label="Registered fans" value="1.82M" change="+12.1%" /><Metric label="Monthly GMV" value="$4.28M" change="+18.6%" /><Metric label="Platform access" value="99.97%" note="30-day availability" /></div><div className="content-grid two"><Panel title="Platform streams & listeners" eyebrow="PLATFORM-WIDE · ALL MARKETS"><BarChart labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} values={[42, 56, 49, 73, 82, 100]} color="pink" /></Panel><Panel title="Revenue by product" eyebrow="SHARE OF GMV"><div className="income-list">{[['Tickets & live', '42%'], ['Subscriptions', '25%'], ['Merch & digital', '21%'], ['Streaming', '12%']].map(([label, pct], index) => <div className="income-row" key={label}><div><span>{label}</span><strong>{pct}</strong></div><i><b style={{ width: `${100 - index * 18}%` }} /></i></div>)}</div></Panel></div><Panel title="System health" eyebrow="TRUST & RELIABILITY"><div className="health-grid">{[['Playback start', '1.4s', 'Within SLO'], ['Checkout p95', '640ms', 'Within SLO'], ['Ledger reconciliation', '100%', 'No drift'], ['Open trust escalations', '3', 'Needs review']].map(([label, value, status]) => <div key={label}><span>{label}</span><strong>{value}</strong><small>{status}</small></div>)}</div></Panel></>;
    if (page === 'Artist Roster') return <><Panel title="Artist directory" eyebrow="ROSTER & VERIFICATION"><div className="table-scroll"><table><thead><tr><th>Artist</th><th>Profession</th><th>Genre / market</th><th>Monthly listeners</th><th>Followers</th><th>Status</th></tr></thead><tbody>{artists.map((artist, index) => <tr key={artist.id}><td><strong>{artist.name}</strong><small>Artist ID · TM-00{index + 41}</small></td><td>{index === 0 ? 'Singer / producer' : index === 1 ? 'Band' : 'Collective'}</td><td>{artist.genre} · {artist.country}</td><td>{artist.listeners}</td><td>{['6,840', '4,210', '2,804'][index]}</td><td><span className="status-chip green">Verified · active</span></td></tr>)}</tbody></table></div></Panel><Panel title="Supply activation funnel" eyebrow="LEAD → ONBOARDED"><div className="funnel"><div><span>Qualified leads</span><strong>4,280</strong><i style={{ width: '100%' }} /></div><div><span>In onboarding</span><strong>812</strong><i style={{ width: '72%' }} /></div><div><span>Catalog live</span><strong>2,481</strong><i style={{ width: '62%' }} /></div><div><span>First income event</span><strong>1,924</strong><i style={{ width: '50%' }} /></div></div></Panel></>;
    if (page === 'Revenue & Payouts') return <><div className="metric-grid four"><Metric label="Platform GMV" value="$4.28M" change="June · all markets" /><Metric label="Artist payout pool" value="$3.62M" note="All streams" /><Metric label="Payouts pending" value="$184K" note="Across 326 artists" /><Metric label="Ledger drift" value="$0.00" change="Reconciled" /></div><Panel title="Revenue & settlement queue" eyebrow="FINANCE · RESTRICTED"><div className="table-scroll"><table><thead><tr><th>Batch</th><th>Artists</th><th>Amount</th><th>Rail</th><th>Status</th></tr></thead><tbody>{[['June subscription pool', '1,482', '$284,120', 'Regional payout', 'Reconciled'], ['Event settlements', '84', '$128,400', 'Escrow release', 'Review'], ['Merch disbursements', '620', '$96,240', 'Connected provider', 'Queued']].map(([batch, count, amount, rail, status]) => <tr key={batch}><td><strong>{batch}</strong></td><td>{count}</td><td>{amount}</td><td>{rail}</td><td><span className={`status-chip ${status === 'Reconciled' ? 'green' : 'amber'}`}>{status}</span></td></tr>)}</tbody></table></div><div className="notice-strip"><span>⌑</span><div><strong>Finance role is restricted to authorised staff.</strong><small>This interface is sample data and does not expose real payout or fan records.</small></div></div></Panel></>;
    if (page === 'Growth & Retention') return <><div className="metric-grid four"><Metric label="Registered users" value="1.82M" change="+12.1% month over month" /><Metric label="Paid subscribers" value="218K" change="11.9% conversion" /><Metric label="DAU / MAU" value="34.2%" note="Platform stickiness" /><Metric label="30-day churn" value="4.8%" change="-0.6 pts" /></div><div className="content-grid two"><Panel title="Net new users" eyebrow="NEW VS. CHURNED"><BarChart labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']} values={[46, 60, 53, 78, 70, 92]} color="green" /></Panel><Panel title="Why fans leave" eyebrow="SELF-REPORTED"><div className="country-list">{[['Could not find my artists', '32%'], ['Membership value', '24%'], ['Payment friction', '19%'], ['Too many notifications', '14%'], ['Other', '11%']].map(([reason, pct], index) => <div className="country-row" key={reason}><span className="country-rank">0{index + 1}</span><span>{reason}</span><strong>{pct}</strong></div>)}</div></Panel></div></>;
    if (page === 'Trust & Safety') return <><div className="metric-grid four"><Metric label="Open escalations" value="3" note="2 rights · 1 booking" /><Metric label="Rights reviews" value="12" note="Within 24h SLA" /><Metric label="Abuse signals" value="8" change="3 auto-contained" /><Metric label="Consent requests" value="4" note="1 approaching due date" /></div><Panel title="Trust & safety queue" eyebrow="RIGHTS · PRIVACY · ANTI-ABUSE"><div className="table-scroll"><table><thead><tr><th>Case</th><th>Category</th><th>Risk</th><th>Age</th><th>Next step</th></tr></thead><tbody>{[['TM-4821 · Catalog review', 'Rights match dispute', 'Medium', '2h', 'Review fingerprint'], ['TM-4818 · Ticket velocity', 'Possible resale abuse', 'High', '38m', 'Hold transfer queue'], ['TM-4807 · Data request', 'Fan export / deletion', 'Medium', '1d', 'Verify requester']].map(([id, category, risk, age, action]) => <tr key={id}><td><strong>{id}</strong></td><td>{category}</td><td><span className={`status-chip ${risk === 'High' ? 'red' : 'amber'}`}>{risk}</span></td><td>{age}</td><td><button className="text-button" onClick={() => setToast(`${action} opened in demo operations.`)}>{action} →</button></td></tr>)}</tbody></table></div><p className="panel-footnote">Admin operations are demo data. Do not treat this as a live moderation, rights or compliance console.</p></Panel></>;
    if (page === 'Roles & Permissions') return <><Panel title="Feature access matrix" eyebrow="ROLE-BASED ACCESS · LEAST PRIVILEGE"><div className="table-scroll"><table><thead><tr><th>Surface / data</th><th>Admin</th><th>Artist</th><th>Fan</th><th>Brand / Venue</th></tr></thead><tbody>{[['Platform-wide GMV', 'Full access', 'Own earnings only', 'No access', 'Own campaigns only'], ['Fan identities', 'Restricted ops', 'Consent-based export', 'Own account only', 'No access'], ['Audience analytics', 'All aggregates', 'Own cohorts ≥25', 'Own listening story', 'Aggregate only'], ['Ledger & payouts', 'Finance ops', 'Own ledger', 'No access', 'Own settlement'], ['Trust & safety', 'Assigned cases', 'Own cases', 'Report issue', 'Own cases']].map((row) => <tr key={row[0]}>{row.map((cell, index) => <td key={`${row[0]}-${index}`}>{index === 0 ? <strong>{cell}</strong> : cell}</td>)}</tr>)}</tbody></table></div></Panel><div className="privacy-callout"><span className="privacy-lock">⌑</span><div><strong>Production authorisation belongs on the server.</strong><p>This persona selector is only a prototype switcher. Row-level and column-level access controls must be enforced by authenticated APIs, not by hiding interface elements.</p></div></div></>;
    return <EmptyState title="Platform operations" description="Monitor the marketplace, payouts, rights, privacy and system health." />;
  };

  const getRender = () => {
    if (persona === 'Artist') return renderArtist();
    if (persona === 'Fan') return renderFan();
    if (persona === 'Event Booker') return renderEventBooker();
    if (persona === 'Music Director') return renderDirector();
    if (persona === 'Event Organiser') return renderOrganizer();
    if (persona === 'Venue') return renderVenue();
    if (persona === 'Brand') return renderBrand();
    if (persona === 'Sales / BD') return renderSales();
    return renderAdmin();
  };

  const pageEyebrows: Record<Persona, string> = {
    Artist: 'ARTIST STUDIO',
    Fan: 'YOUR MUSIC',
    'Event Booker': 'FAMILY EVENT BOOKINGS',
    'Music Director': 'CREATIVE WORKSPACE',
    'Event Organiser': 'EVENT OPERATIONS',
    Venue: 'VENUE PARTNER',
    Brand: 'BRAND PARTNERSHIPS',
    'Sales / BD': 'GROWTH & ONBOARDING',
    Admin: 'PLATFORM OPERATIONS',
  };

  return (
    <div className="platform-shell">
      <aside className="sidebar">
        <a className="platform-brand" href="#" onClick={(event) => { event.preventDefault(); switchPersona('Artist'); }} aria-label="Softwave home">
          <span className="platform-brand-mark"><i /><i /><i /></span><span>Softwave</span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <label className="persona-select-label" htmlFor="persona-switcher">View as</label>
        <select id="persona-switcher" className="persona-select" value={persona} onChange={(event) => switchPersona(event.target.value as Persona)}>
          {personas.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <div className="side-nav-label">{pageEyebrows[persona]}</div>
        <nav className="side-nav" aria-label={`${persona} navigation`}>
          {navByPersona[persona].map((item, index) => (
            <button type="button" className={page === item ? 'selected' : ''} key={item} onClick={() => navigate(item)}>
              <Icon>{(['◈', '♫', '♡', '◎', '▧', '◷', '⌂', '✳', '☷', '✦'][index % 10])}</Icon><span>{item}</span>
              {item === 'Store' && state.cart.length > 0 && <em>{state.cart.length}</em>}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-trust"><span>⌑</span><div><strong>Artist-first by design</strong><small>One fan graph · one ledger</small></div></div>
        <div className="sidebar-user"><span className="user-avatar">{persona === 'Fan' ? 'JD' : persona === 'Event Booker' ? 'RK' : persona === 'Admin' ? 'PM' : 'AR'}</span><div><strong>{persona === 'Fan' ? 'Jordan Davis' : persona === 'Event Booker' ? 'Ravi Kumar' : persona === 'Admin' ? 'Priya Menon' : 'Aanya Rao'}</strong><small>{persona} · Demo session</small></div><button aria-label="Profile options" onClick={() => setToast('Profile settings are not connected in this prototype.')}>···</button></div>
      </aside>

      <div className="platform-main">
        <header className="platform-topbar">
          <div className="breadcrumb"><span>{pageEyebrows[persona]}</span><b>/</b><strong>{page}</strong></div>
          <div className="topbar-right">
            <button className="topbar-help" onClick={() => setAppMode('live')}>Open working app</button>
            <span className="demo-badge" title="Simulated data stored in this browser"><i /> LOCAL DEMO</span>
            {state.cart.length > 0 && <button className="cart-button" onClick={() => setToast(`Demo cart: ${state.cart.length} item(s) · ${money(cartTotal)}.`)} aria-label={`Cart with ${state.cart.length} items`}>Cart <b>{state.cart.length}</b></button>}
            <button className="topbar-help" onClick={() => setToast('Demo data is stored in this browser only. Payments and identity checks are simulated.')}>ⓘ How this demo works</button>
          </div>
        </header>
        <main className="platform-content">
          <div className="page-title-row">
            <div><span className="page-eyebrow">{pageEyebrows[persona]}</span><h1>{page}</h1><p>{persona === 'Artist' ? 'Your music, fans and income—connected in one place.' : persona === 'Fan' ? 'Discover, enjoy and support artists at your own pace.' : persona === 'Event Booker' ? 'Find live music for a wedding, birthday or family celebration.' : `A focused workspace for ${persona.toLowerCase()} tasks and handoffs.`}</p></div>
            {persona === 'Artist' && page === 'Overview' && <Button variant="secondary" onClick={() => navigate('AI Studio')}>✦ Open AI Studio</Button>}
          </div>
          {getRender()}
          <footer className="platform-footer"><span>SOFTWAVE · LOCAL PREVIEW OF GIT RELEASE V0.1</span><span>Sample data only · saved in this browser · no real payments, identity verification or rights checks</span></footer>
        </main>
      </div>

      {toast && <div className="toast-message" role="status"><span>✓</span>{toast}<button aria-label="Dismiss notification" onClick={() => setToast('')}>×</button></div>}

      {modal && (
        <div className="platform-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <form className="platform-modal" onSubmit={saveModal}>
            <button className="platform-modal-close" type="button" onClick={() => setModal(null)} aria-label="Close dialog">×</button>
            <span className="page-eyebrow">SOFTWAVE WORKSPACE</span><h2>{modal.title}</h2><p>{modal.description}</p>
            {modal.fields.map((field) => <label className="form-field" key={field.name}>{field.label}{field.options
              ? <select required={field.required ?? false} name={field.name} value={formValues[field.name] || ''} onChange={(event) => setFormValues((current) => ({ ...current, [field.name]: event.target.value }))}><option value="">Choose an option</option>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select>
              : field.multiline
                ? <textarea required={field.required ?? false} name={field.name} placeholder={field.placeholder} value={formValues[field.name] || ''} onChange={(event) => setFormValues((current) => ({ ...current, [field.name]: event.target.value }))} rows={3} />
                : <input required={field.required ?? false} min={field.min} name={field.name} type={field.type || 'text'} placeholder={field.placeholder} value={formValues[field.name] || ''} onChange={(event) => setFormValues((current) => ({ ...current, [field.name]: event.target.value }))} />}</label>)}
            <div className="modal-actions"><Button variant="quiet" onClick={() => setModal(null)}>Cancel</Button><button className="action-button primary" type="submit">Save demo draft</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
