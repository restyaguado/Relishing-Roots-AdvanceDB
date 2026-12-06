document.getElementById('login-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const email = new FormData(event.currentTarget).get('email').trim();
  login({ name: nameFromEmail(email), email });
  location.href = 'index.html';
});
