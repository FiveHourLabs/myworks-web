(() => {
  const siteConfig = Object.freeze({
    defaultLocale: 'en',
    supportedLocales: ['en', 'zh-CN']
  });
  const key = 'fivehourlabs-language';
  const buttons = [...document.querySelectorAll('[data-set-lang]')];
  const setLanguage = (locale) => {
    const value = siteConfig.supportedLocales.includes(locale) ? locale : siteConfig.defaultLocale;
    const short = value === 'en' ? 'en' : 'zh';
    document.body.dataset.lang = short;
    document.documentElement.lang = value;
    buttons.forEach((button) => {
      const active = button.dataset.setLang === value;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    try { localStorage.setItem(key, value); } catch (_) {}
  };
  buttons.forEach((button) => button.addEventListener('click', () => setLanguage(button.dataset.setLang)));
  let initial = siteConfig.defaultLocale;
  try { initial = localStorage.getItem(key) || siteConfig.defaultLocale; } catch (_) {}
  setLanguage(initial);
})();
