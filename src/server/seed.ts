import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';

export function seedDatabase(db: DatabaseSync): void {
  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existingUsers.count > 0) {
    return;
  }

  const now = new Date().toISOString();
  const devPasswordHash = bcrypt.hashSync('Spartan!2026', 8);

  // Categories
  const categories = [
    { id: 'cat-photo', name: 'Photography', slug: 'photography', desc: 'Graduation portraits, campus events, headshots, and editorial shoots' },
    { id: 'cat-design', name: 'Graphic Design', slug: 'graphic-design', desc: 'Club logos, flyers, brand identity systems, and UI mockups' },
    { id: 'cat-webdev', name: 'Web Development', slug: 'web-development', desc: 'Club websites, portfolios, React/Next.js apps, and backend APIs' },
    { id: 'cat-tutoring', name: 'Tutoring', slug: 'tutoring', desc: 'Peer tutoring for CS, engineering, calculus, writing, and business courses' },
    { id: 'cat-video', name: 'Video Editing', slug: 'video-editing', desc: 'Short films, club recaps, reels, color grading, and motion graphics' },
    { id: 'cat-marketing', name: 'Marketing', slug: 'marketing', desc: 'Social media campaigns, event promotion, and campus growth strategy' },
    { id: 'cat-3d', name: '3D Printing', slug: '3d-printing', desc: 'CAD modeling, PLA/resin prototypes, and senior design enclosures' },
    { id: 'cat-writing', name: 'Writing', slug: 'writing', desc: 'Essay proofreading, technical documentation, and grant proposals' },
  ];

  const insertCat = db.prepare(
    'INSERT INTO categories (id, name, slug, description, is_active, created_at) VALUES (?, ?, ?, ?, 1, ?)',
  );
  for (const c of categories) {
    insertCat.run(c.id, c.name, c.slug, c.desc, now);
  }

  // Users & Profiles (Development-only seed accounts)
  const users = [
    {
      id: 'user-client01',
      firstName: 'Maya',
      lastName: 'Lin',
      email: 'client01@sjsu.edu',
      role: 'STUDENT',
      major: 'Business Marketing',
      classStanding: 'Senior',
      username: 'mayalin',
      bio: 'President of the SJSU Marketing Society. Hiring student photographers, designers, and developers for campus campaigns.',
      skills: ['Brand Strategy', 'Event Marketing', 'Copywriting'],
      availability: 'Weekdays after 3 PM',
      location: 'Boccardo Business Center / Remote',
    },
    {
      id: 'user-freelancer01',
      firstName: 'Jordan',
      lastName: 'Rivera',
      email: 'freelancer01@sjsu.edu',
      role: 'STUDENT',
      major: 'Design Studies',
      classStanding: 'Junior',
      username: 'jordanrivera',
      bio: 'Campus portrait photographer and brand designer specializing in SJSU club identities and Tower Hall graduation sessions.',
      skills: ['DSLR Photography', 'Lightroom', 'Illustrator', 'Figma', 'Brand Identity'],
      availability: 'Mon/Wed/Fri & Weekends',
      location: 'Tower Lawn & Art Building',
    },
    {
      id: 'user-client02',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'client02@sjsu.edu',
      role: 'STUDENT',
      major: 'Computer Science',
      classStanding: 'Senior',
      username: 'priyapatel',
      bio: 'Hackathon organizer and undergraduate researcher looking for creative collaborators and media production help.',
      skills: ['Python', 'TypeScript', 'Algorithms', 'Data Visualization'],
      availability: 'Evenings & Weekends',
      location: 'Engineering Building / Remote',
    },
    {
      id: 'user-freelancer02',
      firstName: 'Marcus',
      lastName: 'Chen',
      email: 'freelancer02@sjsu.edu',
      role: 'STUDENT',
      major: 'Software Engineering',
      classStanding: 'Graduate',
      username: 'marcuschen',
      bio: 'Full-stack TypeScript engineer and video editor building fast web platforms for student clubs and local startups.',
      skills: ['React', 'Node.js', 'PostgreSQL', 'Premiere Pro', 'DaVinci Resolve'],
      availability: 'Flexible daily',
      location: 'MLK Library / Remote',
    },
    {
      id: 'user-admin',
      firstName: 'Elena',
      lastName: 'Vance',
      email: 'admin@sjsu.edu',
      role: 'ADMIN',
      major: 'Information Systems',
      classStanding: 'Graduate',
      username: 'spartanadmin',
      bio: 'Spartan Central platform administrator supporting safe student commerce and community standards.',
      skills: ['Trust & Safety', 'Community Moderation'],
      availability: 'Daily Support Hours',
      location: 'Student Union',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, first_name, last_name, email, password_hash, role, email_verified_at, verification_code, major, class_standing, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);
  const insertProfile = db.prepare(`
    INSERT INTO profiles (id, user_id, username, bio, skills_json, availability, location_preference, moderation_status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'VISIBLE', ?, ?)
  `);

  for (const u of users) {
    insertUser.run(
      u.id,
      u.firstName,
      u.lastName,
      u.email,
      devPasswordHash,
      u.role,
      now,
      'SPARTAN2026',
      u.major,
      u.classStanding,
      now,
      now,
    );
    insertProfile.run(
      `prof-${u.id}`,
      u.id,
      u.username,
      u.bio,
      JSON.stringify(u.skills),
      u.availability,
      u.location,
      now,
      now,
    );
  }

  // Portfolio items
  const insertPortfolio = db.prepare(`
    INSERT INTO portfolio_items (id, owner_id, title, description, file_url, external_url, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertPortfolio.run(
    'port-1',
    'user-freelancer01',
    'Tower Hall Golden Hour Grad Set',
    '50-frame editorial portrait session captured across Tower Lawn and Washington Square.',
    '/src/assets/images/service_photography_1796534250671.jpg',
    null,
    now,
  );
  insertPortfolio.run(
    'port-2',
    'user-freelancer01',
    'Spartan Robotics Club Identity Kit',
    'Vector crest, typography guidelines, and social media banner pack.',
    '/src/assets/images/service_design_1796534250458.jpg',
    null,
    now,
  );
  insertPortfolio.run(
    'port-3',
    'user-freelancer02',
    'Campus Club Event Portal',
    'Responsive Next.js + PostgreSQL registration site handling 600+ student RSVPs.',
    '/src/assets/images/service_webdev_1796534251341.jpg',
    'https://github.com/sjsu-spartan-central/demo-portal',
    now,
  );

  // Service Listings
  const services = [
    {
      id: 'srv-grad-photo',
      ownerId: 'user-freelancer01',
      title: 'Graduation Photography Package',
      description:
        'Golden-hour portrait session at Tower Hall, Engineering Arch, and Washington Square. Includes posing guidance, two outfit changes, and color-graded high-res delivery.',
      categoryId: 'cat-photo',
      price: 150,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '2 hours',
      deliverables: '50 edited photos and an online gallery',
      availability: 'Weekends & Late Afternoons',
      skills: ['Portrait Photography', 'Lightroom', 'Color Grading'],
      imageUrl: '/src/assets/images/service_photography_1796534250671.jpg',
    },
    {
      id: 'srv-club-brand',
      ownerId: 'user-freelancer01',
      title: 'Student Club Logo & Flyer System',
      description:
        'Custom vector logo suite, Canva/Figma flyer templates, and tabling banner artwork designed for SJSU recognized student organizations.',
      categoryId: 'cat-design',
      price: 85,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '4 days',
      deliverables: 'SVG/PNG logo kit, color palette, and 3 flyer templates',
      availability: 'Mon/Wed/Fri',
      skills: ['Illustrator', 'Figma', 'Typography'],
      imageUrl: '/src/assets/images/service_design_1796534250458.jpg',
    },
    {
      id: 'srv-web-portal',
      ownerId: 'user-freelancer02',
      title: 'Full-Stack Club or Portfolio Website',
      description:
        'Custom responsive web application or personal portfolio built with React, TypeScript, and clean accessible UI ready for internship recruiters.',
      categoryId: 'cat-webdev',
      price: 220,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '1 week',
      deliverables: 'Deployed web app, source repository, and setup guide',
      availability: 'Flexible daily',
      skills: ['React', 'TypeScript', 'Tailwind CSS', 'PostgreSQL'],
      imageUrl: '/src/assets/images/service_webdev_1796534251341.jpg',
    },
    {
      id: 'srv-video-reel',
      ownerId: 'user-freelancer02',
      title: 'Club Recap & Event Video Editing',
      description:
        'Dynamic highlight reel editing with sound design, color correction, and vertical social cuts from your raw camera or phone footage.',
      categoryId: 'cat-video',
      price: 95,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '3 days',
      deliverables: '90-second 4K recap video + 2 vertical reels',
      availability: 'Evenings & Weekends',
      skills: ['Premiere Pro', 'DaVinci Resolve', 'Motion Graphics'],
      imageUrl: '/src/assets/images/service_video_1796534251351.jpg',
    },
    {
      id: 'srv-cs-tutor',
      ownerId: 'user-client02',
      title: 'CS 146 Data Structures & Algorithms Peer Tutoring',
      description:
        'Free peer study coaching covering trees, graphs, dynamic programming, and technical interview prep for fellow Spartans.',
      categoryId: 'cat-tutoring',
      price: 0,
      pricingType: 'HOURLY',
      isFree: 1,
      duration: '1 hour',
      deliverables: '1-on-1 problem walkthrough + annotated study notes',
      availability: 'Tue/Thu 4–7 PM',
      skills: ['Algorithms', 'Java', 'Python', 'Technical Interviews'],
      imageUrl: null,
    },
    {
      id: 'srv-marketing-audit',
      ownerId: 'user-client01',
      title: 'Campus Event Launch & Social Campaign Plan',
      description:
        'Targeted Instagram, Discord, and tabling rollout calendar tailored for SJSU club recruitment weeks and speaker series.',
      categoryId: 'cat-marketing',
      price: 45,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '2 days',
      deliverables: '2-week launch calendar and copy deck',
      availability: 'Weekdays after 3 PM',
      skills: ['Social Strategy', 'Copywriting', 'Analytics'],
      imageUrl: null,
    },
    {
      id: 'srv-3d-print',
      ownerId: 'user-freelancer02',
      title: 'Rapid 3D CAD & PLA Prototype Printing',
      description:
        'Clean functional prints for engineering lab brackets, sensor housings, and hackathon hardware demos.',
      categoryId: 'cat-3d',
      price: 25,
      pricingType: 'FIXED',
      isFree: 0,
      duration: '24 hours',
      deliverables: 'Finished PLA part + STL tolerance check',
      availability: 'Daily pickup at Engineering',
      skills: ['Fusion 360', '3D Printing', 'CAD'],
      imageUrl: null,
    },
    {
      id: 'srv-writing-free',
      ownerId: 'user-client01',
      title: 'Resume & Scholarship Essay Proofreading',
      description:
        'Complimentary grammar, clarity, and impact-bullet review for SJSU undergrads applying to internships.',
      categoryId: 'cat-writing',
      price: 0,
      pricingType: 'FIXED',
      isFree: 1,
      duration: '24 hours',
      deliverables: 'Tracked edits and structural feedback memo',
      availability: 'Weekdays',
      skills: ['Editing', 'Resume Review', 'Technical Writing'],
      imageUrl: null,
    },
  ];

  const insertService = db.prepare(`
    INSERT INTO service_listings (
      id, owner_id, title, description, category_id, price, pricing_type, is_free,
      estimated_duration, deliverables, availability, skills_json, image_url, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', 'VISIBLE', ?, ?)
  `);
  for (const s of services) {
    insertService.run(
      s.id,
      s.ownerId,
      s.title,
      s.description,
      s.categoryId,
      s.price,
      s.pricingType,
      s.isFree,
      s.duration,
      s.deliverables,
      s.availability,
      JSON.stringify(s.skills),
      s.imageUrl,
      now,
      now,
    );
  }

  // Project Requests + Projects
  const insertRequest = db.prepare(`
    INSERT INTO project_requests (
      id, client_id, title, description, category_id, skills_needed_json, budget, is_paid,
      deadline, availability_requirements, collaborators_needed, visibility, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SJSU_ONLY', ?, 'VISIBLE', ?, ?)
  `);

  // 1. Open project request (matches prompt example)
  insertRequest.run(
    'req-club-logo',
    'user-client01',
    'Need a Logo for a Student Club',
    'Create a clean Spartan-themed logo for a student organization with dark blue and gold lockups suitable for hoodies and flyers.',
    'cat-design',
    JSON.stringify(['Illustrator', 'Logo Design', 'Typography']),
    75,
    1,
    '2026-12-28',
    'Async check-ins twice weekly',
    1,
    'OPEN',
    now,
    now,
  );

  // Applicant on req-club-logo
  db.prepare(`
    INSERT INTO project_applications (id, request_id, freelancer_id, proposal_message, proposed_price, estimated_timeline, relevant_skills_json, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)
  `).run(
    'app-logo-1',
    'req-club-logo',
    'user-freelancer01',
    'I have designed three SJSU student club crests and can deliver primary, monochrome, and icon lockups in 4 days.',
    75,
    '4 days',
    JSON.stringify(['Illustrator', 'Brand Identity']),
    now,
  );

  // 2. Submitted project for client01 + freelancer01 (ready for C05, C07, C17 testing!)
  insertRequest.run(
    'req-spring-posters',
    'user-client01',
    'Marketing Society Spring Speaker Posters',
    'Design 3 print-ready 11x17 posters and matching Instagram carousels for our spring industry panel series.',
    'cat-design',
    JSON.stringify(['Figma', 'Poster Design']),
    90,
    1,
    '2026-12-22',
    'Flexible',
    1,
    'MATCHED',
    now,
    now,
  );
  db.prepare(`
    INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 90, 'SUBMITTED', ?, ?, ?)
  `).run('proj-submitted-1', 'req-spring-posters', 'user-client01', 'user-freelancer01', now, now, now);

  db.prepare(`
    INSERT INTO project_submissions (id, project_id, submitted_by, message, version_number, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(
    'sub-1',
    'proj-submitted-1',
    'user-freelancer01',
    'Uploaded initial high-resolution poster set and social banner package for client review.',
    now,
  );
  db.prepare(`
    INSERT INTO project_files (id, submission_id, file_name, file_url, mime_type, file_size, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    'pfile-1',
    'sub-1',
    'spring-speaker-poster-v1.png',
    '/src/assets/images/service_design_1796534250458.jpg',
    'image/png',
    2458120,
    now,
  );
  db.prepare(`
    INSERT INTO project_history (id, project_id, actor_id, event_type, summary, created_at)
    VALUES (?, ?, ?, 'SUBMISSION_UPLOADED', 'Freelancer uploaded Version 1 deliverables for review.', ?)
  `).run('hist-1', 'proj-submitted-1', 'user-freelancer01', now);

  // 3. In-progress project without submission yet (for C06 testing!)
  insertRequest.run(
    'req-video-intro',
    'user-client01',
    'Campus Welcome Highlight Video',
    'Edit a 60-second welcome montage featuring SJSU campus landmarks and club fair interviews.',
    'cat-video',
    JSON.stringify(['Premiere Pro', 'Color Grading']),
    120,
    1,
    '2026-12-30',
    'Weekends',
    1,
    'MATCHED',
    now,
    now,
  );
  db.prepare(`
    INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 120, 'IN_PROGRESS', ?, ?, ?)
  `).run('proj-inprogress-1', 'req-video-intro', 'user-client01', 'user-freelancer02', now, now, now);

  // 4. Client02 private submitted project (for C18 authorization testing!)
  insertRequest.run(
    'req-hack-site',
    'user-client02',
    'SpartanHack Registration Microsite',
    'Build registration landing page and sponsor schedule view for annual spring hackathon.',
    'cat-webdev',
    JSON.stringify(['React', 'TypeScript']),
    180,
    1,
    '2026-12-29',
    'Evenings',
    1,
    'MATCHED',
    now,
    now,
  );
  db.prepare(`
    INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 180, 'SUBMITTED', ?, ?, ?)
  `).run('proj-client02-private', 'req-hack-site', 'user-client02', 'user-freelancer02', now, now, now);
  db.prepare(`
    INSERT INTO project_submissions (id, project_id, submitted_by, message, version_number, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(
    'sub-client02-1',
    'proj-client02-private',
    'user-freelancer02',
    'Deployed initial hackathon registration build with schedule table.',
    now,
  );
  db.prepare(`
    INSERT INTO project_files (id, submission_id, file_name, file_url, mime_type, file_size, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    'pfile-client02-1',
    'sub-client02-1',
    'hackathon-architecture-notes.pdf',
    '/src/assets/images/service_webdev_1796534251341.jpg',
    'application/pdf',
    1024000,
    now,
  );

  // 5. Completed project (ready for review testing + already has 1 review)
  insertRequest.run(
    'req-grad-shoot',
    'user-client02',
    'Research Lab Team Headshots',
    'Capture clean individual headshots for 6 undergraduate lab researchers outside Engineering Building.',
    'cat-photo',
    JSON.stringify(['Portrait Photography', 'Lightroom']),
    140,
    1,
    '2026-12-18',
    'Afternoons',
    1,
    'COMPLETED',
    now,
    now,
  );
  db.prepare(`
    INSERT INTO projects (id, request_id, client_id, freelancer_id, agreed_price, status, started_at, completed_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, 140, 'COMPLETED', ?, ?, ?, ?)
  `).run('proj-completed-1', 'req-grad-shoot', 'user-client02', 'user-freelancer01', now, now, now, now);
  db.prepare(`
    INSERT INTO project_submissions (id, project_id, submitted_by, message, version_number, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run('sub-completed-1', 'proj-completed-1', 'user-freelancer01', 'All 6 retouched lab headshots uploaded.', now);
  db.prepare(`
    INSERT INTO payments (id, project_id, client_id, freelancer_id, amount, currency, status, simulated_method, provider_reference, created_at, updated_at)
    VALUES (?, ?, ?, ?, 140, 'USD', 'PAID', 'SIMULATED_CREDIT_CARD', 'SIM-PAY-SEED001', ?, ?)
  `).run('pay-1', 'proj-completed-1', 'user-client02', 'user-freelancer01', now, now);

  // Reviews
  db.prepare(`
    INSERT INTO reviews (id, reviewer_id, reviewee_id, interaction_type, related_entity_id, rating, comment, moderation_status, created_at)
    VALUES (?, ?, ?, 'PROJECT', ?, 5, ?, 'VISIBLE', ?)
  `).run(
    'rev-1',
    'user-client02',
    'user-freelancer01',
    'proj-completed-1',
    'Jordan arrived early, guided everyone smoothly, and delivered crisp edited portraits the next day.',
    now,
  );

  // Conversations & Messages
  db.prepare(`
    INSERT INTO conversations (id, type, title, project_id, created_at)
    VALUES (?, 'PROJECT', ?, ?, ?)
  `).run('conv-proj-1', 'Spring Speaker Posters — Maya & Jordan', 'proj-submitted-1', now);
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-proj-1', 'user-client01');
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-proj-1', 'user-freelancer01');
  db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run(
    'msg-1',
    'conv-proj-1',
    'user-freelancer01',
    'Hi Maya! I just uploaded the first draft of the spring speaker posters for your review.',
    now,
  );

  db.prepare(`
    INSERT INTO conversations (id, type, title, created_at)
    VALUES (?, 'DIRECT', ?, ?)
  `).run('conv-direct-1', 'Graduation Photography Inquiry', now);
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-direct-1', 'user-client01');
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-direct-1', 'user-freelancer02');
  db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(
    'msg-2',
    'conv-direct-1',
    'user-freelancer02',
    'Hey Maya, let me know when you have the raw club fair clips ready for the welcome montage.',
    now,
  );

  // Skill Exchanges
  db.prepare(`
    INSERT INTO skill_exchange_posts (
      id, owner_id, skill_offered, skill_wanted, description, availability, meeting_method, location_pref, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 'VISIBLE', ?, ?)
  `).run(
    'sx-1',
    'user-freelancer01',
    'Portrait Photography & Lightroom Editing',
    'Calculus II / Data Structures Tutoring',
    'Happy to shoot 25 edited LinkedIn/graduation portraits around Tower Hall in exchange for three 1-hour CS 146 or Math 31 study sessions.',
    'Tue/Thu Afternoons',
    'In-person on campus',
    'MLK Library 4th Floor',
    now,
    now,
  );
  db.prepare(`
    INSERT INTO skill_exchange_posts (
      id, owner_id, skill_offered, skill_wanted, description, availability, meeting_method, location_pref, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', 'VISIBLE', ?, ?)
  `).run(
    'sx-2',
    'user-freelancer02',
    'React & TypeScript Web Development',
    'Graphic Design & Logo Polish',
    'Will build or debug your personal portfolio site in exchange for vector brand assets and typography cleanup.',
    'Evenings & Weekends',
    'Video Call or Student Union',
    'Student Union Atrium',
    now,
    now,
  );

  // Collaboration Projects
  db.prepare(`
    INSERT INTO collaboration_projects (
      id, owner_id, title, description, goals, skills_needed_json, collaborators_needed, deadline, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 3, '2027-02-15', 'RECRUITING', 'VISIBLE', ?, ?)
  `).run(
    'collab-1',
    'user-client02',
    'Spartan Transit Live Campus Shuttle Tracker',
    'Student-built mobile-friendly tracker showing SJSU Park & Ride shuttle ETAs, bike enclosure availability, and walking shortcuts.',
    'Ship an open-source beta for Spring semester orientation with 250 student testers.',
    JSON.stringify(['React', 'Node.js', 'UI/UX Design', 'Product Marketing']),
    now,
    now,
  );
  db.prepare(`
    INSERT INTO collaboration_members (id, project_id, user_id, role, status, message, joined_at)
    VALUES (?, ?, ?, 'OWNER', 'ACCEPTED', 'Project creator', ?)
  `).run('cmem-1', 'collab-1', 'user-client02', now);
  db.prepare(`
    INSERT INTO collaboration_members (id, project_id, user_id, role, status, message, joined_at)
    VALUES (?, ?, ?, 'MEMBER', 'ACCEPTED', 'Helping with frontend UI and TypeScript architecture.', ?)
  `).run('cmem-2', 'collab-1', 'user-freelancer02', now);

  db.prepare(`
    INSERT INTO conversations (id, type, title, collaboration_id, created_at)
    VALUES (?, 'COLLABORATION_GROUP', ?, ?, ?)
  `).run('conv-collab-1', 'Spartan Transit Team Chat', 'collab-1', now);
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-collab-1', 'user-client02');
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-collab-1', 'user-freelancer02');
  db.prepare(`
    INSERT INTO messages (id, conversation_id, sender_id, body, is_read, created_at)
    VALUES (?, ?, ?, ?, 1, ?)
  `).run('msg-collab-1', 'conv-collab-1', 'user-client02', 'Welcome to the Spartan Transit build group! Looking for a UI designer next.', now);

  db.prepare(`
    INSERT INTO collaboration_projects (
      id, owner_id, title, description, goals, skills_needed_json, collaborators_needed, deadline, status, moderation_status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 4, '2027-03-01', 'RECRUITING', 'VISIBLE', ?, ?)
  `).run(
    'collab-2',
    'user-freelancer01',
    'San Jose Makers Short Documentary Film',
    'A 6-minute documentary profiling student engineers, ceramicists, and filmmakers across SJSU workshops.',
    'Submit to the CSU Media Arts Festival and screen on campus.',
    JSON.stringify(['Videography', 'Sound Design', 'Video Editing', 'Storyboarding']),
    now,
    now,
  );
  db.prepare(`
    INSERT INTO collaboration_members (id, project_id, user_id, role, status, message, joined_at)
    VALUES (?, ?, ?, 'OWNER', 'ACCEPTED', 'Director & Cinematographer', ?)
  `).run('cmem-3', 'collab-2', 'user-freelancer01', now);
  db.prepare(`
    INSERT INTO conversations (id, type, title, collaboration_id, created_at)
    VALUES (?, 'COLLABORATION_GROUP', ?, ?, ?)
  `).run('conv-collab-2', 'San Jose Makers Documentary Chat', 'collab-2', now);
  db.prepare('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)').run('conv-collab-2', 'user-freelancer01');

  // Notifications
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, related_entity_id, is_read, created_at)
    VALUES (?, ?, 'SUBMISSION', 'Work Submitted for Review', 'Jordan Rivera submitted Version 1 for Marketing Society Spring Speaker Posters.', 'proj-submitted-1', 0, ?)
  `).run('notif-1', 'user-client01', now);
  db.prepare(`
    INSERT INTO notifications (id, user_id, type, title, message, related_entity_id, is_read, created_at)
    VALUES (?, ?, 'APPLICATION', 'New Project Application', 'Jordan Rivera applied to Need a Logo for a Student Club.', 'req-club-logo', 0, ?)
  `).run('notif-2', 'user-client01', now);

  // Sample Report & Support Ticket for Admin Dashboard
  db.prepare(`
    INSERT INTO reports (id, reporter_id, content_type, content_id, reason, explanation, status, created_at, updated_at)
    VALUES (?, ?, 'SERVICE_LISTING', 'srv-marketing-audit', 'Pricing clarity question', 'Sample report: please clarify whether printed flyer costs are separate from campaign planning.', 'PENDING', ?, ?)
  `).run('rep-seed-1', 'user-client02', now, now);

  db.prepare(`
    INSERT INTO support_tickets (id, user_id, subject, message, project_id, status, created_at, updated_at)
    VALUES (?, ?, 'Question about simulated upload limits', 'Can we upload 4K .mp4 clips for our documentary collaboration preview?', null, 'OPEN', ?, ?)
  `).run('tkt-seed-1', 'user-freelancer01', now, now);
}
