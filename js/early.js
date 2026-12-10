try {
  const hint = JSON.parse(localStorage.getItem('rr.nav-hint') || 'null');
  if (hint?.admin && !(hint.tab && !sessionStorage.getItem('rr.tab'))) document.documentElement.classList.add('hint-admin');
} catch {}
