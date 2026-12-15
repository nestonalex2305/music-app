import type { FormEvent } from 'react';
import BookingActions from './BookingActions';
import { liveApi, type Booking } from './liveApi';
import { Empty, formatMoney, PageHead } from './ui';

type Props = {
  /** Which side of the booking this screen shows. */
  asCustomer: boolean;
  bookings: Booking[];
  busy: boolean;
  act: (action: () => Promise<unknown>, notice: string) => void;
};

const formatStatus = (status: string) => status.toLowerCase().replaceAll('_', ' ');
const CLOSED = ['CONFIRMED', 'DECLINED', 'CANCELLED', 'EVENT_COMPLETED'];
const QUOTABLE = ['ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED'];

export default function Bookings({ asCustomer, bookings, busy, act }: Props) {
  const sendQuote = (event: FormEvent<HTMLFormElement>, booking: Booking) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    act(() => liveApi.sendQuote(booking.id, { ...data, amountMinor: Math.round(Number(data.amount) * 100) }), 'Quote revision sent.');
  };

  return (
    <>
      <PageHead title={asCustomer ? 'My bookings' : 'Booking enquiries'}>
        Quote acceptance and final confirmation are separate. No payments are collected.
      </PageHead>
      {!bookings.length && <Empty title="Nothing here yet"><p>{asCustomer ? 'Enquiries you send appear here.' : 'Enquiries for your orchestras appear here.'}</p></Empty>}
      <div className="sw-stack">
        {bookings.map((booking) => (
          <article className="sw-card sw-pad" key={booking.id}>
            <div className="live-managed-heading">
              <div>
                <h3>{booking.eventType} · {booking.orchestraProfile.displayName}</h3>
                <p>{booking.contactName} · {booking.city} · {booking.eventDate.slice(0, 10)} · {booking.guestCount} guests</p>
              </div>
              <span className={`live-status ${booking.status.toLowerCase()}`}>{formatStatus(booking.status)}</span>
            </div>
            <p>Music: {booking.musicPreference || 'Not specified'}{booking.durationMinutes ? ` · ${booking.durationMinutes} minutes` : ''}</p>
            {!asCustomer && <p>Customer contact: {booking.customer.email.endsWith('@deleted.softwave.invalid') ? 'account deleted' : `${booking.customer.email} · ${booking.customerPhone}`}</p>}
            {booking.notes && <p>{booking.notes}</p>}

            {booking.quotes.map((quote) => (
              <div className="live-quote" key={quote.id}>
                <div><strong>Revision {quote.revision} · {formatMoney(quote.amountMinor, quote.currency)}</strong><span className="sw-tag">{formatStatus(quote.status)}</span></div>
                <p>Includes: {quote.inclusions}</p>
                {quote.exclusions && <p>Excludes: {quote.exclusions}</p>}
                {quote.paymentTerms && <p>Indicative payment terms: {quote.paymentTerms}</p>}
                {quote.cancellationTerms && <p>Cancellation terms: {quote.cancellationTerms}</p>}
                {asCustomer && quote.status === 'SENT' && booking.status === 'QUOTE_SENT' && (
                  <button type="button" className="live-primary" disabled={busy} onClick={() => act(() => liveApi.acceptQuote(booking.id, quote.id), 'Quote accepted. The date is not confirmed until the orchestra confirms it.')}>Accept quote</button>
                )}
              </div>
            ))}

            {!asCustomer && QUOTABLE.includes(booking.status) && (
              <details className="live-editor">
                <summary>{booking.quotes.length ? 'Send a revised quote' : 'Send a quote'}</summary>
                <form className="live-form" onSubmit={(event) => sendQuote(event, booking)}>
                  <label>Quote amount (₹)<input name="amount" type="number" min="1" required /></label>
                  <label>Inclusions<textarea name="inclusions" required maxLength={3000} /></label>
                  <label>Exclusions<textarea name="exclusions" maxLength={3000} /></label>
                  <label>Payment terms (indicative only)<textarea name="paymentTerms" maxLength={2000} /></label>
                  <label>Cancellation terms<textarea name="cancellationTerms" maxLength={2000} /></label>
                  <button className="live-primary" disabled={busy}>Send quote</button>
                </form>
              </details>
            )}
            <div className="sw-row">
              {!asCustomer && booking.status === 'AWAITING_CONFIRMATION' && (
                <button type="button" className="live-primary" disabled={busy} onClick={() => act(() => liveApi.confirmBooking(booking.id), 'Booking confirmed and the date is locked. No payment was collected.')}>Confirm date</button>
              )}
              {!asCustomer && !CLOSED.includes(booking.status) && (
                <button type="button" className="live-quiet" disabled={busy} onClick={() => act(() => liveApi.declineBooking(booking.id), 'Enquiry declined.')}>Decline enquiry</button>
              )}
            </div>
            <BookingActions booking={booking} isCustomer={asCustomer} busy={busy} onAct={(action, note) => act(() => liveApi.bookingAction(booking.id, action, note), 'Booking updated.')} />
            <details className="live-history">
              <summary>Booking activity ({booking.history.length})</summary>
              {booking.history.map((entry, index) => (
                <p key={`${entry.createdAt}-${index}`}><strong>{formatStatus(entry.status)}</strong> · {entry.actor.displayName}{entry.note ? ` · ${entry.note}` : ''} · {new Date(entry.createdAt).toLocaleString()}</p>
              ))}
            </details>
          </article>
        ))}
      </div>
    </>
  );
}
