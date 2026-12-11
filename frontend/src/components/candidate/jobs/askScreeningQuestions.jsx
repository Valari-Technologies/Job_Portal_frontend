import { createRoot } from 'react-dom/client';
import ScreeningModal from './ScreeningModal';

/**
 * Show the questions over whatever page the candidate applied from. `send` gets
 * the answers and returns the server's response; the popup stays open with the
 * message if the server refuses. Resolves with the accepted response, or null
 * if the candidate closed it.
 */
export default function askScreeningQuestions(questions, send) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    const close = (result) => {
      root.unmount();
      host.remove();
      resolve(result);
    };

    const submit = async (answers) => {
      try {
        const response = await send(answers);
        if (response.ok) {
          close(response);
          return null;
        }
        const body = await response.json().catch(() => ({}));
        return body.detail || 'Failed to submit application.';
      } catch {
        return 'Failed to connect to application server. Please try again.';
      }
    };

    root.render(<ScreeningModal questions={questions} onSubmit={submit} onCancel={() => close(null)} />);
  });
}
