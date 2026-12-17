/* Confirmation emails sent from the portfolio's demo projects (OutCortex contact
   form, Sal & Linho orders), through one EmailJS template for every origin.

   EmailJS template fields (dashboard › Email Templates › the portfolio template):
     To Email {{to_email}}   From Name {{name}}   Reply To {{reply_to}}
     Bcc {{bcc}}   Cc {{cc}}   Subject {{subject}}   Content {{{message}}}
   Content must use THREE braces: with two, EmailJS escapes the HTML and the
   visitor gets the tags as plain text.

   Each origin builds its own subject and HTML body; this file adds the shared
   footer (demo notice, the owner's contacts, portfolio and résumé) and sends.
   No library: one POST to the EmailJS REST API, made only when a form is sent. */
(() => {
  const CONFIG = {
    publicKey: 'W9D-tcVQkZBCb5zXa',
    serviceId: 'service_v5gwlq3',
    templateId: 'template_a0hwrym',
    replyTo: 'VtV.Dev@tuta.io',
    bcc: 'VtV.Dev@tuta.io', // the owner gets a copy of every email
  };
  const OWNER = {
    name: 'Aegon Strahlend',
    email: 'VtV.Dev@tuta.io',
    portfolio: 'https://vtvdevcoder.github.io/',
    // PNG at an absolute URL: e-mail clients show neither SVG nor relative paths. Dark square of its own, so it reads on any theme.
    logo: 'https://vtvdevcoder.github.io/assets/brand/email-logo.png',
    // One PDF per language (scripts/resume-text.mjs FILES); the footer links the e-mail's language.
    resume: {
      en: 'https://vtvdevcoder.github.io/Aegon-Strahlend-Resume.pdf',
      pt: 'https://vtvdevcoder.github.io/Aegon-Strahlend-Curriculo.pdf',
      es: 'https://vtvdevcoder.github.io/Aegon-Strahlend-Curriculum-ES.pdf',
    },
    instagram: 'https://www.instagram.com/aegon.dev/',
    linkedin: 'https://www.linkedin.com/in/vtvdev',
  };
  const TEXT = {
    en: {
      demo: (project) => `${project} is a demo in the portfolio of <b>${OWNER.name}</b>. Nothing was bought or booked, nothing will be charged, and no company will contact you because of this email.`,
      who: 'Built by', portfolio: 'Portfolio', resume: 'Résumé (PDF)', want: 'Want a site like this for your business? Just reply to this email.',
    },
    pt: {
      demo: (project) => `${project} é uma demonstração do portfólio de <b>${OWNER.name}</b>. Nada foi comprado de verdade, nada será cobrado e nenhuma loja vai entrar em contato por causa deste e-mail.`,
      who: 'Desenvolvido por', portfolio: 'Portfólio', resume: 'Currículo (PDF)', want: 'Quer um site assim para o seu negócio? É só responder este e-mail.',
    },
    es: {
      demo: (project) => `${project} es una demostración del portafolio de <b>${OWNER.name}</b>. No se compró nada de verdad, no se cobrará nada y ninguna tienda te contactará por este correo.`,
      who: 'Desarrollado por', portfolio: 'Portafolio', resume: 'Currículum (PDF)', want: '¿Quieres un sitio así para tu negocio? Solo responde este correo.',
    },
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const link = (href, label, color) => `<a href="${href}" style="color:${color};font-weight:600">${label}</a>`;

  function footer(lang, project, color) {
    const t = TEXT[lang] ?? TEXT.en;
    const resume = OWNER.resume[lang] ?? OWNER.resume.en;
    return `<div style="margin-top:28px;padding:18px 20px;background:#f6f6f4;border-radius:12px;font-size:14px;line-height:1.55;color:#444">
<img src="${OWNER.logo}" width="48" height="48" alt="${OWNER.name}" style="display:block;width:48px;height:48px;border:0;border-radius:10px;margin:0 0 12px">
<p style="margin:0 0 10px">${t.demo(esc(project))}</p>
<p style="margin:0 0 6px"><b>${t.who} ${OWNER.name}</b> · ${link(`mailto:${OWNER.email}`, OWNER.email, color)}</p>
<p style="margin:0 0 10px">${link(OWNER.portfolio, t.portfolio, color)} · ${link(resume, t.resume, color)} · ${link(OWNER.instagram, 'Instagram @aegon.dev', color)} · ${link(OWNER.linkedin, 'LinkedIn', color)}</p>
<p style="margin:0">${t.want}</p></div>`;
  }

  /* send({to, fromName, subject, lang, project, color, header, body, replyTo, bcc}) → Promise.
     header and body are HTML the caller already escaped. replyTo and bcc default to the
     owner (a mail to the owner sets replyTo to the visitor and bcc to ''). */
  function send({ to, fromName, subject, lang = 'en', project, color = '#222', header = '', body, replyTo = CONFIG.replyTo, bcc = CONFIG.bcc }) {
    const message = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1a1a1a">${header}
<div style="background:#fff;border:1px solid #eee;padding:28px 32px;border-radius:${header ? '0 0 16px 16px' : '16px'}">${body}${footer(lang, project, color)}</div></div>`;
    const template_params = { to_email: to, name: fromName, reply_to: replyTo, bcc, cc: '', subject, message };
    return fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ service_id: CONFIG.serviceId, template_id: CONFIG.templateId, user_id: CONFIG.publicKey, template_params }),
    }).then((r) => { if (!r.ok) throw new Error(`EmailJS ${r.status}`); });
  }

  window.portfolioEmail = { send, esc, owner: OWNER };
})();
