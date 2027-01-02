// Business registration, owner sign-in and the owner's dashboard. app.js starts this with its shared helpers.
import { DEFAULT_TOWN, DISTRICT_NAMES, DISTRICT_OF } from '../config/locations';
import { DESCRIPTION_MAX, LOGO_MAX_BYTES, LOGO_TYPES, SERVICE_NAME_MAX, SERVICES_MAX } from '../config/registration';
import { formatHours, formatTime } from '../lib/hours';
import { formatPhone } from '../lib/phone';
import { fill } from './core.js';
import { initVacancies } from './vacancies.js';

// Only remembers which page to open first ("registered" or "signed-in"). Access is always decided by the server.
const hintKey = 'kohomada-owner';
const ERROR_KEYS = {
  name: 'errName', category: 'errCategory', healthProviderType: 'errHealthProvider', slmcNumber: 'errSlmc',
  doctorSpecialty: 'errSpecialty', doctorQualifications: 'errQualifications', channelingFee: 'errChannelingFee',
  doctorTreats: 'errTreats', doctorHospital: 'errHospital',
  businessType: 'errType', brNumber: 'errBr', yearEstablished: 'errYear',
  hours: 'errHours', payments: 'errPayments', description: 'errDescription', logo: 'errLogo', ownerName: 'errOwner', email: 'errEmail',
  password: 'errPassword', phone: 'regPhoneError', district: 'errDistrict', town: 'errTown', address: 'regAddressError', website: 'errWebsite',
};

export function initOwner({ $, $$, esc, t, catLabel, hoursText, toast, openModal, showView, showHome, openListing, listingChanged, chosenTown }) {
  const readHint = () => { try { return localStorage.getItem(hintKey); } catch { return null; } };
  const saveHint = value => { try { localStorage.setItem(hintKey, value); } catch { /* storage is unavailable, keep going */ } syncLoginButtons(); };
  const syncLoginButtons = () => $$('.auth-pill, .nav-auth-mobile').forEach(button => { button.hidden = readHint() === 'signed-in'; });

  /** Sets text by translation key, so a language switch updates it in place. */
  const setText = (element, key) => {
    element.hidden = !key;
    element.textContent = key ? t(key) : '';
    if (key) element.dataset.i18n = key; else delete element.dataset.i18n;
  };
  const setBusy = (button, busy, busyKey, idleKey) => {
    button.disabled = busy;
    const label = $('span', button) || button;
    label.dataset.i18n = busy ? busyKey : idleKey;
    label.textContent = t(label.dataset.i18n);
  };
  /** Sends a request and returns { status, body }. Status 0 means the server could not be reached. */
  async function send(url, options = {}, seconds = 30) {
    try {
      const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(seconds * 1000), ...options });
      return { status: response.status, body: await response.json().catch(() => ({})) };
    } catch {
      return { status: 0, body: {} };
    }
  }

  $$('[data-toggle-pass]').forEach(button => button.onclick = () => {
    const input = document.getElementById(button.dataset.togglePass), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
    $('use', button).setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  });

  /* ---------- Registration ---------- */
  const form = $('#registerForm'), done = $('#registerDone'), formError = $('#registerError');
  const summary = $('#hoursSummary'), districtSelect = form.elements.district, townSelect = form.elements.town;
  const logoInput = $('#rf-logo'), logoReady = $('#site')?.dataset.logoUpload === 'on';
  let step = 1, submitting = false, logo = null, previewUrl = '', rules = null;

  const loadRules = () => import('../lib/validation').then(module => { rules = module; });

  const halfHours = Array.from({ length: 48 }, (_, i) => `${String(i >> 1).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);
  for (const [name, value] of [['opens', '08:30'], ['closes', '20:00']]) {
    form.elements[name].innerHTML = halfHours.map(time => `<option value="${time}"${time === value ? ' selected' : ''}>${formatTime(time)}</option>`).join('');
  }

  const readHours = () => {
    const open24 = form.elements.open24.checked;
    return {
      days: $$('[data-day][aria-pressed=true]', form).map(button => button.dataset.day),
      open24, opens: open24 ? null : form.elements.opens.value, closes: open24 ? null : form.elements.closes.value,
    };
  };
  function syncHours() {
    const hours = readHours(), days = hours.days.join();
    form.elements.opens.disabled = form.elements.closes.disabled = hours.open24;
    $$('[data-day-preset]', form).forEach(button => button.setAttribute('aria-pressed', String(button.dataset.dayPreset === days)));
    summary.textContent = hours.days.length ? formatHours(hours, hoursText()) : t('errHours');
  }
  $$('[data-day]', form).forEach(button => button.onclick = () => {
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    showFieldError('hours');
    syncHours();
  });
  $$('[data-day-preset]', form).forEach(button => button.onclick = () => {
    const days = button.dataset.dayPreset.split(',');
    $$('[data-day]', form).forEach(day => day.setAttribute('aria-pressed', String(days.includes(day.dataset.day))));
    showFieldError('hours');
    syncHours();
  });

  function syncTowns(town = townSelect.value) {
    const district = districtSelect.value, towns = Object.keys(DISTRICT_OF).filter(name => DISTRICT_OF[name] === district);
    const first = district ? 'rfPickTown' : 'rfPickDistrictFirst';
    townSelect.innerHTML = `<option value="" data-i18n="${first}">${esc(t(first))}</option>${towns.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}`;
    townSelect.disabled = !district;
    townSelect.value = towns.includes(town) ? town : '';
  }
  districtSelect.innerHTML = `<option value="" data-i18n="selectDistrict">${esc(t('selectDistrict'))}</option>${DISTRICT_NAMES.map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('')}`;
  districtSelect.onchange = () => { showFieldError('town'); syncTowns(''); };
  let townTouched = false;
  /** Starts with the town chosen on the site, or the launch town, until the owner picks one here. */
  function suggestTown() {
    if (townTouched) return;
    const town = DISTRICT_OF[chosenTown()] ? chosenTown() : DEFAULT_TOWN;
    districtSelect.value = DISTRICT_OF[town];
    syncTowns(town);
  }
  [districtSelect, townSelect].forEach(select => select.addEventListener('change', () => { townTouched = true; }));

  const syncCount = () => { $('#descriptionCount').textContent = `${form.elements.description.value.length} / ${DESCRIPTION_MAX}`; };

  const healthWrap = $('#healthProviderWrap'), doctorWrap = $('#doctorDetailsWrap');
  const doctorFieldNames = ['slmcNumber', 'doctorSpecialty', 'doctorQualifications', 'channelingFee', 'doctorTreats', 'doctorHospital'];
  function syncHealthFields() {
    const isHealth = form.elements.category.value === 'Doctors & Health';
    if (healthWrap) healthWrap.hidden = !isHealth;
    if (!isHealth) {
      form.elements.healthProviderType.value = '';
      showFieldError('healthProviderType', false);
    }
    const isDoctor = isHealth && form.elements.healthProviderType.value === 'Doctor / Medical Practitioner';
    if (doctorWrap) doctorWrap.hidden = !isDoctor;
    if (!isDoctor) {
      doctorFieldNames.forEach(name => {
        form.elements[name].value = '';
        showFieldError(name, false);
      });
    }
  }
  form.elements.category.addEventListener('change', () => { showFieldError('category', false); syncHealthFields(); });
  form.elements.healthProviderType.addEventListener('change', () => { showFieldError('healthProviderType', false); syncHealthFields(); });

  function setLogo(file) {
    URL.revokeObjectURL(previewUrl);
    logo = file;
    previewUrl = file ? URL.createObjectURL(file) : '';
    $('#logoPreview').innerHTML = file ? `<img src="${previewUrl}" alt="">` : '<svg class="i" aria-hidden="true"><use href="#i-upload"/></svg>';
    setText($('#logoTitle'), 'rfLogoUpload');
    if (file) { delete $('#logoTitle').dataset.i18n; $('#logoTitle').textContent = file.name; }
    $('#logoRemove').hidden = !file;
    logoInput.value = '';
  }
  if (!logoReady) {
    $('#logoChoose').disabled = true;
    setText($('#logoNote'), 'rfLogoSoon');
  }
  $('#logoChoose').onclick = () => logoInput.click();
  $('#logoRemove').onclick = () => { showFieldError('logo'); setLogo(null); };
  logoInput.onchange = () => {
    const file = logoInput.files[0];
    if (!file) return;
    const usable = LOGO_TYPES.includes(file.type) && file.size <= LOGO_MAX_BYTES;
    setLogo(usable ? file : null);
    showFieldError('logo', !usable);
  };

  const fieldBox = name => $(`[data-field="${name}"]`, form);
  function showFieldError(name, failed = false, key = ERROR_KEYS[name]) {
    setText($(`#rf-${name}-error`), failed ? key : '');
    form.elements[name]?.setAttribute?.('aria-invalid', String(failed));
    fieldBox(name).classList.toggle('has-error', failed);
  }
  /** Marks exactly the listed fields, opens the step with the first one and moves to it. */
  function showErrors(names) {
    const known = Object.keys(ERROR_KEYS);
    known.forEach(name => showFieldError(name, names.includes(name)));
    const first = known.find(name => names.includes(name));
    if (!first) return;
    const box = fieldBox(first), inStep = Number(box.closest('[data-step]').dataset.step);
    if (inStep !== step) showStep(inStep, false);
    const control = $('input:not([hidden]), select, textarea, button', box);
    control.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center' });
  }
  form.addEventListener('input', event => {
    if (event.target.name === 'description') syncCount();
    if (['opens', 'closes', 'open24'].includes(event.target.name)) { showFieldError('hours'); syncHours(); } else if (ERROR_KEYS[event.target.name]) showFieldError(event.target.name);
  });

  function showStep(next, focus = true) {
    step = next;
    $$('[data-step]', form).forEach(part => { part.hidden = Number(part.dataset.step) !== step; });
    $$('[data-step-pill]', form).forEach(pill => {
      const number = Number(pill.dataset.stepPill);
      pill.classList.toggle('done', number < step);
      if (number === step) pill.setAttribute('aria-current', 'step'); else pill.removeAttribute('aria-current');
    });
    setText(formError, '');
    if (!focus) return;
    window.scrollTo({ top: 0, behavior: 'instant' });
    $(`#regStep${step}Title`).focus({ preventScroll: true });
  }

  function readValues() {
    const text = name => form.elements[name].value;
    const isHealth = text('category') === 'Doctors & Health';
    const isDoctor = isHealth && text('healthProviderType') === 'Doctor / Medical Practitioner';
    return {
      ...Object.fromEntries(['name', 'category', 'businessType', 'brNumber', 'yearEstablished', 'description', 'ownerName', 'email', 'password', 'phone', 'district', 'town', 'address', 'website'].map(name => [name, text(name)])),
      healthProviderType: isHealth ? text('healthProviderType') : '',
      slmcNumber: isDoctor ? text('slmcNumber') : '',
      doctorSpecialty: isDoctor ? text('doctorSpecialty') : '',
      doctorQualifications: isDoctor ? text('doctorQualifications') : '',
      channelingFee: isDoctor ? text('channelingFee') : '',
      doctorTreats: isDoctor ? text('doctorTreats') : '',
      doctorHospital: isDoctor ? text('doctorHospital') : '',
      hours: readHours(),
      payments: $$('[name=payments]:checked', form).map(input => input.value),
    };
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (submitting) return;
    submitting = true;
    setText(formError, '');
    try {
      if (!rules) await loadRules().catch(() => {});
      if (!rules) { setText(formError, 'regFailed'); return; }
      const values = readValues();
      const result = rules.registrationSchema.safeParse(values);
      const invalid = result.success ? [] : [...new Set(result.error.issues.map(issue => String(issue.path[0])))];
      const relevant = step === 1 ? invalid.filter(name => rules.BUSINESS_STEP.includes(name)) : invalid;
      showErrors(relevant);
      if (relevant.length) return;
      if (step === 1) { showStep(2); return; }

      const body = new FormData();
      body.set('data', JSON.stringify(values));
      if (logo) body.set('logo', logo);
      const submitButton = $('#registerSubmit');
      setBusy(submitButton, true, 'regSending', 'regSubmit');
      $('#registerBack').disabled = true;
      form.setAttribute('aria-busy', 'true');
      const { status, body: reply } = await send('/api/businesses', { method: 'POST', body }, 120); // a logo can take a while on mobile data
      setBusy(submitButton, false, 'regSending', 'regSubmit');
      $('#registerBack').disabled = false;
      form.removeAttribute('aria-busy');

      // The success screen appears only when the server says the record was saved, and shows what it saved.
      if (status === 201 && reply.id && reply.business) { showDone(reply); return; }
      const { code, fields = [] } = reply.error || {};
      if (code === 'invalid') showErrors(fields);
      if (code === 'email_taken') { showErrors(['email']); showFieldError('email', true, 'errEmailTaken'); }
      setText(formError, { invalid: 'regInvalid', email_taken: 'errEmailTaken', duplicate: 'regDuplicate', too_many: 'regTooMany', too_large: 'errLogo' }[code] || 'regFailed');
    } finally {
      submitting = false;
    }
  };
  $('#registerBack').onclick = () => showStep(1);

  let saved = null;
  /** The stored business type, or its Sinhala name as the form shows it. */
  const typeLabel = value => document.documentElement.lang === 'si'
    ? [...form.elements.businessType.options].find(option => option.value === value)?.textContent || value : value;
  function renderSummary() {
    if (!saved) return;
    const { business: b } = saved;
    $('#registerSummary').innerHTML = [
      ['rfName', b.name],
      ['sumCategory', `${catLabel(b.category)} · ${typeLabel(b.businessType)}`],
      ['sumOwner', b.ownerName],
      ['sumEmail', b.email],
      ['sumLocation', t('regTownIn').replace('{town}', b.town).replace('{district}', b.district)],
      ['sumStatus', t('regPending')],
    ].map(([key, value]) => `<div><dt>${esc(t(key))}</dt><dd>${esc(value)}</dd></div>`).join('');
  }
  function showDone(reply) {
    saved = reply;
    saveHint('registered');
    renderSummary();
    $('#registerLogoNote').hidden = reply.logo !== 'unavailable';
    $('#loginEmail').value = reply.business.email;
    form.reset(); // also clears the password
    setLogo(null);
    townTouched = false;
    $$('[data-day]', form).forEach(day => day.setAttribute('aria-pressed', String(day.dataset.day !== 'sun')));
    syncCount();
    syncHours();
    syncHealthFields();
    showStep(1, false);
    form.hidden = true;
    done.hidden = false;
    window.scrollTo({ top: 0, behavior: 'instant' });
    $('#registerDoneTitle').focus({ preventScroll: true });
  }
  /** `category` starts the form with that category chosen, when the visitor comes from its page. */
  function openRegister(category) {
    form.hidden = false;
    done.hidden = true;
    if (category) { form.elements.category.value = category; showFieldError('category'); syncHealthFields(); }
    suggestTown();
    showView('register');
    $(`#regStep${step}Title`).focus({ preventScroll: true });
    loadRules().catch(() => {}); // tried again on submit
  }

  /* ---------- Sign in ---------- */
  const loginForm = $('#loginForm'), loginError = $('#loginError'), loginStatus = $('#loginStatus');
  let account = null, signingIn = false;
  function renderStatus() {
    loginStatus.hidden = !account;
    if (!account) return;
    loginStatus.dataset.status = account.status;
    const key = account.status === 'pending' ? 'loginPending' : 'loginRejected';
    loginStatus.innerHTML = `<b>${esc(t(`${key}Title`))}</b><p>${esc(t(key).replace('{name}', () => account.name || t('loginYourBusiness')))}</p>`;
  }
  function openLogin(status = null) {
    account = status;
    renderStatus();
    setText(loginError, '');
    showView('login');
    $('#loginTitle').focus({ preventScroll: true });
  }
  loginForm.onsubmit = async event => {
    event.preventDefault();
    if (signingIn) return;
    account = null;
    renderStatus();
    const email = loginForm.elements.email.value.trim(), password = loginForm.elements.password.value;
    if (!email || !password) { setText(loginError, 'loginMissing'); return; }
    setText(loginError, '');
    signingIn = true;
    setBusy($('#loginSubmit'), true, 'loginBusy', 'loginSubmit');
    const { status, body } = await send('/api/owner/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    if (status === 200 && body.status === 'approved') {
      loginForm.elements.password.value = '';
      if (![200, 403].includes(await loadDashboard())) setText(loginError, 'loginFailed');
    } else if (status === 200) {
      loginForm.elements.password.value = '';
      saveHint('registered');
      account = body;
      renderStatus();
    } else {
      setText(loginError, { 400: 'loginBad', 401: 'loginBad', 429: 'loginTooMany' }[status] || 'loginFailed');
    }
    signingIn = false;
    setBusy($('#loginSubmit'), false, 'loginBusy', 'loginSubmit');
  };

  /* ---------- Dashboard ---------- */
  let business = null, opening = false, activeDashTab = 'overview';
  /** Shows the dashboard when the server confirms a signed-in, approved owner. Returns the server's status code. */
  async function loadDashboard() {
    const { status, body } = await send('/api/owner/business');
    if (status === 200) {
      business = body.business;
      logoMessage = null;
      servicesFailed = false;
      servicesForm.reset();
      saveHint('signed-in');
      renderDashboard();
      setDashTab(activeDashTab);
      vacancies.load();
      showView('dashboard');
    } else if (status === 401) {
      business = null;
    } else if (status === 403) {
      business = null;
      saveHint('registered');
      openLogin({ status: body.error?.code === 'rejected' ? 'rejected' : 'pending', name: '' });
    }
    return status;
  }
  /** Sends someone without a session to sign in, or to register first when this browser has no account yet. */
  function askToSignIn(registered) {
    if (registered) openLogin(); else openRegister();
    toast(t(registered ? 'dashNeedsLogin' : 'dashNeedsAccount'));
  }
  /** What every "Business dashboard" button does. A tab named here also opens after signing in. */
  async function openDashboard(tab) {
    if (opening) return;
    opening = true;
    if (tab) activeDashTab = tab;
    const hint = readHint(), signedIn = Boolean(business) || hint === 'signed-in';
    // Without a sign-in here the right page opens at once. The server is still asked, because only it can be sure.
    if (!signedIn) askToSignIn(Boolean(hint));
    const buttons = $$('[data-open-dashboard]');
    buttons.forEach(button => button.setAttribute('aria-busy', 'true'));
    const status = await loadDashboard();
    buttons.forEach(button => button.removeAttribute('aria-busy'));
    opening = false;
    if (!signedIn || status === 200 || status === 403) return;
    if (status === 401) { saveHint('registered'); askToSignIn(true); } else toast(t('loginFailed'));
  }

  const details = b => [
    ['rfName', b.name], ['rfCategory', catLabel(b.category)],
    ['rfHealthProvider', b.healthProviderType], ['rfSpecialty', b.doctorSpecialty],
    ['rfQualifications', b.doctorQualifications], ['rfChannelingFee', b.channelingFee && `LKR ${Number(b.channelingFee).toLocaleString()}`],
    ['rfTreats', b.doctorTreats], ['rfHospital', b.doctorHospital],
    ['rfHours', b.hours && formatHours(b.hours, hoursText())],
    ['rfPhone', formatPhone(b.phone)], ['rfAddress', b.address], ['rfTown', b.town],
    ['rfPayments', b.payments.map(name => t(`pay:${name}`)).join(', ')], ['rfYear', b.yearEstablished],
    ['dashServices', b.services?.join(', ')], ['rfWebsite', b.website], ['rfDescription', b.description],
  ];
  const tasks = ['dashTask1', 'dashTask2', 'dashTask3'];
  function renderTasks() {
    const key = `kohomada-tasks-${business.id}`;
    let finished = [];
    try { finished = JSON.parse(localStorage.getItem(key)) || []; } catch { /* start with an empty list */ }
    $('#taskList').innerHTML = tasks.map(id => `<label class="task-row"><input type="checkbox" value="${id}"${finished.includes(id) ? ' checked' : ''}><span>${esc(t(id))}</span></label>`).join('');
    const count = finished.filter(id => tasks.includes(id)).length;
    $('#taskCount').textContent = t('dashTaskCount').replace('{done}', count).replace('{all}', tasks.length);
    $('#taskProgress').style.width = `${count / tasks.length * 100}%`;
    $$('#taskList input').forEach(input => input.onchange = () => {
      try { localStorage.setItem(key, JSON.stringify($$('#taskList input:checked').map(item => item.value))); } catch { /* keep going */ }
      renderTasks();
    });
  }
  function renderDashboard() {
    if (!business) return;
    const b = business, initials = b.name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toUpperCase();
    $('#dashBizHeading').textContent = $('#dashBizName').textContent = b.name;
    const avatarSrc = b.logoUrl || b.profileImage;
    $('#dashBizLogo').innerHTML = avatarSrc ? `<img src="${esc(avatarSrc)}" alt="">` : esc(initials);
    $('#dashBizLoc').textContent = [b.town, DISTRICT_OF[b.town]].filter(Boolean).join(', ');
    const hasSocial = Boolean(b.socialLinks && Object.values(b.socialLinks).some(Boolean));
    const parts = [b.description, b.hours, b.payments.length, b.yearEstablished, b.website || hasSocial, b.logoUrl, b.profileImage, b.services?.length, b.photos?.length, b.promotions?.length];
    const complete = Math.round(parts.filter(Boolean).length / parts.length * 100);
    $('#dashCompTitle').textContent = t('dashComplete').replace('{percent}', complete);
    $('#dashCompBar').style.width = `${complete}%`;
    renderTasks();
    renderLogoEditor();
    renderProfileEditor();
    renderPromoEditor();
  }

  /** Resizes an uploaded image into a compact WebP/JPEG data URL for fast persistence. */
  function compressImage(file, maxWidth = 960, quality = 0.8) {
    return new Promise((resolve, reject) => {
      if (!LOGO_TYPES.includes(file.type) || file.size > 6 * 1024 * 1024) {
        reject(new Error('Use a PNG, JPG, or WebP image under 6 MB.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / Math.max(img.width, img.height, 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function saveOwnerMedia(patch, successMsg) {
    if (!business) return false;
    const { status, body } = await send('/api/owner/business', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }, 60);
    if (status === 200 && body.business) {
      business = body.business;
      listingChanged();
      renderDashboard();
      toast(successMsg);
      return true;
    }
    toast(body.error?.message || 'Could not save changes. Please check your inputs and try again.');
    return false;
  }

  /* The logo has an address of its own: the server keeps the file in Cloudinary, as it does at registration. */
  const logoPreview = $('#dashLogoPreview'), dashLogoInput = $('#dashLogoInput'), logoChoose = $('#dashLogoChoose'), dashLogoRemove = $('#dashLogoRemove'), logoStatus = $('#dashLogoStatus');
  let logoBusy = false, logoMessage = null; // [translation key, whether it is an error]
  function renderLogoEditor() {
    const message = logoMessage ?? (logoReady ? null : ['dashLogoSoon', false]), label = $('span', logoChoose);
    if (!logoBusy) logoPreview.innerHTML = business.logoUrl ? `<img src="${esc(business.logoUrl)}" alt="${esc(fill('logoAlt', { name: business.name }))}">` : `<span>${esc(t('dashLogoNone'))}</span>`;
    logoPreview.setAttribute('aria-busy', String(logoBusy));
    label.dataset.i18n = business.logoUrl ? 'dashLogoReplace' : 'dashLogoUpload';
    label.textContent = t(label.dataset.i18n);
    logoChoose.disabled = logoBusy || !logoReady;
    dashLogoRemove.disabled = logoBusy;
    dashLogoRemove.hidden = !business.logoUrl;
    logoStatus.textContent = message ? t(message[0]) : '';
    logoStatus.classList.toggle('is-error', Boolean(message?.[1]));
  }
  const showLogoMessage = (key, failed = false) => { logoMessage = [key, failed]; if (business) renderLogoEditor(); };
  /** Saves a new logo, or removes the one that is there when no file is given. */
  async function saveOwnerLogo(file) {
    if (logoBusy || !business) return;
    let preview = '';
    logoBusy = true;
    const body = new FormData();
    if (file) {
      body.set('data', '{}');
      body.set('logo', file);
      preview = URL.createObjectURL(file);
      logoPreview.innerHTML = `<img src="${preview}" alt="">`;
    }
    showLogoMessage(file ? 'dashLogoSaving' : 'dashLogoRemoving');
    const { status, body: reply } = await send('/api/owner/business/logo', file ? { method: 'POST', body } : { method: 'DELETE' }, 90); // a logo can take a while on mobile data
    logoBusy = false;
    URL.revokeObjectURL(preview);
    if (status === 200 && business) {
      business = reply.business;
      logoMessage = [file ? 'dashLogoSaved' : 'dashLogoRemoved', false];
      renderDashboard();
      listingChanged();
    } else showLogoMessage({ 400: 'errLogo', 401: 'dashNeedsLogin', 413: 'errLogo', 429: 'dashLogoTooMany' }[status] ?? 'dashLogoFailed', true);
    if (document.activeElement === document.body) logoChoose.focus({ preventScroll: true }); // the button that was pressed went off or away
  }
  logoChoose.onclick = () => dashLogoInput.click();
  dashLogoRemove.onclick = () => saveOwnerLogo(null);
  dashLogoInput.onchange = () => {
    const file = dashLogoInput.files[0];
    dashLogoInput.value = '';
    if (!file) return;
    if (LOGO_TYPES.includes(file.type) && file.size <= LOGO_MAX_BYTES) saveOwnerLogo(file); else showLogoMessage('errLogo', true);
  };

  const servicesForm = $('#dashServicesForm'), servicesInput = $('#dashServices'), servicesError = $('#dashServicesError');
  let servicesFailed = false;
  function renderServices() {
    $('#dashServicesHint').textContent = fill('dashServicesHint', { max: SERVICES_MAX });
    servicesInput.defaultValue = (business.services ?? []).join(', '); // leaves text alone that is typed but not saved yet
    servicesInput.setAttribute('aria-invalid', String(servicesFailed));
    servicesError.hidden = !servicesFailed;
    servicesError.textContent = servicesFailed ? fill('dashServicesError', { max: SERVICES_MAX, length: SERVICE_NAME_MAX }) : '';
  }
  servicesInput.oninput = () => { servicesFailed = false; renderServices(); };
  servicesForm.onsubmit = async event => {
    event.preventDefault();
    const services = servicesInput.value.split(',').map(name => name.replace(/\s+/g, ' ').trim()).filter(Boolean);
    servicesFailed = services.length > SERVICES_MAX || services.some(name => name.length < 2 || name.length > SERVICE_NAME_MAX);
    renderServices();
    if (!servicesFailed && await saveOwnerMedia({ services }, t('dashServicesSaved'))) servicesForm.reset(); // shows what was stored
  };

  const profileImgPreview = $('#dashProfileImgPreview'), profileImgInput = $('#dashProfileImgInput'), profileImgRemove = $('#dashProfileImgRemove');
  const socialForm = $('#dashSocialForm'), galleryInput = $('#dashGalleryInput'), galleryGrid = $('#dashGalleryGrid');
  const promoForm = $('#dashPromoForm'), promoBannerInput = $('#dashPromoBannerInput'), promoBannerPreview = $('#dashPromoBannerPreview'), promoBannerClear = $('#dashPromoBannerClear'), promoList = $('#dashPromoList');
  let pendingPromoBanner = null;

  function renderProfileEditor() {
    if (!business) return;
    renderServices();
    if (profileImgPreview) {
      profileImgPreview.innerHTML = business.profileImage
        ? `<img src="${esc(business.profileImage)}" alt="${esc(business.name)} profile image">`
        : '<span>No image</span>';
      if (profileImgRemove) profileImgRemove.hidden = !business.profileImage;
    }
    if (socialForm) {
      const s = business.socialLinks || {};
      ['facebook', 'instagram', 'tiktok', 'youtube', 'bookingUrl'].forEach(key => {
        if (socialForm.elements[key]) socialForm.elements[key].value = s[key] || '';
      });
    }
    if (galleryGrid) {
      const photos = business.photos || [];
      galleryGrid.innerHTML = photos.length
        ? photos.map((src, idx) => `<div class="dash-gallery-item"><img src="${esc(src)}" alt="Business photo ${idx + 1}"><button type="button" class="dash-remove-chip" data-remove-photo="${idx}" aria-label="Remove photo">&times;</button>${photos.length > 1 ? `<div class="dash-gallery-move">${[[-1, 'dashPhotoEarlier'], [1, 'dashPhotoLater']].map(([by, key]) => `<button type="button" data-move-photo="${idx}" data-by="${by}" aria-label="${esc(fill(key, { number: idx + 1 }))}"${photos[idx + by] ? '' : ' disabled'}><svg class="i" aria-hidden="true"><use href="#i-chevron"/></svg></button>`).join('')}</div>` : ''}</div>`).join('')
        : '<p class="dash-empty-note">No photos added yet. Upload photos to enable the Photos tab on your public profile.</p>';
      $$('[data-remove-photo]', galleryGrid).forEach(btn => btn.onclick = async () => {
        const idx = Number(btn.dataset.removePhoto);
        const next = (business.photos || []).filter((_, i) => i !== idx);
        await saveOwnerMedia({ photos: next }, 'Photo removed');
      });
      $$('[data-move-photo]', galleryGrid).forEach(button => button.onclick = async () => {
        const from = Number(button.dataset.movePhoto), to = from + Number(button.dataset.by), next = [...business.photos];
        [next[from], next[to]] = [next[to], next[from]];
        $$('[data-move-photo]', galleryGrid).forEach(other => { other.disabled = true; });
        const saved = await saveOwnerMedia({ photos: next }, t('dashPhotosOrdered'));
        if (!saved) renderProfileEditor();
        const buttons = $$(`[data-move-photo="${saved ? to : from}"]:enabled`, galleryGrid); // the grid was drawn again, so the focus goes back to the same photo
        (buttons.find(other => other.dataset.by === button.dataset.by) ?? buttons[0])?.focus({ preventScroll: true });
      });
    }
  }

  function renderPromoEditor() {
    if (!business || !promoList) return;
    const promos = business.promotions || [];
    promoList.innerHTML = promos.length
      ? promos.map(p => `<article class="dash-promo-card">
          ${p.bannerUrl ? `<img class="dash-promo-thumb" src="${esc(p.bannerUrl)}" alt="${esc(p.title)}">` : ''}
          <div class="dash-promo-body">
            <div class="dash-promo-top">
              <strong>${esc(p.title)}</strong>
              ${p.badge ? `<span class="dash-promo-badge">${esc(p.badge)}</span>` : ''}
            </div>
            ${p.note ? `<p>${esc(p.note)}</p>` : ''}
          </div>
          <button type="button" class="btn btn-white dash-promo-del" data-remove-promo="${esc(p.id)}">Remove</button>
        </article>`).join('')
      : '<p class="dash-empty-note">No promotion banners yet. Add your first offer above to display it on your public profile.</p>';
    $$('[data-remove-promo]', promoList).forEach(btn => btn.onclick = async () => {
      const next = (business.promotions || []).filter(item => item.id !== btn.dataset.removePromo);
      await saveOwnerMedia({ promotions: next }, 'Promotion removed');
    });
  }

  $('#dashProfileImgChoose')?.addEventListener('click', () => profileImgInput?.click());
  profileImgInput?.addEventListener('change', async () => {
    const file = profileImgInput.files?.[0];
    profileImgInput.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImage(file, 960, 0.82);
      await saveOwnerMedia({ profileImage: dataUrl }, 'Profile image updated');
    } catch (error) {
      toast(error.message || 'Could not upload image');
    }
  });
  profileImgRemove?.addEventListener('click', async () => {
    await saveOwnerMedia({ profileImage: null }, 'Profile image removed');
  });

  socialForm?.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(socialForm);
    const socialLinks = {
      facebook: String(data.get('facebook') || '').trim() || null,
      instagram: String(data.get('instagram') || '').trim() || null,
      tiktok: String(data.get('tiktok') || '').trim() || null,
      youtube: String(data.get('youtube') || '').trim() || null,
      bookingUrl: String(data.get('bookingUrl') || '').trim() || null,
    };
    await saveOwnerMedia({ socialLinks }, 'Social media links saved');
  });

  $('#dashGalleryAdd')?.addEventListener('click', () => galleryInput?.click());
  galleryInput?.addEventListener('change', async () => {
    const files = [...(galleryInput.files || [])];
    galleryInput.value = '';
    if (!files.length || !business) return;
    const current = business.photos || [];
    const remaining = Math.max(0, 8 - current.length);
    if (!remaining) { toast('You can upload up to 8 photos.'); return; }
    try {
      const encoded = await Promise.all(files.slice(0, remaining).map(file => compressImage(file, 900, 0.78)));
      await saveOwnerMedia({ photos: [...current, ...encoded] }, `${encoded.length} photo(s) added`);
    } catch (error) {
      toast(error.message || 'Could not upload photos');
    }
  });

  $('#dashPromoBannerChoose')?.addEventListener('click', () => promoBannerInput?.click());
  promoBannerInput?.addEventListener('change', async () => {
    const file = promoBannerInput.files?.[0];
    promoBannerInput.value = '';
    if (!file) return;
    try {
      pendingPromoBanner = await compressImage(file, 960, 0.8);
      if (promoBannerPreview) promoBannerPreview.innerHTML = `<img src="${esc(pendingPromoBanner)}" alt="Promotion banner preview">`;
      if (promoBannerClear) promoBannerClear.hidden = false;
    } catch (error) {
      toast(error.message || 'Could not load banner image');
    }
  });
  promoBannerClear?.addEventListener('click', () => {
    pendingPromoBanner = null;
    if (promoBannerPreview) promoBannerPreview.innerHTML = '<span>No banner selected</span>';
    promoBannerClear.hidden = true;
  });

  promoForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!business) return;
    const current = business.promotions || [];
    if (current.length >= 6) { toast('You can add up to 6 active promotions.'); return; }
    const data = new FormData(promoForm);
    const title = String(data.get('title') || '').trim();
    const badge = String(data.get('badge') || '').trim() || null;
    const note = String(data.get('note') || '').trim() || null;
    if (title.length < 2) { toast('Enter a promotion title.'); return; }
    const promo = { id: `promo-${Date.now().toString(36)}`, title, badge, note, bannerUrl: pendingPromoBanner };
    const ok = await saveOwnerMedia({ promotions: [promo, ...current] }, 'Promotion banner added');
    if (ok) {
      promoForm.reset();
      pendingPromoBanner = null;
      if (promoBannerPreview) promoBannerPreview.innerHTML = '<span>No banner selected</span>';
      if (promoBannerClear) promoBannerClear.hidden = true;
    }
  });

  const showDetails = () => openModal(business.name, t('ownerSubmitted'),
    `<dl class="detail-list">${details(business).filter(([, value]) => value).map(([key, value]) => `<div><dt>${esc(t(key))}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl>`, '', t('ok'));

  $('#completeProfile').onclick = showDetails;
  $('#openPublicProfile').onclick = () => openListing(business);
  $('#dashViewPublicFromProfile')?.addEventListener('click', () => openListing(business));
  $('#refreshTips').onclick = () => openDashboard();
  $('#reviewsAction').onclick = () => openModal(t('dashReviewsTitle'), t('reviewsClosed'), '', '', t('ok'));
  $('#ownerSignOut').onclick = async () => {
    const { status } = await send('/api/owner/logout', { method: 'POST' });
    if (status !== 200) { toast(t('loginFailed')); return; }
    business = null;
    saveHint('registered');
    showHome();
    toast(t('signedOut'));
  };
  const vacancies = initVacancies({ $, $$, esc, t, toast, send, setText, setBusy });
  function setDashTab(tab) {
    activeDashTab = tab || 'overview';
    $$('.dash-nav a').forEach(link => {
      const linkTab = (link.getAttribute('href') || '').replace(/^#dash-/, '');
      link.classList.toggle('dash-active', linkTab === activeDashTab);
    });
    $$('#dash-overview [data-dash-tabs]').forEach(panel => {
      const tabs = (panel.dataset.dashTabs || '').split(/\s+/).filter(Boolean);
      panel.hidden = !tabs.includes(activeDashTab);
    });
    $$('#dash-overview .dash-panels').forEach(row => {
      const visibleCount = [...row.children].filter(child => !child.hidden).length;
      row.hidden = visibleCount === 0;
      row.classList.toggle('dash-panels-single', visibleCount === 1);
    });
  }

  $$('.dash-nav a').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    const tab = (link.getAttribute('href') || '').replace(/^#dash-/, '');
    setDashTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  setDashTab('overview');

  $$('[data-open-dashboard]').forEach(button => button.onclick = () => openDashboard(button.dataset.openDashboard));
  $$('[data-open-login]').forEach(button => button.onclick = () => openLogin());
  $$('[data-open-register]').forEach(button => button.onclick = () => openRegister(button.dataset.openRegister));
  $$('[data-go-home]').forEach(button => button.onclick = showHome);
  syncLoginButtons();
  suggestTown();
  syncHours();
  syncHealthFields();

  return {
    openRegister, openDashboard,
    /** Redraws the parts that are not plain translated text. */
    onLanguage() { $('.auth-pill').title = t('navLogin'); syncHours(); renderSummary(); renderStatus(); renderDashboard(); vacancies.draw(); },
  };
}
