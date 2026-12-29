// Keyboard support for clickable non-button elements (rows, cards, list items):
// pressing Enter or Space on the focused element does the same as a click.
export function onActivateKey(event) {
  if (event.target !== event.currentTarget) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    event.currentTarget.click();
  }
}
