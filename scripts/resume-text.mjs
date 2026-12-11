// Résumé source: every text of the three PDFs (scripts/build-resume.mjs) and of
// the résumé section on /story/ (English). Edit here, then run
// `node scripts/build-resume.mjs`; CI fails while the PDFs are out of date.
// Company names, technologies, certificate names and dates stay the same in
// every language; only the words around them are translated.

export const UPDATED = '2026-12-11'; // written into each PDF as its creation date

export const PERSON = {
  name: 'Aegon Strahlend',
  email: 'VtV.Dev@tuta.io',
  linkedin: 'https://www.linkedin.com/in/vtvdev',
  linkedinLabel: 'linkedin.com/in/vtvdev',
};

// One file per language. The English name is the one already shared in links
// and e-mails, so it never changes.
export const FILES = {
  en: 'Aegon-Strahlend-Resume.pdf',
  pt: 'Aegon-Strahlend-Curriculo.pdf',
  es: 'Aegon-Strahlend-Curriculum-ES.pdf',
};

export const RESUME = {
  en: {
    htmlLang: 'en',
    docName: 'Resume',
    keywords: 'Full-Stack, Python, Django, React, TypeScript',
    labels: {
      summary: 'Professional Summary', skills: 'Technical Skills', experience: 'Professional Experience',
      education: 'Education', certifications: 'Certifications', languages: 'Languages',
      page: (i, n) => `Page ${i} of ${n}`,
    },
    title: 'Full-Stack Developer | Python · Django · React · TypeScript · REST APIs',
    location: 'Santa Catarina, Brazil',
    summary: 'Full-Stack Developer specialized in building robust, scalable and efficient web applications with Python (Django) on the back end and JavaScript/TypeScript (React) on the front end. Solid experience delivering integrated RESTful APIs, relational data modeling (PostgreSQL/MySQL), state management and responsive, dynamic user interfaces. Committed to industry best practices such as Clean Code, rigorous Git version control and modular architectures that keep systems easy to maintain. Ready to join technology teams and bring efficient solutions to complex problems.',
    skills: [
      ['Languages', 'Python, JavaScript (ES6+), TypeScript, C#, SQL, HTML5, CSS3'],
      ['Back End', 'Django, Django REST Framework, RESTful APIs, JWT authentication, microservices'],
      ['Front End', 'React, Vite, responsive / mobile-first design, web accessibility, Core Web Vitals'],
      ['Mobile & Games', 'React Native, Godot'],
      ['Databases', 'PostgreSQL, MySQL, relational modeling, indexing and query optimization'],
      ['DevOps & Tools', 'Docker, Git, Git Flow, CI/CD, CDN integration, Google APIs, Google Gemini'],
      ['Practices', 'Clean Code, design patterns, Scrum / Agile'],
    ],
    experience: [
      {
        role: 'Full-Stack Developer', company: 'OUTCORTEX LLC', location: 'Delaware, United States', dates: 'Jan 2024 – Mar 2026',
        desc: 'Technology consultancy delivering custom, scalable web software solutions for corporate clients.',
        bullets: [
          'Built end-to-end web applications connecting rich React (TypeScript) interfaces to Python (Django) back ends.',
          'Designed and built efficient endpoints with Django REST Framework (DRF), ensuring smooth and secure client–server data exchange.',
          'Applied design patterns and Clean Code principles across applications, reducing technical debt and improving maintainability.',
          'Standardized and orchestrated isolated development and staging environments with Docker, accelerating onboarding of new engineers.',
          'Collaborated in cross-functional Scrum teams with continuous delivery across sprint cycles.',
        ],
      },
      {
        role: 'Back-End Developer', company: 'Onigloo', location: '', dates: 'Feb 2025 – Jan 2026',
        desc: 'End-to-end engineering and architecture of a high-availability video streaming platform for the personal development niche.',
        bullets: [
          'Developed microservices and the API ecosystem in Python (Django), with secure JWT authentication and granular media access control.',
          'Designed relational SQL database structures with advanced indexing, keeping query response times below critical thresholds.',
          'Integrated external CDN services and media processing pipelines, optimizing server bandwidth and reducing video load times.',
          'Containerized and isolated platform environments with Docker, ensuring strict parity between local development and cloud deployment.',
          'Documented the data architecture and managed the code lifecycle with Git Flow under production-grade standards.',
        ],
        note: 'Source code is private under NDA.',
      },
      {
        role: 'Full-Stack Web Developer', company: 'SBCelulares', location: '', dates: 'Jul 2024 – Apr 2025',
        desc: "Technical lead for the brand's e-commerce platform, focused on code scalability and digital conversion strategies.",
        bullets: [
          'Built high-conversion interfaces and landing pages with HTML5, CSS3 and JavaScript (ES6+), applying semantic markup and web accessibility.',
          'Implemented asynchronous loading, script minification and dynamic media compression, reducing load times and improving Core Web Vitals scores.',
          'Delivered a mobile-first interface, removing friction points in the purchase journey and optimizing the checkout flow.',
          'Configured tracking and analytics (Google Analytics / Meta Pixel) in code for accurate lead and behavioral data capture in real time.',
          'Mapped business requirements and translated commercial needs into software architecture, delivering within market deadlines.',
        ],
      },
      {
        role: 'Software Developer', company: 'Habitato Sofas', location: '', dates: 'Feb 2023 – Oct 2024',
        desc: 'Institutional partnership with UFSC (Federal University of Santa Catarina) focused on intelligent automation and mathematical modeling for logistics efficiency.',
        bullets: [
          'Implemented route optimization in Python based on the Nearest Neighbor heuristic, reducing distances traveled by the delivery fleet.',
          'Developed Python scripts integrated with the Google Sheets API, replacing error-prone manual processes with automated data flows.',
          'Modeled complex logistics constraints: load prioritization, estimated furniture assembly time and transport capacity limits.',
          'Reduced operational errors, directly lowering fuel costs and improving daily driver allocation.',
        ],
      },
      {
        role: 'Full-Stack Developer', company: 'Freelance', location: '', dates: 'Mar 2016 – Apr 2020',
        desc: 'Independent development of dynamic web applications and systems for small businesses and local digital entrepreneurs.',
        bullets: [
          'Built modular components and responsive pages with React and TypeScript, prioritizing usability and modern design patterns.',
          'Built secure back ends and APIs with Python (Django), handling login flows, basic security and form processing.',
          'Designed relational SQL schemas and optimized table indexing for faster queries.',
          'Kept a traceable change history with Git and used Docker to run applications locally.',
        ],
      },
    ],
    education: [{ school: 'BYU-Pathway Worldwide', degree: "Bachelor's in Software Development, Computer Programming", dates: 'Feb 2026 – Feb 2030 (expected)' }],
    certifications: ['HackerRank — SQL (Advanced)', 'HackerRank — Python (Basic)', 'HackerRank — React (Basic)', 'HackerRank — Software Engineer', 'EF SET English Certificate — B2 Upper Intermediate'],
    languages: [['English', 'Professional working proficiency'], ['Portuguese', 'Professional working proficiency']],
  },

  pt: {
    htmlLang: 'pt-BR',
    docName: 'Currículo',
    keywords: 'Full-Stack, Python, Django, React, TypeScript',
    labels: {
      summary: 'Resumo Profissional', skills: 'Competências Técnicas', experience: 'Experiência Profissional',
      education: 'Formação Acadêmica', certifications: 'Certificações', languages: 'Idiomas',
      page: (i, n) => `Página ${i} de ${n}`,
    },
    title: 'Desenvolvedor Full-Stack | Python · Django · React · TypeScript · APIs REST',
    location: 'Santa Catarina, Brasil',
    summary: 'Desenvolvedor Full-Stack especializado em criar aplicações web robustas, escaláveis e eficientes, com Python (Django) no back-end e JavaScript/TypeScript (React) no front-end. Experiência sólida na entrega de APIs RESTful integradas, modelagem de dados relacional (PostgreSQL/MySQL), gerenciamento de estado e interfaces responsivas e dinâmicas. Comprometido com as boas práticas do mercado, como Clean Code, controle de versão rigoroso com Git e arquiteturas modulares que facilitam a manutenção dos sistemas. Pronto para integrar equipes de tecnologia e levar soluções eficientes a problemas complexos.',
    skills: [
      ['Linguagens', 'Python, JavaScript (ES6+), TypeScript, C#, SQL, HTML5, CSS3'],
      ['Back-end', 'Django, Django REST Framework, APIs RESTful, autenticação JWT, microsserviços'],
      ['Front-end', 'React, Vite, design responsivo / mobile-first, acessibilidade web, Core Web Vitals'],
      ['Mobile e Jogos', 'React Native, Godot'],
      ['Bancos de Dados', 'PostgreSQL, MySQL, modelagem relacional, indexação e otimização de consultas'],
      ['DevOps e Ferramentas', 'Docker, Git, Git Flow, CI/CD, integração com CDN, Google APIs, Google Gemini'],
      ['Práticas', 'Clean Code, padrões de projeto, Scrum / Ágil'],
    ],
    experience: [
      {
        role: 'Desenvolvedor Full-Stack', company: 'OUTCORTEX LLC', location: 'Delaware, Estados Unidos', dates: 'jan 2024 – mar 2026',
        desc: 'Consultoria de tecnologia que entrega software web sob medida e escalável para clientes corporativos.',
        bullets: [
          'Criei aplicações web completas, unindo interfaces em React (TypeScript) a back-ends em Python (Django).',
          'Projetei e implementei endpoints eficientes com Django REST Framework (DRF), garantindo uma troca de dados fluida e segura entre cliente e servidor.',
          'Apliquei padrões de projeto e princípios de Clean Code, reduzindo a dívida técnica e facilitando a manutenção.',
          'Padronizei e orquestrei ambientes isolados de desenvolvimento e homologação com Docker, acelerando a integração de novos desenvolvedores.',
          'Atuei em equipes Scrum multidisciplinares, com entregas contínuas a cada sprint.',
        ],
      },
      {
        role: 'Desenvolvedor Back-End', company: 'Onigloo', location: '', dates: 'fev 2025 – jan 2026',
        desc: 'Engenharia e arquitetura de ponta a ponta de uma plataforma de streaming de vídeo de alta disponibilidade para o nicho de desenvolvimento pessoal.',
        bullets: [
          'Desenvolvi microsserviços e o ecossistema de APIs em Python (Django), com autenticação JWT segura e controle granular de acesso às mídias.',
          'Modelei estruturas de banco de dados SQL relacionais com indexação avançada, mantendo o tempo de resposta das consultas abaixo dos limites críticos.',
          'Integrei serviços externos de CDN e pipelines de processamento de mídia, otimizando a banda do servidor e reduzindo o tempo de carregamento dos vídeos.',
          'Conteinerizei e isolei os ambientes da plataforma com Docker, garantindo paridade estrita entre o desenvolvimento local e a implantação na nuvem.',
          'Documentei a arquitetura de dados e gerenciei o ciclo de vida do código com Git Flow, em padrão de produção.',
        ],
        note: 'Código-fonte privado, protegido por acordo de confidencialidade (NDA).',
      },
      {
        role: 'Desenvolvedor Web Full-Stack', company: 'SBCelulares', location: '', dates: 'jul 2024 – abr 2025',
        desc: 'Responsável técnico pela plataforma de e-commerce da marca, com foco em escalabilidade do código e em estratégias de conversão digital.',
        bullets: [
          'Criei interfaces e landing pages de alta conversão com HTML5, CSS3 e JavaScript (ES6+), aplicando marcação semântica e acessibilidade web.',
          'Implementei carregamento assíncrono, minificação de scripts e compressão dinâmica de mídia, reduzindo o tempo de carregamento e melhorando as notas de Core Web Vitals.',
          'Entreguei uma interface mobile-first, eliminando atritos na jornada de compra e otimizando o checkout.',
          'Configurei rastreamento e analytics (Google Analytics / Meta Pixel) no código, para captar leads e dados de comportamento com precisão e em tempo real.',
          'Traduzi requisitos e necessidades comerciais em arquitetura de software, cumprindo os prazos do mercado.',
        ],
      },
      {
        role: 'Desenvolvedor de Software', company: 'Habitato Sofas', location: '', dates: 'fev 2023 – out 2024',
        desc: 'Parceria institucional com a UFSC (Universidade Federal de Santa Catarina) voltada à automação inteligente e à modelagem matemática para eficiência logística.',
        bullets: [
          'Implementei a otimização de rotas em Python com base na heurística do Vizinho Mais Próximo (Nearest Neighbor), reduzindo as distâncias percorridas pela frota de entregas.',
          'Desenvolvi scripts em Python integrados à Google Sheets API, substituindo processos manuais sujeitos a erro por fluxos de dados automatizados.',
          'Modelei restrições logísticas complexas: prioridade de carga, tempo estimado de montagem dos móveis e limites de capacidade de transporte.',
          'Reduzi erros operacionais, cortando o gasto com combustível e melhorando a escala diária dos motoristas.',
        ],
      },
      {
        role: 'Desenvolvedor Full-Stack', company: 'Freelancer', location: '', dates: 'mar 2016 – abr 2020',
        desc: 'Desenvolvimento independente de aplicações web dinâmicas e sistemas para pequenas empresas e empreendedores digitais locais.',
        bullets: [
          'Criei componentes modulares e páginas responsivas com React e TypeScript, priorizando a usabilidade e padrões de design modernos.',
          'Desenvolvi back-ends e APIs seguros com Python (Django), cuidando de fluxos de login, segurança básica e processamento de formulários.',
          'Modelei esquemas SQL relacionais e otimizei a indexação das tabelas para consultas mais rápidas.',
          'Mantive um histórico de alterações rastreável com Git e usei Docker para executar as aplicações localmente.',
        ],
      },
    ],
    education: [{ school: 'BYU-Pathway Worldwide — em andamento', degree: 'Bacharelado em Desenvolvimento de Software, Programação de Computadores', dates: 'fev 2026 – fev 2030' }],
    certifications: ['HackerRank — SQL (Advanced)', 'HackerRank — Python (Basic)', 'HackerRank — React (Basic)', 'HackerRank — Software Engineer', 'EF SET English Certificate — B2 (intermediário superior)'],
    languages: [['Inglês', 'Proficiência profissional'], ['Português', 'Proficiência profissional']],
  },

  es: {
    htmlLang: 'es',
    docName: 'Currículum',
    keywords: 'Full-Stack, Python, Django, React, TypeScript',
    labels: {
      summary: 'Perfil Profesional', skills: 'Habilidades Técnicas', experience: 'Experiencia Profesional',
      education: 'Formación Académica', certifications: 'Certificaciones', languages: 'Idiomas',
      page: (i, n) => `Página ${i} de ${n}`,
    },
    title: 'Desarrollador Full-Stack | Python · Django · React · TypeScript · APIs REST',
    location: 'Santa Catarina, Brasil',
    summary: 'Desarrollador Full-Stack especializado en crear aplicaciones web robustas, escalables y eficientes, con Python (Django) en el back-end y JavaScript/TypeScript (React) en el front-end. Sólida experiencia en la entrega de APIs RESTful integradas, modelado de datos relacional (PostgreSQL/MySQL), gestión de estado e interfaces responsivas y dinámicas. Comprometido con las buenas prácticas de la industria, como Clean Code, un control de versiones riguroso con Git y arquitecturas modulares que facilitan el mantenimiento de los sistemas. Preparado para sumarme a equipos de tecnología y aportar soluciones eficientes a problemas complejos.',
    skills: [
      ['Lenguajes', 'Python, JavaScript (ES6+), TypeScript, C#, SQL, HTML5, CSS3'],
      ['Back-end', 'Django, Django REST Framework, APIs RESTful, autenticación JWT, microservicios'],
      ['Front-end', 'React, Vite, diseño responsivo / mobile-first, accesibilidad web, Core Web Vitals'],
      ['Móvil y Videojuegos', 'React Native, Godot'],
      ['Bases de Datos', 'PostgreSQL, MySQL, modelado relacional, indexación y optimización de consultas'],
      ['DevOps y Herramientas', 'Docker, Git, Git Flow, CI/CD, integración con CDN, Google APIs, Google Gemini'],
      ['Prácticas', 'Clean Code, patrones de diseño, Scrum / Ágil'],
    ],
    experience: [
      {
        role: 'Desarrollador Full-Stack', company: 'OUTCORTEX LLC', location: 'Delaware, Estados Unidos', dates: 'ene 2024 – mar 2026',
        desc: 'Consultora tecnológica que ofrece soluciones de software web a medida y escalables para clientes corporativos.',
        bullets: [
          'Desarrollé aplicaciones web de punta a punta, conectando interfaces ricas en React (TypeScript) con back-ends en Python (Django).',
          'Diseñé e implementé endpoints eficientes con Django REST Framework (DRF), garantizando un intercambio de datos fluido y seguro entre cliente y servidor.',
          'Apliqué patrones de diseño y principios de Clean Code en las aplicaciones, reduciendo la deuda técnica y facilitando el mantenimiento.',
          'Estandaricé y orquesté entornos aislados de desarrollo y preproducción con Docker, acelerando la incorporación de nuevos ingenieros.',
          'Trabajé en equipos Scrum multidisciplinarios, con entregas continuas en cada sprint.',
        ],
      },
      {
        role: 'Desarrollador Back-End', company: 'Onigloo', location: '', dates: 'feb 2025 – ene 2026',
        desc: 'Ingeniería y arquitectura de punta a punta de una plataforma de streaming de video de alta disponibilidad para el nicho de desarrollo personal.',
        bullets: [
          'Desarrollé microservicios y el ecosistema de APIs en Python (Django), con autenticación JWT segura y control granular del acceso a los contenidos multimedia.',
          'Diseñé estructuras de bases de datos SQL relacionales con indexación avanzada, manteniendo el tiempo de respuesta de las consultas por debajo de los umbrales críticos.',
          'Integré servicios externos de CDN y pipelines de procesamiento multimedia, optimizando el ancho de banda del servidor y reduciendo los tiempos de carga de los videos.',
          'Contenericé y aislé los entornos de la plataforma con Docker, garantizando una paridad estricta entre el desarrollo local y el despliegue en la nube.',
          'Documenté la arquitectura de datos y gestioné el código con Git Flow y estándares de producción.',
        ],
        note: 'Código fuente privado, protegido por un acuerdo de confidencialidad (NDA).',
      },
      {
        role: 'Desarrollador Web Full-Stack', company: 'SBCelulares', location: '', dates: 'jul 2024 – abr 2025',
        desc: 'Responsable técnico de la plataforma de comercio electrónico de la marca, con foco en la escalabilidad del código y en estrategias de conversión digital.',
        bullets: [
          'Creé interfaces y landing pages de alta conversión con HTML5, CSS3 y JavaScript (ES6+), aplicando marcado semántico y accesibilidad web.',
          'Implementé carga asíncrona, minificación de scripts y compresión dinámica de contenidos multimedia, reduciendo los tiempos de carga y mejorando las puntuaciones de Core Web Vitals.',
          'Entregué una interfaz mobile-first, eliminando fricciones en el proceso de compra y optimizando el pago.',
          'Configuré el seguimiento y la analítica (Google Analytics / Meta Pixel) en el código, para captar leads y datos de comportamiento con precisión y en tiempo real.',
          'Relevé los requisitos del negocio y traduje las necesidades comerciales en arquitectura de software, cumpliendo los plazos del mercado.',
        ],
      },
      {
        role: 'Desarrollador de Software', company: 'Habitato Sofas', location: '', dates: 'feb 2023 – oct 2024',
        desc: 'Alianza institucional con la UFSC (Universidad Federal de Santa Catarina) enfocada en la automatización inteligente y el modelado matemático para la eficiencia logística.',
        bullets: [
          'Implementé la optimización de rutas en Python con base en la heurística del Vecino Más Cercano (Nearest Neighbor), reduciendo las distancias recorridas por la flota de reparto.',
          'Desarrollé scripts en Python integrados con la Google Sheets API, reemplazando procesos manuales propensos a errores por flujos de datos automatizados.',
          'Modelé restricciones logísticas complejas: prioridad de carga, tiempo estimado de armado de los muebles y límites de capacidad de transporte.',
          'Reduje errores operativos, bajando el gasto de combustible y mejorando la asignación de conductores.',
        ],
      },
      {
        role: 'Desarrollador Full-Stack', company: 'Freelance', location: '', dates: 'mar 2016 – abr 2020',
        desc: 'Desarrollo independiente de aplicaciones web y sistemas para pequeñas empresas y emprendedores locales.',
        bullets: [
          'Creé componentes modulares y páginas responsivas con React y TypeScript, priorizando la usabilidad y los patrones de diseño modernos.',
          'Desarrollé back-ends y APIs seguros con Python (Django), encargándome de los flujos de inicio de sesión, la seguridad básica y el procesamiento de formularios.',
          'Diseñé esquemas SQL relacionales y optimicé la indexación de las tablas para consultas más rápidas.',
          'Mantuve un historial de cambios rastreable con Git y usé Docker para ejecutar las aplicaciones en local.',
        ],
      },
    ],
    education: [{ school: 'BYU-Pathway Worldwide — en curso', degree: 'Licenciatura en Desarrollo de Software, Programación de Computadoras', dates: 'feb 2026 – feb 2030' }],
    certifications: ['HackerRank — SQL (Advanced)', 'HackerRank — Python (Basic)', 'HackerRank — React (Basic)', 'HackerRank — Software Engineer', 'EF SET English Certificate — B2 (intermedio alto)'],
    languages: [['Inglés', 'Competencia profesional'], ['Portugués', 'Competencia profesional']],
  },
};
