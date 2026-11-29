/* Content for the area / feature detail pages (area.html?a=slug). */
window.ONI = {
  areas: {
    health: { kind: 'area', icon: 'ic-health.png', title: 'Holistic health', short: 'Body, mind and balance',
      lead: 'Stream classes and programs from holistic health experts and build habits that take care of your whole self.',
      img: 'e-teacher.jpg',
      points: [
        ['Learn from practitioners', 'Watch on-demand classes from specialists in nutrition, movement, sleep and integrative practices.'],
        ['Daily routines', 'Follow short guided sessions that fit into your day and turn knowledge into habits.'],
        ['Track your journey', 'Save programs, mark lessons as done and see your progress over time.'],
        ['Talk to the community', 'Share experiences with people who are on the same path.']
      ], topics: ['Nutrition', 'Sleep', 'Movement', 'Breathing', 'Integrative practices'] },
    finance: { kind: 'area', icon: 'ic-finance.png', title: 'Personal finance', short: 'Plan, save and invest',
      lead: 'Understand your money with clear, practical content from finance educators — at your own pace.',
      img: 'e-talk.jpg',
      points: [
        ['From basics to investing', 'Learning tracks that start with budgeting and grow into saving and investing.'],
        ['Practical, not theoretical', 'Experts show real examples you can apply to your own finances.'],
        ['Live Q&A', 'Join live sessions and ask questions directly to finance mentors.'],
        ['Build a plan', 'Use what you learn to set goals and follow them step by step.']
      ], topics: ['Budgeting', 'Debt', 'Saving', 'Investing', 'Financial goals'] },
    psychology: { kind: 'area', icon: 'ic-psychology.png', title: 'Psychology & well-being', short: 'Mental health that lasts',
      lead: 'Content from psychologists and well-being professionals to help you understand yourself and grow emotionally.',
      img: 'p-speaker-woman.jpg',
      points: [
        ['Self-knowledge', 'Programs about emotions, relationships and self-awareness, led by professionals.'],
        ['A safe space', 'A respectful community focused on growth, not judgement.'],
        ['Short, consistent practice', 'Guided content designed to fit into busy routines.'],
        ['Find the right mentor', 'Discover professionals whose approach matches what you need.']
      ], topics: ['Emotions', 'Relationships', 'Self-awareness', 'Stress', 'Resilience'] },
    immigration: { kind: 'area', icon: 'ic-immigration.png', title: 'Immigration & citizenship', short: 'Your next chapter abroad',
      lead: 'Prepare for life in another country with guidance from people who have done it and specialists who help others do it.',
      img: 'e-room.jpg',
      points: [
        ['Step-by-step guidance', 'Content that organizes the path: planning, documents, adaptation.'],
        ['Real stories', 'Learn from people who already made the move.'],
        ['Cultural adaptation', 'Language, work and daily life in a new country.'],
        ['Connect with specialists', 'Find experts who can guide your specific case.']
      ], topics: ['Planning a move', 'Documents', 'Adaptation', 'Work abroad', 'Citizenship'] },
    leadership: { kind: 'area', icon: 'ic-leadership.png', title: 'Leadership & career', short: 'Lead and move forward',
      lead: 'Grow as a professional and as a leader with programs from people who lead teams and build careers.',
      img: 'p-speaker-man.jpg',
      points: [
        ['Career tracks', 'From first job to leadership roles, with content for each stage.'],
        ['Leadership skills', 'Communication, feedback, decision-making and managing people.'],
        ['Mentorship', 'Learn directly from experienced leaders.'],
        ['Build your portfolio', 'Show what you have learned and built on your profile.']
      ], topics: ['Communication', 'Feedback', 'Team management', 'Career transition', 'Personal brand'] },
    tech: { kind: 'area', icon: 'ic-tech.png', title: 'Technology & development', short: "Skills for what's next",
      lead: 'Keep up with technology through practical content from developers and tech professionals.',
      img: 'e-audience.jpg',
      points: [
        ['Hands-on learning', 'Follow along with practical lessons and real projects.'],
        ['From beginner to advanced', 'Learning tracks for every level.'],
        ['Stay current', 'New content as tools and practices evolve.'],
        ['Learn with peers', 'Study groups and discussions inside the community.']
      ], topics: ['Programming', 'Data', 'AI', 'Digital tools', 'Productivity'] },
    business: { kind: 'area', icon: 'ic-business.png', title: 'Business & entrepreneurship', short: 'Build and scale ideas',
      lead: 'Turn ideas into businesses with content from entrepreneurs and business specialists.',
      img: 'e-stage.jpg',
      points: [
        ['From idea to launch', 'Validate, plan and launch with step-by-step programs.'],
        ['Sell and grow', 'Marketing, sales and customer relationships explained by people who do it.'],
        ['Offer your services', 'Use your Onigloo profile to present what you do.'],
        ['Network', 'Meet other entrepreneurs and possible partners.']
      ], topics: ['Validation', 'Marketing', 'Sales', 'Management', 'Partnerships'] },
    education: { kind: 'area', icon: 'ic-education.png', title: 'Education & learning', short: 'Never stop learning',
      lead: 'Learn how to learn — and how to teach — with educators who make knowledge accessible.',
      img: 'e-expert.jpg',
      points: [
        ['Learning methods', 'Techniques to study better and retain more.'],
        ['Teach what you know', 'Create learning tracks and share your own knowledge.'],
        ['Personalized paths', 'Combine content from different experts into your own track.'],
        ['Lifelong learning', 'A place to keep growing in every phase of life.']
      ], topics: ['Study methods', 'Teaching', 'Learning tracks', 'Reading', 'Focus'] }
  },
  features: {
    portfolio: { kind: 'feature', title: 'Build your portfolio', short: 'Show what you can do', img: 'e-talk.jpg',
      lead: 'Your Onigloo profile works as a living portfolio: what you learned, what you teach and what you offer.',
      points: [['A profile that grows with you', 'Completed tracks and achievements appear on your profile.'], ['Offer your services', 'List what you do so people can find you.'], ['Share your work', 'Publish content and projects for the community.']] },
    skills: { kind: 'feature', title: 'Develop your skills', short: 'Practice, not just theory', img: 'e-stage.jpg',
      lead: 'Streams, programs and live sessions designed to turn knowledge into real skills.',
      points: [['Learning tracks', 'Structured paths from first steps to mastery.'], ['Live sessions', 'Learn and ask questions in real time.'], ['Practice with others', 'Study groups and challenges inside the community.']] },
    experts: { kind: 'feature', title: 'Learn from experts', short: 'Specialists from many fields', img: 'e-expert.jpg',
      lead: 'Experts from health, finance, psychology, leadership, technology and more — all in one platform.',
      points: [['Curated specialists', 'Professionals who share real experience.'], ['Many areas', 'Eight areas of human and professional development.'], ['Direct contact', 'Follow, message and learn directly from mentors.']] },
    networking: { kind: 'feature', title: 'Grow your networking', short: 'People with the same purpose', img: 'group.jpg',
      lead: 'Meet people who are also investing in their growth — online and at Onigloo events.',
      points: [['Communities', 'Join groups around the topics you care about.'], ['Events', 'Meet the community in person.'], ['Connections that matter', 'Find partners, mentors and friends.']] },
    learning: { kind: 'feature', title: 'Personalize your learning', short: 'Your path, your pace', img: 'p-speaker-man.jpg',
      lead: 'Choose your areas, follow the experts you like and build a learning path that is truly yours.',
      points: [['Pick your interests', 'Your feed adapts to the areas you choose.'], ['Your own track', 'Combine content from different mentors.'], ['Learn anywhere', 'Stream on any device, whenever you want.']] },
    share: { kind: 'feature', title: 'Connect & share', short: 'Knowledge grows when shared', img: 'e-audience.jpg',
      lead: 'Onigloo is a social network: share what you learn, comment, discuss and inspire others.',
      points: [['Post and discuss', 'Share insights and talk about content with the community.'], ['Teach others', 'Become an instructor and create your own tracks.'], ['Inspire new paths', 'Your experience can be someone\'s next step.']] }
  }
};
