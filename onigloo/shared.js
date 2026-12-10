/* Onigloo shared helpers: mock auth (browser-only), header/footer, reveal, toast.
   NOTE: this is a front-end demo. Accounts live in this browser's localStorage;
   replace Auth with real API calls when a backend exists. */
(() => {
  const KEY_USERS = 'oni_users', KEY_SESSION = 'oni_session';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  async function hash(s) {
    if (window.crypto?.subtle) {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('oni:' + s));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return 'x' + h;
  }
  const Auth = {
    users: () => read(KEY_USERS, []),
    current() { const s = read(KEY_SESSION, null); if (!s) return null; return this.users().find(u => u.email === s.email) || null; },
    async register({ name, email, password, role, areas }) {
      email = email.trim().toLowerCase();
      const users = this.users();
      if (users.some(u => u.email === email)) throw new Error('An account with this email already exists. Try logging in.');
      const all = users.length;
      const user = { name: name.trim(), email, pass: await hash(password), role, areas, joined: new Date().toISOString(), waitlist: 1200 + all * 7 + Math.floor(Math.random() * 5) };
      users.push(user); write(KEY_USERS, users); write(KEY_SESSION, { email });
      return user;
    },
    async login(email, password, remember) {
      email = email.trim().toLowerCase();
      const u = this.users().find(x => x.email === email);
      if (!u || u.pass !== await hash(password)) throw new Error('Email or password is incorrect.');
      write(KEY_SESSION, { email, remember: !!remember }); return u;
    },
    update(patch) { const users = this.users(); const s = read(KEY_SESSION, null); const i = users.findIndex(u => u.email === s?.email); if (i < 0) return null; users[i] = { ...users[i], ...patch }; write(KEY_USERS, users); return users[i]; },
    logout() { localStorage.removeItem(KEY_SESSION); },
    remove() { const s = read(KEY_SESSION, null); write(KEY_USERS, this.users().filter(u => u.email !== s?.email)); this.logout(); }
  };
  window.OniAuth = Auth;

  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  window.oniInitials = initials;

  window.oniToast = (msg) => {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2600);
  };

  document.addEventListener('DOMContentLoaded', () => {
    const page = document.body.dataset.page || '';
    const u = Auth.current();
    const h = document.getElementById('oni-header');
    if (h) {
      h.className = 'oh';
      h.innerHTML = `<div class="wrap">
        <a class="brand" href="index.html"><i></i>onigloo</a>
        <nav><a href="index.html">Home</a><a href="index.html#experts">Areas</a><a href="about.html" class="${page === 'about' ? 'on' : ''}">About</a><a href="index.html#mentor">Mentors</a></nav>
        <div class="acts">${u
          ? `<a class="btn line" href="account.html">My account</a><a class="avatar" href="account.html" title="${u.name}">${initials(u.name)}</a>`
          : `<a class="btn line" href="login.html">Log in</a><a class="btn green" href="signup.html">Sign up</a>`}<button class="burger" aria-label="Open menu" aria-expanded="false"><i></i><i></i></button></div></div>`;
      const m = document.createElement('div'); m.className = 'mmenu';
      m.innerHTML = `<nav><a href="index.html">Home</a><a href="index.html#experts">Areas</a><a href="about.html">About</a>${u ? '<a href="account.html">My account</a>' : '<a href="login.html">Log in</a>'}</nav>${u ? '' : '<a class="btn light" href="signup.html">Join the waitlist</a>'}`;
      document.body.appendChild(m);
      const b = h.querySelector('.burger');
      b.addEventListener('click', () => { const o = !document.body.classList.contains('menu-open'); document.body.classList.toggle('menu-open', o); b.setAttribute('aria-expanded', o); });
    }
    const f = document.getElementById('oni-footer');
    if (f) {
      f.className = 'of';
      f.innerHTML = `<div class="wrap"><div class="cols">
        <div><a class="brand" href="index.html"><i></i>onigloo</a><p>The first social network focused on human and professional development — a streaming platform for personal growth.</p></div>
        <div><h5>Platform</h5><a href="index.html#experts">Areas</a><a href="about.html">About</a><a href="signup.html?role=instructor">Become an instructor</a></div>
        <div><h5>Account</h5><a href="signup.html">Sign up</a><a href="login.html">Log in</a><a href="account.html">My account</a></div>
        <div><h5>Community</h5><a href="area.html?a=networking">Networking</a><a href="area.html?a=share">Connect &amp; share</a><a href="area.html?a=experts">Experts</a></div>
      </div><div class="legal"><span>© ${new Date().getFullYear()} Onigloo</span><span>Designed &amp; developed by <a href="../" style="display:inline;color:var(--purple);font-weight:600">Aegon Strahlend</a></span></div></div>`;
    }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
    document.querySelectorAll('.r').forEach(el => io.observe(el));
  });
})();
