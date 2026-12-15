// The features listed on softwave-status.html. A separate file, because the site blocks inline scripts.
const STATUS = {
  live: ['Live', 'var(--live)'],
  setup: ['Needs setup or a check', 'var(--setup)'],
  next: ['Planned next', 'var(--next)'],
  later: ['Later ideas', 'var(--later)'],
};
const AREAS = ['Visitors and fans', 'Booking', 'Artists and orchestras', 'Accounts and email', 'Admin and trust', 'Money'];

// area, status, title, what it is, label for the second line, second line, screenshot
const FEATURES = [
  [0,'live','Browse without signing up','Anyone can look around and watch performances.','Try it','Open the home page.','01-home'],
  [0,'live','Pick languages and styles','Visitors choose Tamil, Telugu or Hindi and a style, then watch matching artists.','Try it','Home page, choose an interest.','02-watch-artist'],
  [0,'live','New home page','A welcome banner with quick links to artists and live music, language and style chips, six picked artists, and compact cards for Artists, Events and Fans.','Try it','Open the home page.'],
  [0,'live','Artist and orchestra list','Search by name, city and style.','Try it','Open Artists, or Open Fans.','04-discover-artists'],
  [0,'live','Artist pages','Photo, biography, videos and release track names.','Try it','Click any artist in the list.','03-artist-profile'],
  [0,'live','Follow and save','Follow performers and save tracks to a library.','Try it','Open Fans, then Library.'],

  [1,'live','Find and compare orchestras','Starting price, ensemble size, city and languages, with a side-by-side comparison of 3 to 5.','Try it','Open Events, then Find performers.','07-compare'],
  [1,'live','Booking enquiry','A signed-in customer sends date, city, guest count, music preference and budget.','Good to know','Sample orchestras cannot be booked.','06-orchestra-profile'],
  [1,'live','Quote, accept and confirm','The orchestra sends a quote, the customer accepts, the orchestra confirms the date.','Try it','Customer: My bookings. Orchestra: Enquiries.','11-enquiry-quote-form'],
  [1,'live','Other booking steps','Ask for more details, request changes, decline, cancel and mark the event complete.','Good to know','Each step is recorded in the booking activity.','13-confirmed'],

  [2,'live','Studio dashboard','Followers, new enquiries and what to improve next.','Try it','Open Artists, then My studio.','09-studio'],
  [2,'live','Profiles and content','Manage several profiles, publish them, add videos and releases, block dates.','Try it','Open Artists, then Profiles & content.','10-profiles-content'],
  [2,'live','Upload photos and videos','Owners upload profile and cover photos and performance videos from their own device.','Try it','Open Artists, then Profiles & content.'],

  [3,'live','Accounts and invite code','Sign up with an invite code, sign in, sign out.','Try it','Use Sign in at the top right.','08-sign-up'],
  [3,'setup','Password reset and email confirmation','Links are sent by email. Email is switched on for the live site.','Still needed','Confirm that a real email arrives in an inbox.'],
  [3,'setup','Booking emails','Customers and orchestras are emailed when a booking changes.','Still needed','One real booking between two confirmed email addresses.'],

  [4,'live','Report a page','Visitors report a page or video.','Try it','Use the report option on a profile.'],
  [4,'setup','Admin screen','Review reports, verify performers, hide pages or videos.','Still needed','An administrator account set up on the live site.'],
  [4,'setup','Test data on the live site','A practice orchestra is public and can be booked.','Still needed','Remove it before real users arrive.'],
  [3,'live','Delete my account','People remove their own account and pages. Finished bookings stay without their personal details.','Try it','Sign in, then click your name at the top right.'],
  [4,'setup','Privacy notice','What is collected, why, who sees it and your rights. Linked from the footer, sign-up and enquiry form.','Still needed','The business name, a contact email and a lawyer\'s check.'],
  [4,'next','Terms of use','The rules for customers and performers. Needed before real users.','Waiting for','The business name and a contact email.'],
  [4,'later','Identity checks','Proof that an artist or orchestra is who they say. Today an administrator marks pages verified by hand.','Decide','Which documents to ask for.'],

  [0,'setup','Audio upload and playback','Artists upload MP3 or M4A songs to their releases, add or remove tracks, and fans play them on the artist page.','Still needed','Add the three audio file types to the storage bucket (see the deployment guide).'],
  [3,'later','In-app messages','Customer and orchestra talk inside Softwave.','Today','There is no chat.'],
  [1,'later','One-click Accept enquiry','An orchestra accepts without sending a price quote.','Decide','Whether you want it.'],
  [2,'later','Service packages','Set lengths, equipment and prices an orchestra can list and edit.','Today','Only a starting price is shown.'],
  [0,'later','Recommendations and history','Listening history, suggestions and new-release alerts.','From','The original roadmap.'],
  [0,'later','Events, tickets and merchandise','Event listings, ticket interest and an artist store.','Depends on','Payments.'],
  [2,'later','Industry workspaces','Tools for music directors, venues, event organisers and brands.','Today','Shown only in the Demo, with made-up figures.'],

  [5,'next','Payments and payouts','Customers pay an advance and orchestras receive the money.','Waiting for','A payment gateway account such as Razorpay. Business verification takes time.'],
  [5,'later','Fan support and memberships','Supporter plans and earnings statements for artists.','Depends on','Payments.'],
];

const state = { status: '', area: -1, q: '' };
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

function zoom(name, title) {
  $('zoomed').src = `screenshots/${name}.jpg`;
  $('zoomed').alt = title;
  $('zoom').showModal();
}

function card([, status, title, what, label, extra, shot]) {
  const body = el('div', { className: 'body' }, el('p', { textContent: what }), el('dl', {}, el('dt', { textContent: label }), el('dd', { textContent: extra })));
  if (shot) {
    const button = el('button', { type: 'button', className: 'shot' }, el('img', { src: `screenshots/${shot}.jpg`, alt: `Screenshot: ${title}`, loading: 'lazy' }));
    button.addEventListener('click', () => zoom(shot, title));
    body.append(button);
  }
  const node = el('details', {}, el('summary', {}, el('strong', { textContent: title }), el('span', { className: 'badge', textContent: STATUS[status][0] })), body);
  node.style.setProperty('--c', STATUS[status][1]);
  return node;
}

function render() {
  const q = state.q.toLowerCase();
  const shown = FEATURES.filter((f) => (!state.status || f[1] === state.status)
    && (state.area < 0 || f[0] === state.area)
    && (f[2] + ' ' + f[3]).toLowerCase().includes(q));
  $('list').replaceChildren(...AREAS.flatMap((name, area) => {
    const rows = shown.filter((f) => f[0] === area);
    return rows.length ? [el('h2', { textContent: name }), ...rows.map(card)] : [];
  }));
  $('empty').hidden = shown.length > 0;
  $('expand').textContent = 'Open all';
  for (const tile of $('tiles').children) tile.setAttribute('aria-pressed', tile.dataset.key === state.status);
  for (const chip of $('areas').children) chip.setAttribute('aria-pressed', Number(chip.dataset.key) === state.area);
}

for (const [key, [label, colour]] of Object.entries(STATUS)) {
  const tile = el('button', { type: 'button', className: 'tile' }, el('b', { textContent: FEATURES.filter((f) => f[1] === key).length }), label);
  tile.dataset.key = key;
  tile.style.setProperty('--c', colour);
  tile.addEventListener('click', () => { state.status = state.status === key ? '' : key; render(); });
  $('tiles').append(tile);
}
['All areas', ...AREAS].forEach((name, index) => {
  const chip = el('button', { type: 'button', className: 'chip', textContent: name });
  chip.dataset.key = index - 1;
  chip.addEventListener('click', () => { state.area = index - 1; render(); });
  $('areas').append(chip);
});
$('search').addEventListener('input', (event) => { state.q = event.target.value; render(); });
$('expand').addEventListener('click', () => {
  const open = $('expand').textContent === 'Open all';
  for (const node of $('list').querySelectorAll('details')) node.open = open;
  $('expand').textContent = open ? 'Close all' : 'Open all';
});
$('zoom').addEventListener('click', () => $('zoom').close());
render();
