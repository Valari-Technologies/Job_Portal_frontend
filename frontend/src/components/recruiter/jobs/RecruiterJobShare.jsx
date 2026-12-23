import { useState } from 'react';
import { MessageCircle, Briefcase, Link2 } from 'lucide-react';
import { showPrompt } from '../../../utils/dialog';

// Social sharing of a live job, for plans that include it.
export default function RecruiterJobShare({ job, className }) {
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}/candidate/jobs/${job.id}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`We are hiring: ${job.title}\n${url}`)}`;
  const linkedin = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      await showPrompt('Copy this link and share it anywhere.', { title: 'Job link', defaultValue: url, confirmLabel: 'Done' });
    }
  };

  return (
    <>
      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={className}>
        <MessageCircle className="h-3.5 w-3.5" />
        <span>WhatsApp</span>
      </a>
      <a href={linkedin} target="_blank" rel="noopener noreferrer" className={className}>
        <Briefcase className="h-3.5 w-3.5" />
        <span>LinkedIn</span>
      </a>
      <button type="button" onClick={copyLink} className={className} data-keep-open="true">
        <Link2 className="h-3.5 w-3.5" />
        <span>{copied ? 'Copied' : 'Copy link'}</span>
      </button>
    </>
  );
}
