/* Automatic email from the contact form (EmailJS — works on static hosting like GitHub Pages).
   Fill these three values from your EmailJS dashboard (https://www.emailjs.com):
     publicKey  -> Account › General › Public Key
     serviceId  -> Email Services › the service connected to YOUR email account (e.g. Gmail)
     templateId -> Email Templates › the template created from outcortex/email-template.html
   In the template settings set:  To Email = {{to_email}}   Reply To = VtV.Dev@tuta.io   BCC = VtV.Dev@tuta.io
   While these are empty, the form falls back to opening the visitor's email app. */
window.OC_EMAIL = {
  publicKey: 'W9D-tcVQkZBCb5zXa',
  serviceId: 'service_v5gwlq3',
  templateId: 'template_a0hwrym'
};
