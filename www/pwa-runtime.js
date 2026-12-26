// J.A.R.V.I.S. PWA launch helpers: home-screen shortcuts and OS share target.
(() => {
  'use strict';

  if ('serviceWorker' in navigator) {
    const isSecure = window.isSecureContext ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1';
    if (isSecure) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' })
          .catch(error => console.warn('J.A.R.V.I.S. service worker registration failed:', error));
      }, { once: true });
    }
  }

  const currentUrl = new URL(window.location.href);
  const requestedAction = currentUrl.searchParams.get('pwa_action');
  const shareId = currentUrl.searchParams.get('pwa_share_id');

  if (!requestedAction && !shareId) return;

  function clearLaunchParameters() {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('pwa_action');
    cleanUrl.searchParams.delete('pwa_share_id');
    window.history.replaceState({}, document.title, cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
  }

  function safeHttpUrl(value) {
    if (!value) return '';
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
    } catch {
      return '';
    }
  }

  function addTextElement(parent, tag, value, cssText) {
    const element = document.createElement(tag);
    element.textContent = value;
    if (cssText) element.style.cssText = cssText;
    parent.appendChild(element);
    return element;
  }

  function renderSharedItem(payload) {
    const title = String(payload?.title || 'Shared item').slice(0, 180);
    const text = String(payload?.text || '').slice(0, 5000);
    const link = safeHttpUrl(String(payload?.url || '').slice(0, 2048));
    const copyText = [title, text, link].filter(Boolean).join('\n\n');

    const panel = document.createElement('section');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Shared content received');
    panel.style.cssText = [
      'position:fixed',
      'left:12px',
      'right:12px',
      'bottom:12px',
      'z-index:10000',
      'max-width:720px',
      'margin:0 auto',
      'padding:16px',
      'background:#07111b',
      'color:#e6f7ff',
      'border:1px solid rgba(0,229,255,.65)',
      'border-left:3px solid #ff7b00',
      'box-shadow:0 8px 36px rgba(0,0,0,.55)',
      'font:14px/1.5 system-ui,sans-serif',
      'max-height:70vh',
      'overflow:auto'
    ].join(';');

    addTextElement(panel, 'h2', 'SHARED CONTENT RECEIVED', 'margin:0 0 8px;color:#7deaff;font-size:13px;letter-spacing:.08em');
    addTextElement(panel, 'p', 'Review this content before using it. J.A.R.V.I.S. has not uploaded it, sent it to Gemini, or saved it to your workspace.', 'margin:0 0 12px;color:#b8c9d6;font-size:12px');

    if (title && title !== 'Shared item') {
      addTextElement(panel, 'h3', title, 'margin:0 0 8px;font-size:16px;overflow-wrap:anywhere');
    }
    if (text) {
      addTextElement(panel, 'p', text, 'margin:0 0 10px;white-space:pre-wrap;overflow-wrap:anywhere');
    }
    if (link) {
      const anchor = document.createElement('a');
      anchor.href = link;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      anchor.textContent = link;
      anchor.style.cssText = 'display:block;margin:0 0 12px;color:#7deaff;overflow-wrap:anywhere';
      panel.appendChild(anchor);
    }
    if (!text && !link && title === 'Shared item') {
      addTextElement(panel, 'p', 'The shared item did not contain readable text or a web link.', 'margin:0 0 12px;color:#b8c9d6');
    }

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.textContent = 'COPY SHARED CONTENT';
    copyButton.style.cssText = 'padding:9px 12px;background:#00d8f5;color:#031018;border:0;font-weight:700;font-size:11px';
    copyButton.addEventListener('click', async () => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(copyText);
        } else {
          const temporary = document.createElement('textarea');
          temporary.value = copyText;
          temporary.setAttribute('readonly', '');
          temporary.style.cssText = 'position:fixed;left:-9999px;top:0';
          document.body.appendChild(temporary);
          temporary.select();
          const copied = document.execCommand('copy');
          temporary.remove();
          if (!copied) throw new Error('Clipboard unavailable');
        }
        copyButton.textContent = 'COPIED';
      } catch {
        copyButton.textContent = 'COPY UNAVAILABLE';
      }
    });

    const dismissButton = document.createElement('button');
    dismissButton.type = 'button';
    dismissButton.textContent = 'DISMISS';
    dismissButton.style.cssText = 'padding:9px 12px;background:#152332;color:#d8e8f1;border:1px solid #496173;font-weight:700;font-size:11px';
    dismissButton.addEventListener('click', () => panel.remove());

    actions.append(copyButton, dismissButton);
    panel.appendChild(actions);
    document.body.appendChild(panel);
  }

  async function readSharedItem(id) {
    if (!('serviceWorker' in navigator) || !('MessageChannel' in window)) {
      throw new Error('This browser cannot read the temporary share handoff.');
    }
    const registration = await navigator.serviceWorker.ready;
    const worker = navigator.serviceWorker.controller || registration.active;
    if (!worker) throw new Error('The J.A.R.V.I.S. service worker is not active.');

    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      const timeout = window.setTimeout(() => {
        channel.port1.close();
        reject(new Error('The shared item could not be retrieved.'));
      }, 5000);

      channel.port1.onmessage = event => {
        window.clearTimeout(timeout);
        channel.port1.close();
        if (event.data?.ok && event.data.payload) resolve(event.data.payload);
        else reject(new Error('The shared item is missing or expired.'));
      };
      worker.postMessage({ type: 'JARVIS_READ_SHARED_CONTENT', id }, [channel.port2]);
    });
  }

  window.addEventListener('load', async () => {
    if (requestedAction === 'briefing') {
      document.getElementById('quick-briefing-btn')?.click();
    } else if (requestedAction === 'diagnostics') {
      document.getElementById('quick-diag-btn')?.click();
    }

    if (shareId) {
      try {
        const payload = await readSharedItem(shareId);
        renderSharedItem(payload);
      } catch (error) {
        console.warn('J.A.R.V.I.S. share target:', error);
        const message = document.createElement('p');
        message.setAttribute('role', 'status');
        message.textContent = 'The shared item could not be opened. It may have expired; please share it again.';
        message.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:10000;padding:12px;background:#07111b;color:#ffd38a;border:1px solid #ff7b00';
        document.body.appendChild(message);
      }
    }

    clearLaunchParameters();
  }, { once: true });
})();
