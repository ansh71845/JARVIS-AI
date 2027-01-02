'use strict';

(() => {
  const mount = document.getElementById('jarvis-command-mount');
  if (!mount) return;

  ['command-form', 'voice-telemetry-bar', 'spoken-subtitle-banner'].forEach(id => {
    const node = document.getElementById(id);
    if (node) mount.appendChild(node);
  });

  const input = document.getElementById('command-input');
  const form = document.getElementById('command-form');
  const quickCommands = {
    'jarvis-quick-diagnostic': 'Run full system diagnostic',
    'jarvis-quick-weather': 'Live weather telemetry',
    'jarvis-quick-schedule': "Check today's schedule",
    'jarvis-quick-notes': 'Open notes'
  };

  Object.entries(quickCommands).forEach(([id, command]) => {
    const button = document.getElementById(id);
    if (!button) return;
    button.addEventListener('click', () => {
      if (!input || !form) return;
      input.value = command;
      input.focus();
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  });

  const deckState = document.getElementById('jarvis-deck-state');
  const systemState = document.getElementById('sys-status');
  if (deckState && systemState) {
    const syncState = () => {
      deckState.textContent = (systemState.textContent || 'ONLINE').trim().toUpperCase();
    };
    syncState();
    new MutationObserver(syncState).observe(systemState, {
      childList: true,
      characterData: true,
      subtree: true
    });
  }
})();
