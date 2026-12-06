document.getElementById('signup-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  login({ name: data.get('name').trim(), email: data.get('email').trim() });
  location.href = 'profile.html';
});
