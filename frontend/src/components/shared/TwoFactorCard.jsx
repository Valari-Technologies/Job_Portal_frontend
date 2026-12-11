import { useState, useEffect } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { getTwoFactorStatus, startTwoFactorSetup, enableTwoFactor, disableTwoFactor } from '../../services/auth/twoFactorService';

const INPUT = 'w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2';
const BUTTON = 'px-5 py-2.5 rounded-xl text-white text-xs font-extrabold transition-colors cursor-pointer min-h-[44px] disabled:opacity-50';
const SECONDARY = 'px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-extrabold text-slate-700 cursor-pointer min-h-[44px]';
// Each portal has its own accent colour.
const ACCENTS = {
  teal: { icon: 'text-teal-600', input: 'focus:border-teal-500 focus:ring-teal-500/20', button: 'bg-teal-600 hover:bg-teal-700' },
  indigo: { icon: 'text-[#3B00FF]', input: 'focus:border-[#3B00FF] focus:ring-[#3B00FF]/20', button: 'bg-[#3B00FF] hover:bg-[#3000D6]' },
};

export default function TwoFactorCard({ accent = 'indigo' }) {
  const colors = ACCENTS[accent];
  const inputClass = `${INPUT} ${colors.input}`;
  const primaryClass = `${BUTTON} ${colors.button}`;
  const [status, setStatus] = useState(null);
  const [step, setStep] = useState('idle'); // 'idle' | 'password' | 'scan' | 'codes' | 'disable'
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState(null);
  const [backupCodes, setBackupCodes] = useState([]);
  const [error, setError] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getTwoFactorStatus().then(res => {
      if (!active) return;
      if (res.success) setStatus(res.data);
      else setError(res.message);
    });
    return () => { active = false; };
  }, []);

  const goTo = (next) => {
    setStep(next);
    setPassword('');
    setCode('');
    setError(null);
  };

  const run = async (request, onSuccess) => {
    setIsBusy(true);
    setError(null);
    const res = await request();
    setIsBusy(false);
    if (!res.success) {
      setError(res.message);
      return;
    }
    await onSuccess(res.data);
  };

  const handleStart = (e) => {
    e.preventDefault();
    run(() => startTwoFactorSetup(password), async (data) => {
      // The QR image is drawn in the browser so the key is not sent anywhere else.
      const qr = await QRCode.toDataURL(data.uri, { width: 192, margin: 1 });
      goTo('scan');
      setSetup({ ...data, qr });
    });
  };

  const handleEnable = (e) => {
    e.preventDefault();
    run(() => enableTwoFactor(code), (data) => {
      setStatus(data);
      setBackupCodes(data.backup_codes);
      setSetup(null);
      goTo('codes');
    });
  };

  const handleDisable = (e) => {
    e.preventDefault();
    run(() => disableTwoFactor(password, code), (data) => {
      setStatus(data);
      goTo('idle');
    });
  };

  const enabled = Boolean(status?.enabled);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-center justify-between border-b border-slate-150 pb-4">
        <div className="flex items-center gap-2.5">
          {enabled ? <ShieldCheck className={`h-5 w-5 ${colors.icon}`} /> : <ShieldAlert className={`h-5 w-5 ${colors.icon}`} />}
          <h3 className="text-base font-extrabold text-slate-900">Two-Factor Authentication (2FA)</h3>
        </div>
        {status && (
          <span className={`rounded-full px-3 py-1 text-xs font-black ${enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
            {enabled ? 'ENABLED' : 'DISABLED'}
          </span>
        )}
      </div>

      {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">{error}</div>}

      {step === 'idle' && status && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs font-medium text-slate-650 leading-relaxed">
            {enabled
              ? `Sign-in asks for a code from your authenticator app. Backup codes left: ${status.backup_codes_left}.`
              : 'Add a second step to sign-in with an authenticator app such as Google Authenticator.'}
          </p>
          <button type="button" onClick={() => goTo(enabled ? 'disable' : 'password')} className={enabled ? SECONDARY : primaryClass}>
            {enabled ? 'Turn off 2FA' : 'Set up 2FA'}
          </button>
        </div>
      )}

      {step === 'password' && (
        <form onSubmit={handleStart} className="space-y-3 max-w-lg">
          <label htmlFor="tfaPassword" className="text-xs font-extrabold text-slate-700">Current Password</label>
          <input id="tfaPassword" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          <div className="flex gap-2">
            <button type="submit" disabled={isBusy} className={primaryClass}>{isBusy ? 'Please wait...' : 'Continue'}</button>
            <button type="button" onClick={() => goTo('idle')} className={SECONDARY}>Cancel</button>
          </div>
        </form>
      )}

      {step === 'scan' && setup && (
        <form onSubmit={handleEnable} className="space-y-3 max-w-lg">
          <p className="text-xs font-extrabold text-slate-800">1. Scan this with your authenticator app</p>
          <img src={setup.qr} alt="2FA QR code" className="h-48 w-48 rounded-xl border border-slate-200" />
          <p className="text-xs text-slate-500">Cannot scan? Enter this key: <span className="font-mono font-bold text-slate-800 break-all">{setup.secret}</span></p>
          <label htmlFor="tfaCode" className="block text-xs font-extrabold text-slate-800">2. Enter the 6-digit code the app shows</label>
          <input id="tfaCode" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
          <div className="flex gap-2">
            <button type="submit" disabled={isBusy} className={primaryClass}>{isBusy ? 'Checking...' : 'Turn on 2FA'}</button>
            <button type="button" onClick={() => goTo('idle')} className={SECONDARY}>Cancel</button>
          </div>
        </form>
      )}

      {step === 'codes' && (
        <div className="space-y-3">
          <p className="text-xs font-extrabold text-amber-950">
            Save these backup codes now. They are shown only once. Each one signs you in once if you lose your phone.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-4 rounded-2xl bg-slate-50 border border-slate-150 font-mono text-xs font-bold text-slate-800">
            {backupCodes.map(item => <span key={item}>{item}</span>)}
          </div>
          <button type="button" onClick={() => { setBackupCodes([]); goTo('idle'); }} className={primaryClass}>I have saved them</button>
        </div>
      )}

      {step === 'disable' && (
        <form onSubmit={handleDisable} className="space-y-3 max-w-lg">
          <label htmlFor="offPassword" className="text-xs font-extrabold text-slate-700">Current Password</label>
          <input id="offPassword" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          <label htmlFor="offCode" className="text-xs font-extrabold text-slate-700">Authentication or backup code</label>
          <input id="offCode" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} className={inputClass} />
          <div className="flex gap-2">
            <button type="submit" disabled={isBusy} className={primaryClass}>{isBusy ? 'Please wait...' : 'Turn off 2FA'}</button>
            <button type="button" onClick={() => goTo('idle')} className={SECONDARY}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
