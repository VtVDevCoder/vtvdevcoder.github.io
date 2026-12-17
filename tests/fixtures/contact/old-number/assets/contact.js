/* The owner's contact, in one place. The WhatsApp number lives only in this file
   (M23 fails if it is written anywhere else in the repository): pages mark their
   links and let this script fill them.
     <a data-wa="Oi, Aegon! ...">      → href https://wa.me/<number>?text=<message>
     <span data-wa-show></span>       → the number, written for people
     <a data-email>                   → mailto: and, when empty, the address as text
   The message may change later (the page's language): the link follows it. */
(() => {
  const CONTACT = { whatsapp: '5548900001234', email: 'VtV.Dev@tuta.io' };
  window.__contact = CONTACT;
  const show = (n) => `(${n.slice(2, 4)}) ${n.slice(4, 9)}-${n.slice(9)}`;
  const fillWa = (a) => {
    const text = (a.getAttribute('data-wa') || '').trim();
    a.href = `https://wa.me/${CONTACT.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
    a.rel = 'noopener';
    a.target = '_blank';
  };
  const fill = (root) => {
    root.querySelectorAll('[data-wa]').forEach(fillWa);
    root.querySelectorAll('[data-wa-show]').forEach((el) => { el.textContent = show(CONTACT.whatsapp); });
    root.querySelectorAll('a[data-email]').forEach((a) => {
      const subject = a.getAttribute('data-email');
      a.href = `mailto:${CONTACT.email}${subject ? `?subject=${encodeURIComponent(subject)}` : ''}`;
      if (!a.textContent.trim()) a.textContent = CONTACT.email;
    });
  };
  const start = () => {
    fill(document);
    new MutationObserver((list) => list.forEach((m) => { if (m.target.matches?.('[data-wa]')) fillWa(m.target); }))
      .observe(document.body, { attributes: true, attributeFilter: ['data-wa'], subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
