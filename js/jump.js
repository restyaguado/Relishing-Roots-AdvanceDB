if (location.hash === '#recipes') {
  const root = document.documentElement;
  root.classList.remove('jumping');
  root.classList.add('jumped');
  history.scrollRestoration = 'manual';
  document.getElementById('recipes').scrollIntoView({ block: 'start' });
}
