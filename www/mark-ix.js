/* J.A.R.V.I.S. MARK IX — structural UI composition.
   All existing feature IDs and handlers remain attached to their original nodes. */
(() => {
  'use strict';

  const init = () => {
    const body = document.body;
    const header = body.querySelector(':scope > header');
    const main = body.querySelector(':scope > main');
    const nav = document.getElementById('primary-dock');
    const menuButton = document.getElementById('mobile-menu-toggle');
    if (!header || !main || !nav) {
      document.documentElement.classList.add('mk9-ready');
      return;
    }
    if (document.getElementById('mk9-app-shell')) {
      document.documentElement.classList.add('mk9-ready');
      return;
    }

    // Remove the failed interim command-deck markup if a stale copy is present.
    document.getElementById('jarvis-command-deck')?.remove();

    const shell = document.createElement('div');
    shell.id = 'mk9-app-shell';
    main.id = 'mk9-workspace';

    const sidebar = document.createElement('aside');
    sidebar.id = 'mk9-sidebar';
    sidebar.setAttribute('aria-label', 'JARVIS application navigation');
    sidebar.innerHTML = `
      <div class="mk9-sidebar-brand">
        <div class="mk9-brand-mark" aria-hidden="true">
          <svg viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="16" r="12.2" stroke="#8ceaf4" stroke-width="1.5"/>
            <circle cx="16" cy="16" r="7.4" stroke="#8ceaf4" stroke-width="1" stroke-dasharray="2.4 2.4"/>
            <path d="M16 7.5 18.5 14 16 24.5 13.5 14 16 7.5Z" fill="#9cebf1"/>
            <circle cx="16" cy="16" r="2" fill="#f5a27e"/>
          </svg>
        </div>
        <div><div class="mk9-brand-name">J.A.R.V.I.S.</div><div class="mk9-brand-sub">PERSONAL SYSTEM</div></div>
      </div>
      <div class="mk9-nav-caption">WORKSPACE MODULES</div>
      <div class="mk9-nav-slot"></div>
      <div class="mk9-sidebar-footer"><strong>LOCAL SESSION / ACTIVE</strong><span>Workspace controls stay on this device unless a feature explicitly connects elsewhere.</span></div>
    `;

    header.after(shell);
    shell.append(sidebar, main);

    const navSlot = sidebar.querySelector('.mk9-nav-slot');
    nav.className = 'mk9-nav';
    nav.setAttribute('aria-label', 'Workspace modules');
    const marks = {
      phone:'PH', enjoy:'EX', calendar:'CA', mail:'ML', tasks:'TS', notes:'NT',
      protocols:'PR', hololab:'3D', appbridge:'AP', vision:'VS', smarthome:'HM',
      filelab:'FL', agents:'WF', webdev:'WB', neuralmem:'NM'
    };
    nav.querySelectorAll('.open-hub-tab').forEach(button => {
      const key = button.getAttribute('data-hub') || '';
      button.classList.add('top-dock-tab');
      button.dataset.mark = marks[key] || key.slice(0,2).toUpperCase();
      button.addEventListener('click', () => {
        nav.querySelectorAll('.open-hub-tab').forEach(item => item.classList.remove('active'));
        button.classList.add('active');
      });
    });
    navSlot.appendChild(nav);

    if (menuButton) {
      menuButton.textContent = 'MENU';
      menuButton.setAttribute('aria-label', 'Toggle workspace navigation');
      const syncMenu = () => body.classList.toggle('mk9-nav-open', menuButton.getAttribute('aria-expanded') === 'true');
      new MutationObserver(syncMenu).observe(menuButton, { attributes:true, attributeFilter:['aria-expanded'] });
      menuButton.addEventListener('click', () => requestAnimationFrame(syncMenu));
      document.addEventListener('click', event => {
        if (!body.classList.contains('mk9-nav-open')) return;
        if (sidebar.contains(event.target) || menuButton.contains(event.target)) return;
        nav.classList.add('hidden');
        nav.classList.remove('flex');
        menuButton.setAttribute('aria-expanded', 'false');
        syncMenu();
      });
      document.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || !body.classList.contains('mk9-nav-open')) return;
        nav.classList.add('hidden');
        nav.classList.remove('flex');
        menuButton.setAttribute('aria-expanded', 'false');
        syncMenu();
        menuButton.focus();
      });
    }

    const commandForm = document.getElementById('command-form');
    const commandGroup = commandForm?.parentElement;
    const commandStation = document.createElement('section');
    commandStation.id = 'mk9-command-station';
    commandStation.setAttribute('aria-label', 'JARVIS command station');
    commandStation.innerHTML = `
      <div class="mk9-command-heading">
        <div>
          <div class="mk9-eyebrow">J.A.R.V.I.S. / COMMAND INTERFACE 09</div>
          <h1 class="mk9-command-title">Ready when you are.</h1>
          <p class="mk9-command-subtitle">Speak, type, or launch a workspace module. Your existing commands and voice controls are preserved.</p>
        </div>
        <div class="mk9-live-pill"><i aria-hidden="true"></i><span id="mk9-live-state">SYSTEM ONLINE</span></div>
      </div>
      <div id="mk9-command-content"></div>
    `;
    main.prepend(commandStation);
    if (commandGroup) commandStation.querySelector('#mk9-command-content').appendChild(commandGroup);

    const dashboardLabel = document.createElement('div');
    dashboardLabel.id = 'mk9-dashboard-label';
    dashboardLabel.innerHTML = '<strong>LIVE SYSTEM OVERVIEW</strong><span>INTERACTIVE MODULES / LOCAL TELEMETRY</span>';
    const dashboard = document.createElement('div');
    dashboard.id = 'mk9-dashboard-grid';
    const sections = Array.from(main.children).filter(node => node.tagName === 'SECTION' && node !== commandStation);
    main.insertBefore(dashboardLabel, sections[0] || null);
    main.appendChild(dashboard);
    sections.forEach(section => dashboard.appendChild(section));

    const systemState = document.getElementById('sys-status');
    const liveState = document.getElementById('mk9-live-state');
    if (systemState && liveState) {
      const syncState = () => {
        const value = (systemState.textContent || 'ONLINE').trim().toUpperCase();
        liveState.textContent = value;
        const pill = liveState.closest('.mk9-live-pill');
        if (pill) pill.dataset.state = value;
      };
      syncState();
      new MutationObserver(syncState).observe(systemState, { childList:true, characterData:true, subtree:true });
    }

    // Reveal the composed interface only after the original nodes have moved.
    document.documentElement.classList.add('mk9-ready');
    // Trigger existing canvas resize handlers after the DOM has been recomposed.
    requestAnimationFrame(() => window.dispatchEvent(new Event('resize')));
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true });
  else init();
})();
