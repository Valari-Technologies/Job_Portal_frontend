import { useState } from 'react';
import { CalendarClock, MessageSquare } from 'lucide-react';
import ChatModal from '../../shared/ChatModal';
import { bookSlot } from '../../../services/engagementService';

// Extras under an application card: interview times to pick from, and the chat.
export default function ApplicationEngagement({ application, info, onChanged }) {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [error, setError] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const slots = info?.slots || [];
  const unread = info?.unread || 0;

  const book = async (slot) => {
    if (!window.confirm(`Book your interview on ${slot.date} at ${slot.time}?`)) return;
    setIsBooking(true);
    setError('');
    const res = await bookSlot(slot.id);
    setIsBooking(false);
    if (!res.success) setError(res.message);
    await onChanged({ booked: res.success });
  };

  return (
    <div className="space-y-2">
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
