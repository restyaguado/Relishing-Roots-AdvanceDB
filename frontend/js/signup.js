import { signup, friendlyError, isReady, onChange } from './store.js';
const form = document.getElementById('signup-form');
const error = document.getElementById('auth-error');
const button = form.querySelector('[type=submit]');
let busy=false;
function update(){button.disabled=busy||!isReady();}
onChange(update);update();
form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;update();error.hidden=true;try{await signup(Object.fromEntries(new FormData(form)));location.href='profile.html';}catch(e){error.textContent=friendlyError(e);error.hidden=false;}finally{busy=false;update();}});
