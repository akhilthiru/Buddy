// Configure this to your deployed Buddy PWA origin (no trailing slash).
// Replace the Render placeholder below once your Render web service URL is created.
const DEFAULT_PROD_APP_URL = 'https://buddy-app.onrender.com';
const isLocalHost =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const APP_URL = (
  window.BUDDY_APP_URL ||
  (isLocalHost ? 'http://localhost:3000' : DEFAULT_PROD_APP_URL)
).replace(/\/+$/, '');

(function initLanding() {
  const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
  const isAndroid = /Android/i.test(navigator.userAgent);
  const installUrl = APP_URL + '/?install=1';

  document.querySelectorAll('.js-open-app').forEach((el) => {
    el.setAttribute('href', APP_URL + '/');
  });

  const hint = document.getElementById('platformHint');
  if (hint) {
    if (isIos) {
      hint.innerHTML = 'On iPhone: tap <strong>Install app</strong> for quick Safari "Add to Home Screen" steps.';
    } else if (isAndroid) {
      hint.innerHTML = 'On Android: tap <strong>Install app</strong> to launch Buddy and confirm the install prompt.';
    }
  }

  const iosModal = document.getElementById('iosModal');
  const iosContinueLink = document.getElementById('iosContinueLink');
  const closeIosModal = document.getElementById('closeIosModal');

  if (iosContinueLink) {
    iosContinueLink.setAttribute('href', installUrl);
  }

  if (closeIosModal && iosModal) {
    closeIosModal.addEventListener('click', () => {
      iosModal.hidden = true;
    });
    iosModal.addEventListener('click', (e) => {
      if (e.target === iosModal) iosModal.hidden = true;
    });
  }

  document.querySelectorAll('.js-install-cta').forEach((el) => {
    el.setAttribute('href', installUrl);
    el.addEventListener('click', (e) => {
      if (isIos && iosModal) {
        e.preventDefault();
        iosModal.hidden = false;
      }
    });
  });
})();

