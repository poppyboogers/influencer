// Passes what the page script found to the receiver on this computer (receiver.mjs).
// The badge on the extension's button shows whether the receiver answered: ON (green) or OFF (red).
const RECEIVER = 'http://127.0.0.1:8787/events';

function badge(ok) {
  chrome.action.setBadgeText({ text: ok ? 'ON' : 'OFF' });
  chrome.action.setBadgeBackgroundColor({ color: ok ? '#1a7f37' : '#b42318' });
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  if (!message || !Array.isArray(message.events)) return false;
  message.b = Date.now(); // when this batch reached the extension's background script
  fetch(RECEIVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) })
    .then((response) => {
      badge(response.ok);
      reply({ ok: response.ok });
    })
    .catch(() => {
      badge(false);
      reply({ ok: false });
    });
  return true; // the reply comes later
});
