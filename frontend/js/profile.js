import { getUser, getProfileName, getSavedRecipes, getFavorites, getRecipes, setProfileName, onChange, getSessions, currentSessionId, revokeDevice, friendlyError, hasLegacyData, exportLegacyData } from './store.js';
import { el, recipeUrl } from './ui.js';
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
        onsubmit: async (event) => {
          event.preventDefault();
          const trimmed = input.value.trim();
          if (!trimmed) return;
          try { await setProfileName(trimmed); editing = false; render(); } catch(error) { alert(friendlyError(error)); }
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
        user && el(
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

  const sessionPanel=document.getElementById('sessions-panel');
  const minePanel=document.getElementById('my-recipes-panel');
  function renderExtras(){
    const user=getUser();sessionPanel.hidden=!user&&!hasLegacyData();minePanel.hidden=!user;
    const current=currentSessionId();
    sessionPanel.replaceChildren(
      user && el('h2',null,'Active devices'),
      user && (getSessions().length ? el('div',null,getSessions().map(s=>el('div',{class:'session-row'},el('span',null,s.device+(s.id===current?' (this device)':'')),s.id!==current&&el('button',{class:'btn btn--light btn--sm',type:'button',onclick:async()=>{try{await revokeDevice(s.id);}catch(error){alert(friendlyError(error));}}},'Sign out')))) : el('p',null,'No active device records yet.')),
      hasLegacyData() && el('div',null,el('p',null,'Local data from the older website is still on this browser.'),el('button',{class:'btn btn--light btn--sm',type:'button',onclick:exportLegacyData},'Download local backup'))
    );
    minePanel.replaceChildren(el('h2',null,'My recipes'),...getSavedRecipes().map(r=>el('div',{class:'session-row'},el('a',{href:recipeUrl(r.id)},r.title),el('span',null,r.visibility==='private'?'Only me':'Everyone'))));
  }
  onChange(()=>{if(!getUser())editing=false;if(!editing)render();else renderStats();renderExtras();});
  render();renderExtras();
})();
