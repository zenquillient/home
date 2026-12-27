/**
 * Starter seed data for Firestore collections.
 * Populated from the existing Zenquillient website content and live image URLs.
 *
 * NOTE: The image URLs currently point to the existing hosted media assets so
 * images render immediately. Replace them with Google Drive (or other CDN) URLs
 * in /admin/dashboard before shutting down the old host.
 *
 * This file can be deleted once you have clicked "Initialize / Seed Database"
 * in /admin/dashboard.
 */

export const SEED_SITE_CONTENT: Record<string, Record<string, unknown>> = {
  home: {
    heading: 'A Holistic Approach to Mind Wellness',
    paragraph:
      '● Program 1 - Connecting Concepts\n● Program 2 - Mindfulness\n● Program 3 - Yoga\n● Program 4 - Happiness & Well being\n\nEach program gently guides participants to cultivate focus, regulate emotions, and develop a grounded sense of presence in their daily lives. Designed with intention and care, our courses support a journey towards lasting inner harmony. ',
    logoUrl:
      'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25b1bb0039b8e1bbd2/view?project=6a257faa0031af0897bb',
    videoLink: 'https://www.youtube.com/watch?v=T6jS3rYteM4',
  },

  'vertical-1': {
    title: 'Connecting Concepts',
    subtitle: '',
    heading: 'Connecting Concepts Worksheets',
    paragraph:
      'Interdisciplinary worksheets for Grades 1–6 that encourage critical thinking, creativity, and real-world application by connecting concepts across multiple subjects.\n\nFeatures:\n● Concept-based learning\n● Cross-curricular activities\n● Critical thinking and problem-solving\n● Classroom and home learning support',
    videoLink: '',
    images: [
      {
        title: 'Connecting Concepts',
        subtitle: '',
        img: 'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e5f20011991244c3/view?project=6a257faa0031af0897bb',
      },
    ],
    reviews: [],
    faqs: [
      {
        question: 'Who are the curricula and worksheets designed for?',
        answer:
          "Connecting Concepts resources are designed for school-aged children from Grade 1 through\nGrade 6, with specific materials for mainstream classrooms, special education settings, and\nhome learning. Resources are also available for teachers, school coordinators, and parents\nwho are involved in their child's learning journey.",
      },
      {
        question: 'Are the worksheets aligned to school curricula?',
        answer:
          'Yes. All Connecting Concepts worksheets are designed to align with competency-based\nlearning frameworks and can be adapted to suit national and state curriculum requirements\nin India and Canada aligned to multiple boards like CBSE, ICSE, IGCSE, TDSB, YRDSB,\nPDSB.',
      },
      {
        question: 'Do you offer custom curriculum design for schools?',
        answer:
          'Yes. Rohita works directly with schools, education organisations, and NGOs to design\nbespoke interdisciplinary curricula, teacher training materials, and student-facing resources.\nIf you are interested in a custom project, please reach out through the contact form with a\nbrief description of your needs.',
      },
    ],
    buttonText: 'Know your learning style',
    buttonLink:
      'https://docs.google.com/forms/d/e/1FAIpQLSdMAS_zkVONoigCrz5CPZKU3EWEvhKty79oNYO3MpFnl5AGRA/viewform?usp=header',
  },

  'vertical-2': {
    title: 'Mindfulness',
    subtitle: '',
    heading: 'Mindfulness Courses & Services ',
    paragraph:
      'Our mindfulness offerings are thoughtfully curated to nurture inner clarity, emotional balance, and resilient well-being. Blending timeless wisdom with modern practices, our sessions create a space for deep reflection, calm awareness, and meaningful transformation. \n\nEach program gently guides participants to cultivate focus, regulate emotions, and develop a grounded sense of presence in their daily lives. Designed with intention and care, our courses support a journey toward lasting inner harmony. \n\nOfferings include: \n● Signature mindfulness workshops \n● Private and small-group sessions \n● Meditation and breathwork experiences \n● Programs for schools, educators, and organizations ',
    videoLink: '',
    images: [
      {
        title: 'Mindfulness',
        subtitle: '',
        img: 'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e54c0003ff7a5133/view?project=6a257faa0031af0897bb',
      },
      {
        title: 'Mindfulness',
        subtitle: '',
        img: 'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e55700127c54160d/view?project=6a257faa0031af0897bb',
      },
    ],
    reviews: [
      {
        text: 'I attended the mindfulness webinar on responding vs. reacting to children’s behavior conducted by Rohita. It was both insightful and practical. The session did an excellent job of breaking down a concept that sounds simple in theory but we often fail to apply them in real-life parenting. \n\nThe webinar also introduced simple mindfulness techniques, such as counting the number of breaths we took, focusing on our observation etc. These tools felt accessible and realistic to implement, even in the middle of difficult situations with children. I appreciated that the focus wasn’t on being a “perfect” parent or caregiver, but rather on building awareness and creating space for more thoughtful interactions.\n\nThe webinar was engaging, well-structured, and grounded in real-world application. I left with a stronger sense of self-awareness and practical strategies that I can start using immediately. I would highly recommend it to parents, educators, or anyone working with children who wants to cultivate more calm, connection, and intention in their interactions.',
        author: 'Saveri Pal',
        img: '',
      },
      {
        text: 'The mindfulness session was highly engaging and thoughtfully delivered. The concept of mindfulness was explained beautifully through relatable, real-life examples, encouraging participants to reflect deeply on their own experiences. It helped build a clearer understanding of how different situations can be approached more effectively. A key takeaway was the importance of responding mindfully rather than reacting impulsively, highlighting how this shift can positively influence outcomes in many situations.\n\nImportantly, the session also highlighted how mindfulness can support special educators in managing classroom challenges with greater calm and clarity. By responding with awareness and intention, educators can address situations effectively without creating chaos, fostering a more structured, supportive, and emotionally safe learning environment for students.',
        author: 'Santhi Karamcheti',
        img: '',
      },
    ],
    faqs: [
      {
        question: 'What exactly is mindfulness?',
        answer:
          'Mindfulness is the practice of paying kind, curious attention to the present\nmoment — noticing what is happening right now, in your body, your mind,\nand the world around you, without judging it or trying to change it. It is not\nabout emptying your mind or achieving a state of perfect calm. It is simply\nabout showing up for your own experience, one breath at a time.',
      },
      {
        question: 'Is mindfulness the same as meditation?',
        answer:
          'Not quite. Meditation is one way to practise mindfulness — sitting quietly,\nfocusing on your breath, and observing your thoughts. But mindfulness is\nbroader than that. It can be practised while eating, walking, washing dishes, or\nhaving a conversation. Any moment in which you bring full, gentle attention\nto what you are doing is a mindful moment. Meditation is a formal practice.\nMindfulness is a way of living.',
      },
      {
        question: 'Is mindfulness a religious practice?',
        answer:
          'No. While mindfulness has roots in Buddhist philosophy, the way it is taught\nand practised today — particularly in educational and wellness settings — is\nentirely secular. It does not require any religious belief, affiliation, or spiritual\nworldview. It is a universal human skill that people of all faiths, cultures, and\nbackgrounds can benefit from and practise freely.',
      },
      {
        question: 'What are the benefits of mindfulness for children specifically?',
        answer:
          'Research on children and mindfulness consistently shows improvements in:\n\n● Attention and focus in the classroom\n● Emotional regulation — managing big feelings like anger, frustration,\nand anxiety\n● Self-awareness and empathy toward others\n● Resilience — the ability to bounce back from difficulty\n● Sleep quality and physical relaxation\n● Relationships with peers, teachers, and family\n● Academic confidence and engagement with learning\n● Reduction in anxiety, worry, and stress-related symptoms',
      },
    ],
    buttonText: '',
    buttonLink: '',
  },

  'vertical-3': {
    title: 'Yoga',
    subtitle: '',
    heading: 'Yoga Sessions & Workshops ',
    paragraph:
      'Our yoga sessions and workshops are thoughtfully curated to offer a refined and restorative experience for the body, mind, and inner self. Rooted in mindful awareness and intentional movement, each session invites you to slow down, breathe deeply, and reconnect with a sense of inner ease. \n\nBlending graceful postures, conscious breathwork, and guided relaxation, our approach goes beyond physical practice—creating space for clarity, balance, and quiet transformation. Every session is designed with care, allowing participants to move with presence, release accumulated tension, and cultivate a deeper sense of harmony within. \n\nOur workshops provide an immersive experience, integrating elements of mindfulness, emotional well-being, and gentle self-inquiry—supporting a more grounded and elevated way of living. \n\nOfferings include: \n● Private and small-group yoga sessions \n● Bespoke workshops for stress relief, balance, and restoration \n● Family and curated parent-child experiences \n● Gentle, restorative, and mindful movement sessions \n● Tailored programs for schools, educators, and organizations ',
    videoLink: '',
    images: [
      {
        title: 'Yoga',
        subtitle: '',
        img: 'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e40a001004ae25d2/view?project=6a257faa0031af0897bb',
      },
    ],
    reviews: [
      {
        text: 'I have been learning Yoga from Rohita from past 3 years…\n\nI was amazed to see Her immense knowledge about Yoga. She always assist us so that we feel comfortable while doing complex yoga postures. I was able improve my flexibility and strength With her guidance. \nI highly recommend her to anyone who is seeking a good Yoga experience..',
        author: 'Sandya Rani Kolluru',
        img: '',
      },
    ],
    faqs: [
      {
        question: 'What style of yoga does Rohita teach?',
        answer:
          'Rohita is certified in Hatha Yoga by Andhra University, India. Hatha yoga is a classical,\ngentle, and foundational style that focuses on breath, posture, alignment, and inner\nstillness. It is suitable for all levels — beginners through to experienced practitioners —\nand is particularly well-suited for children and those seeking calm, grounded movement.',
      },
      {
        question: 'Do you offer yoga classes for children?',
        answer:
          "Yes. Rohita has designed and delivered yoga programmes specifically for children,\nincorporating age-appropriate poses, breathing exercises, storytelling, and relaxation.\nChildren's yoga builds strength, flexibility, coordination, focus, and emotional regulation in\na playful, supportive environment.",
      },
      {
        question: 'I have never done yoga before. Can I still join?',
        answer:
          'Absolutely. All yoga classes with Rohita welcome beginners warmly. You do not need to be\nflexible, fit, or experienced. You need only a willingness to breathe, move, and be present. Every\npose has variations and modifications — no one is left behind',
      },
      {
        question: 'Do you offer online yoga classes?',
        answer:
          'Yes. Both individual and group yoga sessions are available online via video conferencing.\nOnline classes are just as effective as in-person sessions and allow you to practise from the\ncomfort and safety of your own home.',
      },
    ],
    buttonText: '',
    buttonLink: '',
  },

  'vertical-4': {
    title: 'Happiness and well being',
    subtitle: '',
    heading: 'Happiness & Wellness Courses',
    paragraph:
      'Practical and enriching courses that help individuals develop positive habits, emotional balance, gratitude, and a resilient mindset for a happier and healthier life.\n\nIncludes:\n● Wellness programs for all ages\n● Stress management techniques\n● Gratitude and self-awareness practices\n● Family and group wellness sessions',
    videoLink: '',
    images: [
      {
        title: 'Happiness and well being',
        subtitle: '',
        img: 'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e4780038baa3c4a2/view?project=6a257faa0031af0897bb',
      },
    ],
    reviews: [],
    faqs: [
      {
        question: 'Who is wellness coaching for?',
        answer:
          'Wellness coaching is for anyone who feels that something is out of balance — parents who are\noverwhelmed, professionals who feel stuck, young people navigating pressure, or anyone who\nsimply wants to feel better in their day-to-day life. You do not need to be in crisis to benefit\nfrom coaching. Many clients come simply because they want more joy, clarity, and intention\nin their lives.',
      },
      {
        question: 'How is coaching different from therapy or counselling?',
        answer:
          'Coaching is forward-focused — it works from where you are now toward where you want to\nbe. It is not therapy or counselling, and Rohita does not diagnose, treat, or manage clinical\nmental health conditions. If you are experiencing a mental health condition, we encourage\nyou to seek support from a qualified mental health professional alongside any coaching work.',
      },
      {
        question: 'Is coaching available for children and young people?',
        answer:
          'Yes. Rohita offers age-appropriate wellness coaching and happiness sessions for children (8+)\nand teenagers, with a focus on emotional resilience, self-esteem, managing big feelings, and\nbuilding healthy habits. All sessions for minors require parental consent and are conducted\nwith full transparency with parents.',
      },
      {
        question: 'Do you offer a free consultation before I commit?',
        answer:
          'Yes. We offer a complimentary 20-minute discovery call so you can meet Rohita, ask\nquestions, share what you are looking for, and decide if our coaching approach is the right fit\nfor you. There is no obligation to continue after the discovery call.',
      },
    ],
    buttonText: '',
    buttonLink: '',
  },

  popup_settings: {
    title: 'Discover your Happiness level',
    content: "Pause and Reflect! what's your Happiness score?",
    btnText: 'Click here to check how happy you ',
    link: 'https://docs.google.com/forms/d/e/1FAIpQLSfMjGsQJjxsGaDu11g3B2MJGaIhZTccqe1wGpmP7cCauIpYAg/viewform?usp=header',
    image:
      'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25c2ea002ed566444a/view?project=6a257faa0031af0897bb',
    showCarouselNames: false,
    showCarouselButtons: false,
  },

  announcement: {
    text: '.',
    link: '',
    status: 'inactive',
  },

  automations: {
    greetingPrefix: 'Hey',
    contactAutoMessage:
      'Thank you for reaching out. A team member will be in touch with you shortly.',
  },
};

export const SEED_BLOGS: Record<string, Record<string, unknown>> = {
  'she-who-pauses-leads': {
    title: 'She Who Pauses, Leads',
    content:
      'There is something quietly revolutionary about a woman who chooses to pause. In a world that applauds\nwomen for doing more, being more, giving more, the act of sitting still — of breathing, noticing, and simply\nbeing — is an act of profound self-respect. Mindfulness is that act, practised daily, until presence becomes not a\nmoment stolen from life but the very quality through which life is lived. For women, who so often measure their\nworth by what they produce, provide, and sacrifice, mindfulness offers a different measure entirely — the quality\nof attention you bring to your own inner life. It teaches us to recognise the early signs of stress, depletion, and\noverwhelm before they become illness, breakdown, or burnout — and to respond with care rather than pushing\nthrough. It gives women a language for their emotional experience — not to be managed or suppressed, but to\nbe understood, honoured, and gently released. Mindfulness also helps women reconnect with their intuition —\nthat quiet inner knowing that so often gets buried beneath the demands and opinions of the world around\nthem. For women raising children, the practice is doubly powerful: a woman who knows how to be present with\nherself is one who can be truly present with her child, and that quality of presence is the most nourishing gift a\nmother can offer. For women in midlife and beyond — navigating identity, purpose, and the physical changes\nthat no one adequately prepares us for — mindfulness provides a steadying anchor, a way of meeting change\nwith grace rather than resistance. Ultimately, mindfulness for women is not about achieving a calmer life. It is\nabout becoming a woman who carries calm within her, regardless of the life around her.',
    date: 'Jun 2, 2026, 17:41',
    image:
      'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e5af003c11d67633/view?project=6a257faa0031af0897bb',
    tags: 'therapy, wellness',
  },
};

export const SEED_PAGES: Record<string, Record<string, unknown>> = {
  'about-me': {
    slug: 'about-me',
    title: 'About Me',
    content:
      'Some people find their calling in a classroom. Rohita Mullapudi found hers across fifteen\nyears of asking one question — how does a child really learn? That question has taken her\nfrom curriculum design studios to research labs, from yoga mats to mindfulness circles,\nand ultimately to building something she believes the world needs more of: a space where\nchildren and adults can grow from the inside out.\n\nA seasoned curriculum designer and creative content developer, Rohita has spent over a\ndecade and a half crafting learning experiences that go far beyond textbooks. Her work\nspans diverse areas of education — designing creative, competency-based content that\nmeets learners where they are and challenges them to reach further. Her proprietary\ncurriculum framework — Connecting Concepts — is an interdisciplinary methodology\nthat integrates subjects, life skills, and values into cohesive, meaningful learning\nexperiences. Rohita also designs bespoke worksheets and educational content grounded in\nthis approach, serving schools, educators, and parents who believe that how a child learns\nmatters as much as what they learn.\nCertified in Hatha Yoga, Rohita teaches yoga to children and adults, integrating breath,\nmovement, and mindfulness into her wider wellness offering. As a Certified Mindfulness\nInstructor, she has designed and delivered mindfulness programmes across age groups,\nwith a particular focus on building emotional resilience and self-awareness in children\nfrom an early age. As an Internationally Certified Happiness and Wellness Coach, she\ndraws on positive psychology and yogic principles to help individuals build sustainable\nwellbeing from the inside out.\n\nRohita Mullapudi doesn’t simply want to build a business. She wants to build a world\nwhere children grow up knowing how to be well — and where learning and living are\nnever two separate things.',
    image:
      'https://tor.cloud.appwrite.io/v1/storage/buckets/zenDownloads/files/6a25e4c0002f0347f870/view?project=6a257faa0031af0897bb',
  },
  privacypolicy: {
    slug: 'privacypolicy',
    title: 'privacy policy',
    content:
      "At Zenquillient, we respect your privacy and are committed to protecting your personal information.\n\nInformation We Collect\nWe may collect information such as your name, email address, phone number, and any details you voluntarily provide through contact forms, registrations, or inquiries. We may also collect basic website usage data through cookies and analytics tools.\n\nHow We Use Your Information\nWe use your information to:\n\nRespond to inquiries and provide services\n\nRegister participants for programs and events\n\nImprove our website and offerings\n\nShare updates and relevant information (with your consent)\n\nChildren's Privacy\nFor programs involving children, personal information is collected only with appropriate parental or guardian consent, where required.\n\nInformation Sharing\nWe do not sell, rent, or trade your personal information. Information may be shared only with trusted service providers or when required by law.\n\nData Security\nWe take reasonable measures to protect your information from unauthorized access, misuse, or disclosure.\n\nYour Rights\nYou may request access to, correction of, or deletion of your personal information by contacting us.\n\nContact Us\nIf you have any questions about this Privacy Policy, please contact:\n\nZenquillient\nFounder: Rohita Mullapudi\nEmail: Rohita.zenquillient@gmail.com\nWebsite: www.zenquillient.com",
    image: '',
  },
};

export const SEED_SOCIALS: Record<string, Record<string, unknown>> = {
  instagram: {
    platform: 'Instagram',
    url: 'https://www.instagram.com/zenquillient/',
    abbreviation: 'IG',
  },
  youtube: {
    platform: 'YouTube',
    url: 'http://www.youtube.com/@RohitaMullapudi',
    abbreviation: 'YT',
  },
  google: {
    platform: 'Google',
    url: 'https://share.google/zkoxP8OmFhBh1sVKH',
    abbreviation: 'GO',
  },
};
