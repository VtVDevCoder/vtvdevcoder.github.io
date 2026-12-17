// Language and theme for the pages that sell (/ and 404).
// Language: saved choice, else the first browser language we support, else English.
// Theme: saved choice, else the system setting (CSS handles that case alone).
(() => {
  const DICT = {
    en: {
      'title.home': 'Aegon Strahlend — Full-stack developer',
      'desc.home': 'Full-stack developer in Santa Catarina, Brazil. Websites, landing pages, mobile apps and the Python back ends behind them.',
      'title.404': 'Page not found — Aegon Strahlend',
      'ui.lang': 'Language',
      'ui.toDark': 'Use dark theme',
      'ui.toLight': 'Use light theme',
      'skip': 'Skip to projects',
      'nav.label': 'Sections',
      'nav.work': 'Work',
      'nav.services': 'Services',
      'nav.hire': 'Hiring',
      'nav.story': 'Story',
      'hero.role': 'Full-stack developer in Santa Catarina, Brazil',
      'hero.pitch': 'I build websites, landing pages and mobile apps, and the Python back ends that keep them running.',
      'contact.label': 'Contact',
      'mail.contact': 'mailto:VtV.Dev@tuta.io?subject=Contact%20from%20your%20portfolio',
      'path.project': 'Start a project',
      'path.hire': "I'm hiring",
      'portrait.alt': 'Portrait of Aegon Strahlend',
      'work.h': 'Selected work',
      'work.lead': 'Two client projects, rebuilt as copies because the original sites are offline, and three demos I built from scratch: an online store, a booking site and a digital menu.',
      'work.kind': 'Client project · portfolio copy',
      'onigloo.p': 'Landing page for a social network about personal and professional growth, with a 3D igloo you can drag and click, built in three.js.',
      'onigloo.open': 'Open the Onigloo copy',
      'outcortex.p': 'Website for OutCortex LLC, a studio that builds custom websites and apps. Its logo becomes a real-time 3D object that reacts to the mouse.',
      'outcortex.open': 'Open the OutCortex copy',
      'shop.h': 'Online store',
      'shop.kind': 'Demo store · built for this portfolio',
      'shop.open': 'Open the demo store',
      'shop.p': 'Online store with two catalogues (linen clothing, semi-jewellery): filters, cart, login and checkout that sends the order to WhatsApp. Try it with your own name, colours and logo, in English, Portuguese or Spanish.',
      'booking.h': 'Online booking',
      'booking.kind': 'Demo booking site · built for this portfolio',
      'booking.p': 'Booking for barber shops, salons, nail studios and pet groomers: a customer books in five taps, the owner sees the day, marks no-shows and blocks times. Try it with your own name, colours and logo.',
      'booking.open': 'Open the booking demo',
      'nf.booking': 'Online booking demo',
      'menu.h': 'Digital menu',
      'menu.kind': 'Demo menu · built for this portfolio',
      'menu.p': 'Menu for burger bars, pizzerias and açaí shops: complete delivery orders on WhatsApp, a QR code on each table, a waiter panel on the phone and a counter panel with bills and tip jars. Try it with your own name, colours and logo.',
      'menu.open': 'Open the digital menu',
      'nf.menu': 'Digital menu demo',
      'svc.h': 'For local businesses and professionals',
      'svc.lead': "I build your company's website, your campaign page or your business app, from layout to server.",
      'svc.sites': 'Websites',
      'svc.sites.d': 'A fast company website that works well on phones and shows who you are and how to find you.',
      'svc.landing': 'Landing pages',
      'svc.landing.d': 'One page focused on a product or campaign, built to turn visits into contacts.',
      'svc.apps': 'Mobile apps',
      'svc.apps.d': "An Android and iPhone app built with React Native, connected to your business's systems.",
      'svc.price': 'Priced per project: tell me what you need and I will reply with a timeline and a price.',
      'svc.email': 'Ask for a quote by email',
      'mail.quote': 'mailto:VtV.Dev@tuta.io?subject=Quote%20request%20from%20your%20portfolio',
      'svc.ig': 'Message me on Instagram',
      'svc.wa': 'Message me on WhatsApp',
      'svc.local': 'Small business in São José or Greater Florianópolis? See the demos and prices (in Portuguese)',
      'wa.msg': 'Hi Aegon, I saw your portfolio and would like to talk.',
      'wa.quote': 'Hi Aegon, I saw your portfolio and would like a quote.',
      'hire.h': 'For recruiters',
      'hire.lead': 'Full-stack developer focused on Python and Django back ends and React with TypeScript front ends: REST APIs, relational data modelling, Docker and Git Flow.',
      'hire.stack': 'Stack',
      'sk.lang': 'Languages',
      'sk.back': 'Back end',
      'sk.back.d': 'Django, Django REST Framework, JWT, microservices',
      'sk.front': 'Front end',
      'sk.front.d': 'React, Vite, accessibility, Core Web Vitals',
      'sk.mobile': 'Mobile, games',
      'sk.db': 'Databases',
      'sk.db.d': 'PostgreSQL, MySQL, indexing, query tuning',
      'sk.tools': 'Tools',
      'hire.xp': 'Experience',
      'xp.1': 'Full-Stack Developer, OutCortex LLC',
      'xp.1.d': 'Jan 2024 – Mar 2026',
      'xp.2': 'Back-End Developer, Onigloo',
      'xp.2.d': 'Feb 2025 – Jan 2026',
      'xp.3': 'Full-Stack Web Developer, SBCelulares',
      'xp.3.d': 'Jul 2024 – Apr 2025',
      'xp.4': 'Software Developer, Habitato Sofas (with UFSC)',
      'xp.4.d': 'Feb 2023 – Oct 2024',
      'xp.5': 'Full-Stack Developer, freelance',
      'xp.5.d': 'Mar 2016 – Apr 2020',
      'hire.cv': 'Download résumé (PDF)',
      'hire.cv.href': '/Aegon-Strahlend-Resume.pdf',
      'hire.li': 'See LinkedIn profile',
      'story.h': 'The long version',
      'story.lead': 'From a first Hello World to a full-stack career, told as an interactive page with a small game.',
      'story.link': 'Read my story',
      'nf.h': 'This page went missing. Like the cat.',
      'nf.lead': 'The link may be cut short or the page may have moved. These are the pages that exist:',
      'nf.home': 'Portfolio: work, services and résumé',
      'nf.story': 'My story',
      'nf.onigloo': 'Onigloo, portfolio copy',
      'nf.outcortex': 'OutCortex, portfolio copy',
      'nf.shop': 'Online store demo',
      'nf.pre': 'Looking for me? Write to',
      'nf.mid': 'or find me on',
    },
    pt: {
      'title.home': 'Aegon Strahlend — Desenvolvedor full-stack',
      'desc.home': 'Desenvolvedor full-stack em Santa Catarina. Sites, landing pages, apps e os back ends em Python por trás deles.',
      'title.404': 'Página não encontrada — Aegon Strahlend',
      'ui.lang': 'Idioma',
      'ui.toDark': 'Usar tema escuro',
      'ui.toLight': 'Usar tema claro',
      'skip': 'Pular para os projetos',
      'nav.label': 'Seções',
      'nav.work': 'Projetos',
      'nav.services': 'Serviços',
      'nav.hire': 'Recrutadores',
      'nav.story': 'História',
      'hero.role': 'Desenvolvedor full-stack em Santa Catarina',
      'hero.pitch': 'Crio sites, landing pages e apps, e os back ends em Python que mantêm tudo funcionando.',
      'contact.label': 'Contato',
      'mail.contact': 'mailto:VtV.Dev@tuta.io?subject=Contato%20pelo%20portf%C3%B3lio',
      'path.project': 'Começar um projeto',
      'path.hire': 'Quero contratar',
      'portrait.alt': 'Retrato de Aegon Strahlend',
      'work.h': 'Projetos selecionados',
      'work.lead': 'Dois projetos para clientes, refeitos como cópias porque os sites originais saíram do ar, e três demonstrações que criei do zero: uma loja virtual, uma agenda online e um cardápio digital.',
      'work.kind': 'Projeto para cliente · cópia de portfólio',
      'onigloo.p': 'Landing page de uma rede social sobre crescimento pessoal e profissional, com um iglu 3D que você arrasta e clica, feito em three.js.',
      'onigloo.open': 'Abrir a cópia do Onigloo',
      'outcortex.p': 'Site da OutCortex LLC, um estúdio que cria sites e apps sob medida. O logo vira um objeto 3D em tempo real que reage ao mouse.',
      'outcortex.open': 'Abrir a cópia da OutCortex',
      'shop.h': 'Loja online',
      'shop.kind': 'Loja de demonstração · feita para este portfólio',
      'shop.open': 'Abrir a loja de demonstração',
      'shop.p': 'Loja virtual com dois catálogos (roupas de linho, semijoias): filtros, carrinho, login e finalização que envia o pedido para o WhatsApp. Teste com o seu nome, suas cores e seu logo, em português, inglês ou espanhol.',
      'booking.h': 'Agenda online',
      'booking.kind': 'Agenda de demonstração · feita para este portfólio',
      'booking.p': 'Agendamento para barbearias, salões, nail designers e banho e tosa: o cliente marca em cinco toques, o dono vê o dia, marca faltas e bloqueia horários. Teste com o seu nome, suas cores e seu logo.',
      'booking.open': 'Abrir a agenda de demonstração',
      'nf.booking': 'Agenda online de demonstração',
      'menu.h': 'Cardápio digital',
      'menu.kind': 'Cardápio de demonstração · feito para este portfólio',
      'menu.p': 'Cardápio para hamburguerias, pizzarias e açaiterias: pedido de delivery completo no WhatsApp, QR code em cada mesa, painel do garçom no celular e painel do balcão com contas e potinhos de gorjeta. Teste com o seu nome, suas cores e seu logo.',
      'menu.open': 'Abrir o cardápio digital',
      'nf.menu': 'Cardápio digital de demonstração',
      'svc.h': 'Para empresas e profissionais da região',
      'svc.lead': 'Faço o site da sua empresa, a página da sua campanha ou o app do seu negócio, do layout ao servidor.',
      'svc.sites': 'Sites',
      'svc.sites.d': 'Site institucional rápido, que funciona bem no celular e mostra quem você é e como te encontrar.',
      'svc.landing': 'Landing pages',
      'svc.landing.d': 'Uma página focada em um produto ou campanha, feita para transformar visitas em contatos.',
      'svc.apps': 'Apps mobile',
      'svc.apps.d': 'Aplicativo para Android e iPhone com React Native, ligado ao sistema do seu negócio.',
      'svc.price': 'Preço sob orçamento: conte o que você precisa e eu respondo com prazo e valor.',
      'svc.email': 'Pedir orçamento por e-mail',
      'mail.quote': 'mailto:VtV.Dev@tuta.io?subject=Or%C3%A7amento%20pelo%20portf%C3%B3lio',
      'svc.ig': 'Falar pelo Instagram',
      'svc.wa': 'Falar no WhatsApp',
      'svc.local': 'Tem um negócio em São José ou na Grande Florianópolis? Veja as demonstrações e os preços',
      'wa.msg': 'Oi, Aegon! Vi seu portfólio e quero conversar.',
      'wa.quote': 'Oi, Aegon! Vi seu portfólio e quero um orçamento.',
      'hire.h': 'Para recrutadores',
      'hire.lead': 'Desenvolvedor full-stack com foco em back ends com Python e Django e front ends com React e TypeScript: APIs REST, modelagem de dados relacional, Docker e Git Flow.',
      'hire.stack': 'Stack',
      'sk.lang': 'Linguagens',
      'sk.back': 'Back end',
      'sk.back.d': 'Django, Django REST Framework, JWT, microsserviços',
      'sk.front': 'Front end',
      'sk.front.d': 'React, Vite, acessibilidade, Core Web Vitals',
      'sk.mobile': 'Mobile, jogos',
      'sk.db': 'Bancos de dados',
      'sk.db.d': 'PostgreSQL, MySQL, índices, otimização de consultas',
      'sk.tools': 'Ferramentas',
      'hire.xp': 'Experiência',
      'xp.1': 'Desenvolvedor Full-Stack, OutCortex LLC',
      'xp.1.d': 'jan 2024 – mar 2026',
      'xp.2': 'Desenvolvedor Back-End, Onigloo',
      'xp.2.d': 'fev 2025 – jan 2026',
      'xp.3': 'Desenvolvedor Web Full-Stack, SBCelulares',
      'xp.3.d': 'jul 2024 – abr 2025',
      'xp.4': 'Desenvolvedor de Software, Habitato Sofás (com a UFSC)',
      'xp.4.d': 'fev 2023 – out 2024',
      'xp.5': 'Desenvolvedor Full-Stack, freelancer',
      'xp.5.d': 'mar 2016 – abr 2020',
      'hire.cv': 'Baixar currículo (PDF)',
      'hire.cv.href': '/Aegon-Strahlend-Curriculo.pdf',
      'hire.li': 'Ver perfil no LinkedIn',
      'story.h': 'A versão longa',
      'story.lead': 'Do primeiro Hello World a uma carreira full-stack, contado numa página interativa com um pequeno jogo (em inglês).',
      'story.link': 'Ler minha história',
      'nf.h': 'Esta página sumiu. Igual ao gato.',
      'nf.lead': 'O link pode estar cortado ou a página mudou de lugar. Estas são as páginas que existem:',
      'nf.home': 'Portfólio: projetos, serviços e currículo',
      'nf.story': 'Minha história (em inglês)',
      'nf.onigloo': 'Onigloo, cópia de portfólio',
      'nf.outcortex': 'OutCortex, cópia de portfólio',
      'nf.shop': 'Loja online de demonstração',
      'nf.pre': 'Quer falar comigo? Escreva para',
      'nf.mid': 'ou me encontre no',
    },
    es: {
      'title.home': 'Aegon Strahlend — Desarrollador full-stack',
      'desc.home': 'Desarrollador full-stack en Santa Catarina, Brasil. Sitios web, landing pages, apps móviles y los back ends en Python detrás de ellos.',
      'title.404': 'Página no encontrada — Aegon Strahlend',
      'ui.lang': 'Idioma',
      'ui.toDark': 'Usar tema oscuro',
      'ui.toLight': 'Usar tema claro',
      'skip': 'Saltar a los proyectos',
      'nav.label': 'Secciones',
      'nav.work': 'Proyectos',
      'nav.services': 'Servicios',
      'nav.hire': 'Reclutadores',
      'nav.story': 'Historia',
      'hero.role': 'Desarrollador full-stack en Santa Catarina, Brasil',
      'hero.pitch': 'Creo sitios web, landing pages y apps móviles, y los back ends en Python que los mantienen funcionando.',
      'contact.label': 'Contacto',
      'mail.contact': 'mailto:VtV.Dev@tuta.io?subject=Contacto%20desde%20tu%20portafolio',
      'path.project': 'Empezar un proyecto',
      'path.hire': 'Quiero contratar',
      'portrait.alt': 'Retrato de Aegon Strahlend',
      'work.h': 'Proyectos seleccionados',
      'work.lead': 'Dos proyectos para clientes, rehechos como copias porque los sitios originales ya no están en línea, y tres demostraciones que creé desde cero: una tienda en línea, una agenda online y un menú digital.',
      'work.kind': 'Proyecto para cliente · copia de portafolio',
      'onigloo.p': 'Landing page de una red social sobre crecimiento personal y profesional, con un iglú 3D que puedes arrastrar y pulsar, hecho con three.js.',
      'onigloo.open': 'Abrir la copia de Onigloo',
      'outcortex.p': 'Sitio de OutCortex LLC, un estudio que crea sitios y apps a medida. Su logo se convierte en un objeto 3D en tiempo real que reacciona al ratón.',
      'outcortex.open': 'Abrir la copia de OutCortex',
      'shop.h': 'Tienda online',
      'shop.kind': 'Tienda de demostración · hecha para este portafolio',
      'shop.open': 'Abrir la tienda de demostración',
      'shop.p': 'Tienda en línea con dos catálogos (ropa de lino, bisutería fina): filtros, carrito, inicio de sesión y pedido que se envía por WhatsApp. Pruébala con tu nombre, tus colores y tu logo, en español, inglés o portugués.',
      'booking.h': 'Agenda online',
      'booking.kind': 'Agenda de demostración · hecha para este portafolio',
      'booking.p': 'Turnos para barberías, salones, manicuras y peluquerías caninas: el cliente reserva en cinco toques y el dueño ve el día, marca ausencias y bloquea horarios. Pruébala con tu nombre, tus colores y tu logo.',
      'booking.open': 'Abrir la agenda de demostración',
      'nf.booking': 'Agenda online de demostración',
      'menu.h': 'Menú digital',
      'menu.kind': 'Menú de demostración · hecho para este portafolio',
      'menu.p': 'Menú para hamburgueserías, pizzerías y tiendas de açaí: pedidos de envío completos por WhatsApp, un código QR en cada mesa, panel del mesero en el celular y panel del mostrador con cuentas y botes de propinas. Pruébalo con tu nombre, tus colores y tu logo.',
      'menu.open': 'Abrir el menú digital',
      'nf.menu': 'Menú digital de demostración',
      'svc.h': 'Para empresas y profesionales',
      'svc.lead': 'Hago el sitio de tu empresa, la página de tu campaña o la app de tu negocio, del diseño al servidor.',
      'svc.sites': 'Sitios web',
      'svc.sites.d': 'Un sitio institucional rápido, que funciona bien en el celular y muestra quién eres y cómo encontrarte.',
      'svc.landing': 'Landing pages',
      'svc.landing.d': 'Una página enfocada en un producto o campaña, hecha para convertir visitas en contactos.',
      'svc.apps': 'Apps móviles',
      'svc.apps.d': 'Una aplicación para Android y iPhone con React Native, conectada al sistema de tu negocio.',
      'svc.price': 'Precio según presupuesto: cuéntame qué necesitas y te respondo con plazo y precio.',
      'svc.email': 'Pedir presupuesto por e-mail',
      'mail.quote': 'mailto:VtV.Dev@tuta.io?subject=Presupuesto%20desde%20tu%20portafolio',
      'svc.ig': 'Escríbeme por Instagram',
      'svc.wa': 'Escríbeme por WhatsApp',
      'svc.local': '¿Tienes un negocio en São José o en la Gran Florianópolis? Mira las demostraciones y los precios (en portugués)',
      'wa.msg': 'Hola, Aegon. Vi tu portafolio y me gustaría conversar.',
      'wa.quote': 'Hola, Aegon. Vi tu portafolio y me gustaría un presupuesto.',
      'hire.h': 'Para reclutadores',
      'hire.lead': 'Desarrollador full-stack enfocado en back ends con Python y Django y front ends con React y TypeScript: APIs REST, modelado de datos relacional, Docker y Git Flow.',
      'hire.stack': 'Stack',
      'sk.lang': 'Lenguajes',
      'sk.back': 'Back end',
      'sk.back.d': 'Django, Django REST Framework, JWT, microservicios',
      'sk.front': 'Front end',
      'sk.front.d': 'React, Vite, accesibilidad, Core Web Vitals',
      'sk.mobile': 'Móvil, juegos',
      'sk.db': 'Bases de datos',
      'sk.db.d': 'PostgreSQL, MySQL, índices, optimización de consultas',
      'sk.tools': 'Herramientas',
      'hire.xp': 'Experiencia',
      'xp.1': 'Desarrollador Full-Stack, OutCortex LLC',
      'xp.1.d': 'ene 2024 – mar 2026',
      'xp.2': 'Desarrollador Back-End, Onigloo',
      'xp.2.d': 'feb 2025 – ene 2026',
      'xp.3': 'Desarrollador Web Full-Stack, SBCelulares',
      'xp.3.d': 'jul 2024 – abr 2025',
      'xp.4': 'Desarrollador de Software, Habitato Sofas (con la UFSC)',
      'xp.4.d': 'feb 2023 – oct 2024',
      'xp.5': 'Desarrollador Full-Stack, freelance',
      'xp.5.d': 'mar 2016 – abr 2020',
      'hire.cv': 'Descargar currículum (PDF)',
      'hire.cv.href': '/Aegon-Strahlend-Curriculum-ES.pdf',
      'hire.li': 'Ver perfil en LinkedIn',
      'story.h': 'La versión larga',
      'story.lead': 'Desde un primer Hello World hasta una carrera full-stack, contado en una página interactiva con un pequeño juego (en inglés).',
      'story.link': 'Leer mi historia',
      'nf.h': 'Esta página desapareció. Como el gato.',
      'nf.lead': 'El enlace puede estar incompleto o la página cambió de lugar. Estas son las páginas que existen:',
      'nf.home': 'Portafolio: proyectos, servicios y currículum',
      'nf.story': 'Mi historia (en inglés)',
      'nf.onigloo': 'Onigloo, copia de portafolio',
      'nf.outcortex': 'OutCortex, copia de portafolio',
      'nf.shop': 'Tienda online de demostración',
      'nf.pre': '¿Me buscas? Escríbeme a',
      'nf.mid': 'o encuéntrame en',
    },
  };
  const HTML_LANG = { en: 'en', pt: 'pt-BR', es: 'es' };
  const SUPPORTED = Object.keys(DICT);
  const root = document.documentElement;

  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode: choice lasts this page only */ } };

  function detectLang() {
    const saved = read('lang');
    if (SUPPORTED.includes(saved)) return saved;
    for (const l of navigator.languages?.length ? navigator.languages : [navigator.language]) {
      const base = String(l || '').toLowerCase().slice(0, 2);
      if (SUPPORTED.includes(base)) return base;
    }
    return 'en';
  }

  let lang = detectLang();
  const t = (key) => DICT[lang][key] ?? DICT.en[key] ?? key;

  function usedKeys() {
    const keys = new Set();
    document.querySelectorAll('[data-i18n]').forEach((el) => keys.add(el.dataset.i18n));
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => el.dataset.i18nAttr.split(';').forEach((p) => keys.add(p.split(':')[1])));
    if (root.dataset.i18nTitle) keys.add(root.dataset.i18nTitle);
    return [...keys];
  }

  const media = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : media.matches);
  const themeBtn = document.getElementById('theme');

  function labelTheme() {
    if (!themeBtn) return;
    themeBtn.setAttribute('aria-label', t(isDark() ? 'ui.toLight' : 'ui.toDark'));
    themeBtn.setAttribute('aria-pressed', String(isDark()));
  }

  function apply() {
    root.lang = HTML_LANG[lang];
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-attr]').forEach((el) => {
      el.dataset.i18nAttr.split(';').forEach((pair) => {
        const [attr, key] = pair.split(':');
        el.setAttribute(attr, t(key));
      });
    });
    if (root.dataset.i18nTitle) document.title = t(root.dataset.i18nTitle);
    const select = document.getElementById('lang');
    if (select) select.value = lang;
    labelTheme();
  }

  document.getElementById('lang')?.addEventListener('change', (e) => {
    if (!SUPPORTED.includes(e.target.value)) return;
    lang = e.target.value;
    save('lang', lang);
    apply();
  });
  themeBtn?.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    save('theme', root.dataset.theme);
    labelTheme();
  });
  media.addEventListener('change', labelTheme);

  // Read by scripts/check-site.mjs (M10).
  window.__i18n = {
    missing: () => usedKeys().flatMap((k) => SUPPORTED.filter((l) => DICT[l][k] === undefined).map((l) => `${l}:${k}`)),
  };
  apply();
})();
