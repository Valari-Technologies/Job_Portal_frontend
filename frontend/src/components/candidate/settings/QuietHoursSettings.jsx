import { useState, useEffect, useRef } from 'react';
import QuietHoursClockCard from './QuietHoursClockCard';
import { fetchJobAlertPrefs, saveJobAlertPrefs } from '../../../services/engagementService';

const toCard = (quiet) => ({ enabled: quiet.enabled, fromTime: quiet.from, toTime: quiet.to });
const SERVER_KEY = { enabled: 'enabled', fromTime: 'from', toTime: 'to' };

// Saved on the server, because the server is what holds back the alerts.
export default function QuietHoursSettings() {
  const [quiet, setQuiet] = useState(null);
  const [error, setError] = useState('');
  // Saves go one after another, so a quick second change cannot overtake the first.
  const queue = useRef(Promise.resolve());

  const load = () => fetchJobAlertPrefs().then((res) => {
    if (res.success) setQuiet(toCard(res.data.quiet_hours));
    else setError(res.message);
  });

  useEffect(() => { load(); }, []);

  const change = (field, value) => {
    if (!quiet) return;
    setError('');
    setQuiet((current) => ({ ...current, [field]: value }));
    queue.current = queue.current.then(async () => {
      const res = await saveJobAlertPrefs({ quiet_hours: { [SERVER_KEY[field]]: value } });
      if (!res.success) {
        await load();   // show what is really saved
        setError(res.message);
      }
    });
  };

  return (
    <div className="lg:col-span-5 flex flex-col gap-2 [&>div]:flex-1">
      <QuietHoursClockCard
        quietHours={quiet || undefined}
        onToggle={() => change('enabled', !quiet?.enabled)}
        onChangeTime={change}
      />
      {error && <p role="alert" className="text-xs font-bold text-rose-700">{error}</p>}
    </div>
  );
}
