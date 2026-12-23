import { useState } from 'react';
import { CalendarClock, MessageSquare, PartyPopper } from 'lucide-react';
import ChatModal from '../../shared/ChatModal';
import { bookSlot, respondToOffer } from '../../../services/engagementService';
import { showConfirm } from '../../../utils/dialog';

const formatDay = (value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

// Extras under an application card: a job offer to answer, interview times to pick from, and the chat.
export default function ApplicationEngagement({ application, info, onChanged }) {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [error, setError] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const offer = info?.offer;
  const slots = info?.slots || [];
  const unread = info?.unread || 0;

  const book = async (slot) => {
    if (!await showConfirm(`Book your interview on ${slot.date} at ${slot.time}?`, { title: 'Book this slot?', confirmLabel: 'Book it' })) return;
    setIsBooking(true);
    setError('');
    const res = await bookSlot(slot.id);
    setIsBooking(false);
    if (!res.success) setError(res.message);
    await onChanged({ booked: res.success });
  };

  const answer = async (action) => {
    if (action === 'accept' && !await showConfirm(`Accept the offer from ${application.companyName}? Your application will be marked as Offer Accepted.`, { title: 'Accept offer?', confirmLabel: 'Accept' })) return;
    setIsBooking(true);
    setError('');
    const res = await respondToOffer(offer.id, action, reason);
    setIsBooking(false);
    if (!res.success) setError(res.message);
    setIsDeclining(false);
    setReason('');
    await onChanged({ booked: true });
  };

  return (
    <div className="space-y-2">
      {offer?.status === 'PENDING' && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-black text-emerald-900">
            <PartyPopper className="h-4 w-4 shrink-0" /> You have a job offer
          </p>
          <div className="text-xs font-semibold text-slate-700 space-y-0.5">
            <p className="font-black text-slate-900">{offer.designation}</p>
            <p>{offer.salary_text}</p>
            <p>Joining on {formatDay(offer.joining_date)}</p>
            {offer.expires_on && <p>Please reply before {formatDay(offer.expires_on)}</p>}
            {offer.note && <p className="text-slate-500">&ldquo;{offer.note}&rdquo;</p>}
          </div>
          {isDeclining ? (
            <div className="space-y-2">
              <textarea
                rows={2}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason (optional)"
                aria-label="Reason for declining"
                className="w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#3B00FF]"
              />
              <p className="text-[11px] font-bold text-rose-700">Declining ends your application for this job.</p>
              <div className="flex gap-2">
                <button type="button" disabled={isBooking} onClick={() => answer('decline')} className="flex-1 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-black hover:bg-rose-700 cursor-pointer disabled:opacity-50">Confirm Decline</button>
                <button type="button" disabled={isBooking} onClick={() => setIsDeclining(false)} className="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-700 cursor-pointer">Back</button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button type="button" disabled={isBooking} onClick={() => answer('accept')} className="flex-1 py-1.5 rounded-lg bg-[#3B00FF] text-white text-xs font-black hover:bg-[#3000E0] cursor-pointer disabled:opacity-50">Accept Offer</button>
              <button type="button" disabled={isBooking} onClick={() => setIsDeclining(true)} className="flex-1 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-black text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50">Decline</button>
            </div>
          )}
        </div>
      )}
      {offer?.status === 'ACCEPTED' && (
        <p className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-black text-emerald-900">
          You accepted the offer: {offer.designation}, joining on {formatDay(offer.joining_date)}.
        </p>
      )}
      {(offer?.status === 'EXPIRED' || offer?.status === 'WITHDRAWN') && (
        <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600">
          {offer.status === 'EXPIRED' ? 'The job offer has expired. Message the recruiter if you are still interested.' : 'The recruiter withdrew the job offer.'}
        </p>
      )}
      {slots.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
          <p className="flex items-center gap-1.5 text-xs font-black text-amber-900">
            <CalendarClock className="h-4 w-4 shrink-0" /> Choose your interview time
          </p>
          <div className="flex flex-wrap gap-2">
            {slots.map((slot) => (
              <button
                key={slot.id}
                type="button"
                disabled={isBooking}
                onClick={() => book(slot)}
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-[11px] font-black text-slate-800 hover:border-[#3B00FF] hover:text-[#3B00FF] cursor-pointer disabled:opacity-50"
              >
                {slot.date}, {slot.time}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="text-[11px] font-bold text-rose-700">{error}</p>}
      <button
        type="button"
        onClick={() => setIsChatOpen(true)}
        className="w-full py-2 rounded-lg bg-white hover:bg-indigo-50 text-[#3B00FF] text-xs font-black border border-slate-200 cursor-pointer flex items-center justify-center gap-1.5"
      >
        <MessageSquare className="h-3.5 w-3.5" />
        <span>Messages</span>
        {unread > 0 && <span className="px-1.5 rounded-full bg-rose-500 text-white text-[10px]">{unread}</span>}
      </button>
      {isChatOpen && (
        <ChatModal
          side="candidate"
          applicationId={application.id}
          title={application.jobTitle}
          subtitle={application.companyName}
          onRead={unread > 0 ? () => onChanged({}) : undefined}
          onClose={() => setIsChatOpen(false)}
        />
      )}
    </div>
  );
}
