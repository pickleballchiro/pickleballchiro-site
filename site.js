// Match Day site behavior. Small on purpose: sign-up form, review player, menu.
// Everything on the page works without this file except the player and the sign-up.

// Sign-up. The address of the MailerLite form goes here and nowhere else (it is public, not a secret).
// Empty = not connected: the form shows an error, never a false "on its way".
const SIGNUP_URL = 'https://assets.mailerlite.com/jsonp/2886437/forms/207771493996692942/subscribe';

// Resolves only when MailerLite says it accepted the address.
async function sendToMailerLite({ email, source }) {
  const body = new FormData();
  body.append('fields[email]', email);
  body.append('fields[signup_page]', source);
  body.append('ml-submit', '1');
  body.append('anticsrf', 'true');
  const reply = await fetch(SIGNUP_URL, { method: 'POST', body });
  const result = await reply.json();
  if (!reply.ok || !result.success) throw new Error('Address not accepted');
}

window.PBC = { send: SIGNUP_URL ? sendToMailerLite : null };

document.querySelectorAll('form.signup').forEach(form => {
  const input = form.querySelector('input[type=email]');
  const button = form.querySelector('button');
  const done = form.querySelector('.done');
  const label = button.textContent;
  const error = form.querySelector('.error');
  const badAddress = error.textContent;

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const email = input.value.trim();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    form.classList.toggle('bad', !ok);
    input.setAttribute('aria-invalid', String(!ok));
    if (!ok) { error.textContent = badAddress; input.focus(); return; }

    if (form.querySelector('.trap').value) { form.classList.add('sent'); return; } // only a bot fills this in

    button.disabled = true;
    button.textContent = 'Sending';
    try {
      if (!window.PBC.send) throw new Error('No email service connected');
      await window.PBC.send({ email, source: form.dataset.source });
      form.classList.add('sent');
      done.focus();
      track('guide_signup', form.dataset.source);
    } catch (e) {
      form.classList.add('bad');
      const link = Object.assign(document.createElement('a'), { href: form.action, textContent: 'get the guide here' });
      error.replaceChildren('That didn’t go through. Try again in a minute, or ', link, '.');
    }
    button.disabled = false;
    button.textContent = label;
  });

  input.addEventListener('input', () => { form.classList.remove('bad'); input.removeAttribute('aria-invalid'); });
});

// Review player: YouTube loads only after someone presses play.
document.querySelectorAll('.player').forEach(box => {
  box.querySelector('button').addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${box.dataset.video}?autoplay=1&rel=0`;
    frame.title = box.dataset.title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    box.replaceChildren(frame);
    track('review_play', box.dataset.video);
  });
});

// Full-screen menu on phones: Escape closes it, and the page behind doesn't scroll.
document.querySelectorAll('.menu').forEach(menu => {
  menu.addEventListener('toggle', () => { document.documentElement.style.overflow = menu.open ? 'hidden' : ''; });
  menu.addEventListener('keydown', e => {
    if (e.key === 'Escape') { menu.open = false; menu.querySelector('summary').focus(); }
  });
});

// Clicks. `cta_click` with a label is what the live site sends today, so its history carries on.
// The last 200 are also kept in this browser only, for /stats.html.
// data-goal also sends its own event, so it can be marked as a key event in Google Analytics.
document.addEventListener('click', e => {
  const el = e.target.closest('[data-track]');
  if (!el) return;
  if (typeof window.gtag === 'function') window.gtag('event', 'cta_click', { label: el.dataset.track });
  if (el.dataset.goal) track(el.dataset.goal, el.dataset.track);
  try {
    const seen = JSON.parse(localStorage.getItem('pb_events') || '[]').slice(-199);
    localStorage.setItem('pb_events', JSON.stringify([...seen, { event: 'click', label: el.dataset.track, timestamp: new Date().toISOString() }]));
  } catch { /* storage is off in this browser */ }
});

function track(name, detail) {
  if (typeof window.gtag === 'function') window.gtag('event', name, { label: detail });
}
