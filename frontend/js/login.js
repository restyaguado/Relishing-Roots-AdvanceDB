import { login, friendlyError, isReady, onChange } from './store.js';
const form = document.getElementById('login-form');
const error = document.getElementById('auth-error');
const button = form.querySelector('[type=submit]');
let busy=false;
function update(){button.disabled=busy||!isReady();}
onChange(update);update();
form.addEventListener('submit',async event=>{event.preventDefault();if(busy)return;busy=true;update();error.hidden=true;try{await login(Object.fromEntries(new FormData(form)));location.href='index.html';}catch(e){error.textContent=friendlyError(e);error.hidden=false;}finally{busy=false;update();}});
