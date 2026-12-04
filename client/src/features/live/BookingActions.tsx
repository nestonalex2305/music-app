import type { FormEvent } from 'react';
import type { Booking, BookingAction } from './liveApi';

type Props = {
  booking: Booking;
  isCustomer: boolean;
  busy: boolean;
  onAct: (action: BookingAction, note?: string) => void;
};

const OPEN = ['ENQUIRY_RECEIVED', 'MORE_DETAILS_REQUESTED', 'QUOTE_SENT', 'CHANGES_REQUESTED', 'AWAITING_CONFIRMATION'];

export default function BookingActions({ booking, isCustomer, busy, onAct }: Props) {
  const { status } = booking;
  const messageActions: Array<{ action: BookingAction; title: string; label: string; show: boolean }> = [
    { action: 'request-details', title: 'Ask for more details', label: 'What do you need to know?', show: !isCustomer && status === 'ENQUIRY_RECEIVED' },
    { action: 'details', title: 'Send the requested details', label: 'Your reply', show: isCustomer && status === 'MORE_DETAILS_REQUESTED' },
    { action: 'request-changes', title: 'Request quote changes', label: 'What should change?', show: isCustomer && status === 'QUOTE_SENT' },
    { action: 'cancel', title: 'Cancel booking', label: 'Reason for cancelling', show: status === 'CONFIRMED' || (isCustomer && OPEN.includes(status)) },
  ];
  const submit = (event: FormEvent<HTMLFormElement>, action: BookingAction) => {
    event.preventDefault();
    onAct(action, String(new FormData(event.currentTarget).get('note') ?? ''));
  };
  const eventHasStarted = booking.eventDate.slice(0, 10) <= new Date().toISOString().slice(0, 10);

  return (
    <>
      {messageActions.filter((item) => item.show).map((item) => (
        <details className="live-editor" key={item.action}>
          <summary>{item.title}</summary>
          <form className="live-form" onSubmit={(event) => submit(event, item.action)}>
            <label>{item.label}<textarea name="note" required maxLength={1000} /></label>
            <button className="live-secondary" disabled={busy}>{item.title}</button>
          </form>
        </details>
      ))}
      {!isCustomer && status === 'CONFIRMED' && eventHasStarted && (
        <div className="live-card-actions">
          <button className="live-secondary" type="button" disabled={busy} onClick={() => onAct('complete')}>Mark event completed</button>
        </div>
      )}
    </>
  );
}
