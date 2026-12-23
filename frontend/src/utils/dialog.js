// Promise-based replacements for window.alert / confirm / prompt.
// <DialogHost /> (mounted once in App) draws them as a centered modal.
// If the host is not mounted (e.g. non-React code before the app loads), the browser dialog is used.
let host = null;

export function registerDialogHost(fn) {
  host = fn;
  return () => {
    if (host === fn) host = null;
  };
}

function open(request, fallback) {
  if (!host) return Promise.resolve(fallback());
  return new Promise((resolve) => host({ ...request, resolve }));
}

export function showAlert(message, options = {}) {
  return open({ kind: 'alert', message: String(message ?? ''), ...options }, () => {
    window.alert(message);
    return true;
  });
}

export function showConfirm(message, options = {}) {
  return open({ kind: 'confirm', message: String(message ?? ''), ...options }, () => window.confirm(message));
}

export function showPrompt(message, options = {}) {
  return open({ kind: 'prompt', message: String(message ?? ''), ...options }, () =>
    window.prompt(message, options.defaultValue || ''),
  );
}
