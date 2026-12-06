(() => {
  const card = document.getElementById('profile-card');
  const stats = document.getElementById('stats');

  let editing = false;

  function renderStats() {
    const categories = new Set(getRecipes().map((recipe) => recipe.category));
    const values = [
      ['Recipes added', getSavedRecipes().length],
      ['Favorites', getFavorites().length],
      ['Categories', categories.size],
    ];

    stats.replaceChildren(
      ...values.map(([label, value]) =>
        el(
          'div',
          { class: 'stat' },
          el('p', { class: 'stat__value' }, String(value)),
          el('p', { class: 'stat__label' }, label)
        )
      )
    );
  }

  function renderNameEditor(name) {
    const input = el('input', {
      class: 'profile__name-input',
      type: 'text',
      'aria-label': 'Display name',
      maxlength: '30',
      value: name,
    });

    const formElement = el(
      'form',
      {
        class: 'profile__editor',
        onsubmit: (event) => {
          event.preventDefault();
          const trimmed = input.value.trim();
          if (trimmed) setProfileName(trimmed);
          editing = false;
          render();
          renderNavbar();
        },
      },
      input,
      el('button', { class: 'btn btn--primary btn--sm', type: 'submit' }, 'Save'),
      el(
        'button',
        {
          class: 'btn btn--light btn--sm',
          type: 'button',
          onclick: () => {
            editing = false;
            render();
          },
        },
        'Cancel'
      )
    );

    return [formElement, input];
  }

  function render() {
    const user = getUser();
    const name = getProfileName();
    let editorInput = null;

    const nameBlock = [];
    if (editing) {
      const [formElement, input] = renderNameEditor(name);
      editorInput = input;
      nameBlock.push(formElement);
    } else {
      nameBlock.push(
        el('h1', { class: 'script-title script-title--spaced' }, name),
        el(
          'button',
          {
            class: 'profile__edit',
            type: 'button',
            onclick: () => {
              editing = true;
              render();
            },
          },
          'Edit name'
        )
      );
    }

    card.replaceChildren(
      el('div', { class: 'avatar', 'aria-hidden': 'true' }, name.charAt(0).toUpperCase()),
      ...nameBlock,
      el('p', { class: 'profile__subtitle' }, user ? user.email : 'Keeping the family recipes alive'),
      !user &&
        el(
          'p',
          { class: 'profile__prompt' },
          el('a', { href: 'signup.html' }, 'Sign up'),
          ' to save your account details.'
        )
    );

    if (editorInput) editorInput.focus();
    renderStats();
  }

  render();
})();
