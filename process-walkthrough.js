const walkthrough = document.querySelector('[data-process-walkthrough]');

if (walkthrough) {
  const tabList = walkthrough.querySelector('.walkthrough-stages');
  const tabs = [...tabList.querySelectorAll('a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));

  function showStage(selected) {
    tabs.forEach((tab, index) => {
      const active = index === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
    });
  }

  tabList.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    tab.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showStage(index);
    });

    tab.addEventListener('keydown', event => {
      let next;
      switch (event.key) {
        case 'ArrowRight': next = (index + 1) % tabs.length; break;
        case 'ArrowLeft': next = (index - 1 + tabs.length) % tabs.length; break;
        case 'Home': next = 0; break;
        case 'End': next = tabs.length - 1; break;
        case ' ': next = index; break;
        default: return;
      }
      event.preventDefault();
      showStage(next);
      tabs[next].focus();
    });
  });

  const stageFromHash = () => tabs.findIndex(tab => tab.hash === window.location.hash);
  showStage(Math.max(0, stageFromHash()));
  walkthrough.dataset.enhanced = '';
  window.addEventListener('hashchange', () => {
    const index = stageFromHash();
    if (index >= 0) showStage(index);
  });
}
