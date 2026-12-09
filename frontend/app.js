const $ = (id) => document.getElementById(id);
let lastShort = '';

async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, { headers: { 'Content-Type': 'application/json' }, ...options });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.status === 204 ? null : res.json();
}

function showError(msg) {
  $('error').textContent = msg || '';
  $('error').hidden = !msg;
}

const shortUrl = (code) => `${location.origin}/r/${code}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function render(links) {
  const list = $('links');
  list.innerHTML = '';
  const clicks = links.reduce((sum, l) => sum + l.clicks, 0);
  $('totals').textContent = links.length ? `${plural(links.length, 'link')}, ${plural(clicks, 'click')}` : '';

  if (!links.length) {
    list.innerHTML = '<li class="empty">No links yet. Paste one above to make your first.</li>';
    return;
  }
  for (const l of links) {
    const li = document.createElement('li');

    const info = document.createElement('div');
    info.className = 'info';
    const a = document.createElement('a');
    a.className = 'short';
    a.href = `/r/${l.code}`;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = shortUrl(l.code).replace(/^https?:\/\//, '');
    const dest = document.createElement('span');
    dest.className = 'dest';
    dest.textContent = l.url; // textContent, never innerHTML
    dest.title = l.url;
    info.append(a, dest);

    const c = document.createElement('div');
    c.className = 'clicks';
    c.innerHTML = `${l.clicks}<small>${l.clicks === 1 ? 'click' : 'clicks'}</small>`;

    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = 'Delete';
    del.setAttribute('aria-label', `Delete ${l.code}`);
    del.onclick = async () => {
      try { await api(`/links/${encodeURIComponent(l.code)}`, { method: 'DELETE' }); load(); }
      catch (e) { showError(e.message); }
    };

    li.append(info, c, del);
    list.append(li);
  }
}

async function load() {
  try { render(await api('/links')); }
  catch (e) { showError(`Could not load links: ${e.message}`); }
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError('');
  try {
    const made = await api('/links', {
      method: 'POST',
      body: JSON.stringify({ url: $('url').value, code: $('code').value }),
    });
    lastShort = shortUrl(made.code);
    $('result-link').textContent = lastShort;
    $('result-link').href = made.path;
    $('result').hidden = false;
    $('copy').textContent = 'Copy link';
    $('url').value = '';
    $('code').value = '';
    load();
  } catch (err) {
    showError(err.message);
  }
});

$('copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(lastShort); $('copy').textContent = 'Copied'; }
  catch { $('copy').textContent = 'Press Ctrl+C to copy'; }
});

load();
setInterval(load, 5000); // pick up clicks made from other tabs/devices
