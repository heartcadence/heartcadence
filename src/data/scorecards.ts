// Scorecards at /scorecards/<slug>/ (KB-154 to KB-163).
// One shared engine (src/scripts/scorecard.ts). A new scorecard is new content here, no new code.
// DRAFT CONTENT: every word here is customer-facing and needs Jason's approval before go-live.
// Government facts must be checked against official Government of Canada sources.

export interface Tip { text: string; href?: string; linkText?: string }
export interface Category { id: string; name: string; tips: Tip[] }
export interface Question { cat: string; text: string }
export interface Extra { id: string; text: string; options?: string[] } // no options = free text
export interface Band { min: number; name: string; carrot: string; stick: string }
export interface Scorecard {
  slug: string;
  serviceAnchor?: string; // id of the matching card on /services/
  serviceHref: string;
  serviceLabel: string;
  cardTitle: string; // Resources page card and service card link
  cardText: string;
  title: string; // page heading and hook
  metaTitle: string;
  description: string; // under 160 characters
  lead: string;
  gets: string[];
  resultTitle: string; // "your ... readiness"
  categories: Category[];
  questions: Question[];
  extras: Extra[];
  bands: Band[];
  ctaHigh: { title: string; text: string };
  resultFirst?: true; // show the result before asking for contact details; nothing is sent until that form is
}

// Answers and points. "Not sure" earns a little, since knowing you do not know is a start.
export const ANSWERS = [
  { key: 'yes', label: 'Yes', points: 1 },
  { key: 'no', label: 'No', points: 0 },
  { key: 'unsure', label: 'Not sure', points: 0.25 },
];

const HELP: Extra = {
  id: 'help',
  text: 'How would you like to make these improvements?',
  options: ['Do it myself with a good checklist', 'With expert help along the way', 'Have it done for me, start to finish'],
};

export const scorecards: Scorecard[] = [
  {
    slug: 'phone-system',
    serviceAnchor: 'phones-contact-centre',
    serviceHref: '/services/phones-contact-centre/',
    serviceLabel: 'See our phone and contact centre services',
    cardTitle: 'Phone system buyer checklist',
    cardText: 'Twelve quick questions to see if you are ready to switch business phone or contact centre providers.',
    title: 'Are you ready to choose a new phone system?',
    metaTitle: 'Phone system buyer scorecard',
    description: 'Answer 12 quick questions and see how ready your business is to choose a new phone or contact centre system. Free, about 2 minutes.',
    lead: 'Answer 12 quick questions and see how prepared you are before you talk to providers.',
    gets: ['A readiness score out of 100', 'Your score in 3 key areas', 'Practical tips for your weakest area', 'A printable report'],
    resultTitle: 'phone system readiness',
    categories: [
      { id: 'needs', name: 'Know your needs', tips: [
        { text: 'Sketch your call flow on one page: who answers, which departments, and what happens after hours.' },
        { text: 'List every tool the phone system must work with, such as your CRM, Microsoft Teams or help desk.' },
        { text: 'Decide if your team needs call queues, callbacks and reports before you sit through any demos.' },
      ]},
      { id: 'costs', name: 'Costs and contract', tips: [
        { text: 'Pull your last 3 phone bills and count your users and monthly calls.' },
        { text: 'Find your contract end date and the cost to leave early.' },
        { text: 'Ask each provider for the full cost over the contract: monthly per user, setup, hardware and terms.' },
      ]},
      { id: 'switch', name: 'Ready to switch', tips: [
        { text: 'Ask each provider, in writing, how 911 finds each user’s location, including remote staff.' },
        { text: 'Confirm you can keep every phone number, and ask where call data and recordings are stored.' },
        { text: 'Set a switch-over date, a short training plan and a fallback if something goes wrong.' },
      ]},
    ],
    questions: [
      { cat: 'costs', text: 'I know how many users we have and roughly how many calls we handle each month.' },
      { cat: 'costs', text: 'I know when our current contract ends and what it costs to leave early.' },
      { cat: 'needs', text: 'We know how calls should be routed: auto attendant, departments and after-hours rules.' },
      { cat: 'needs', text: 'We know which tools the phone system must connect to, such as our CRM, Microsoft Teams or help desk.' },
      { cat: 'needs', text: 'We know whether we need contact centre features like call queues, callbacks and reporting.' },
      { cat: 'switch', text: 'The provider has explained how 911 knows each user’s location, including remote workers.' },
      { cat: 'switch', text: 'We can keep all our existing phone numbers, and we know where our call data is stored.' },
      { cat: 'costs', text: 'We have the full cost: monthly per user, one-time setup, hardware and contract terms.' },
      { cat: 'switch', text: 'We have a switch-over plan with a date, staff training and a backup plan.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you plan to make a change?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Not enough time', 'Hard to compare providers', 'Locked into a contract', 'Getting budget approved', 'Getting staff on board'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'Early stage',
        stick: 'A phone contract can last for years. Choosing before you know your needs can mean paying for features you never use, or missing ones you rely on.',
        carrot: 'A few hours of planning now gives you clear quotes you can compare side by side.' },
      { min: 50, name: 'Getting there',
        stick: 'Gaps left until switch-over day are the ones that cause dropped calls, lost numbers and surprise costs.',
        carrot: 'Close the gaps below and you will be ready to compare providers with confidence.' },
      { min: 80, name: 'Ready to buy',
        stick: 'The main risk now is a quote that hides costs, or a switch-over plan with no fallback.',
        carrot: 'You know what you need. The next step is getting quotes that match it.' },
    ],
    ctaHigh: { title: 'Get your quotes checked', text: 'Send us your quotes and we will help you compare them line by line before you sign.' },
  },

  {
    slug: 'service-desk',
    serviceAnchor: 'service-desk',
    serviceHref: '/services/service-desk-itsm/',
    serviceLabel: 'See our service desk services',
    cardTitle: 'Service desk health check',
    cardText: 'Twelve quick questions to see how your support desk is doing, based on ITIL 4 practice.',
    title: 'How healthy is your service desk?',
    metaTitle: 'Service desk health check',
    description: 'Answer 12 quick questions and see how well your service desk handles requests, fixes and reporting. Based on ITIL 4 practice. Free, about 2 minutes.',
    lead: 'Answer 12 quick questions about how your team handles requests, fixes issues and tracks results.',
    gets: ['A health score out of 100', 'Your score in 3 key areas', 'Practical tips for your weakest area', 'A printable report'],
    resultTitle: 'service desk health',
    categories: [
      { id: 'help', name: 'Getting help', tips: [
        { text: 'Give staff one front door for help, such as a portal or one email address, and log every request there.' },
        { text: 'Look at your 20 most common tickets and write a short help article for each one.' },
        { text: 'Write standard steps for your top 5 requests, such as new accounts, access and password resets.' },
      ]},
      { id: 'fix', name: 'Fixing issues', tips: [
        { text: 'Agree on simple priority rules based on how many people are affected and how urgent it is.' },
        { text: 'Hold a short weekly review of repeat issues, and assign someone to find the root cause of each one.' },
        { text: 'Review risky changes before they happen, with a plan to undo them if something breaks.' },
      ]},
      { id: 'measure', name: 'Measuring results', tips: [
        { text: 'Set 2 or 3 targets, such as first response time and fix time by priority, and report on them monthly.' },
        { text: 'Send a one-question satisfaction survey when a ticket is closed.' },
        { text: 'List the features you pay for in your help desk tool and check which ones the team actually uses.' },
      ]},
    ],
    questions: [
      { cat: 'help', text: 'Staff have one place to ask for help, and every request gets logged.' },
      { cat: 'help', text: 'Staff can find answers on their own in a help centre or knowledge base.' },
      { cat: 'help', text: 'Common requests, like new accounts or password resets, follow standard steps.' },
      { cat: 'fix', text: 'Everyone agrees on how urgent an issue is, using clear priority rules.' },
      { cat: 'fix', text: 'When the same issue keeps happening, someone finds and fixes the root cause.' },
      { cat: 'fix', text: 'Changes to our systems are reviewed and planned before they happen.' },
      { cat: 'measure', text: 'We have agreed response and fix times, and we track whether we meet them.' },
      { cat: 'measure', text: 'We regularly ask staff how happy they are with the help they get.' },
      { cat: 'measure', text: 'Our help desk tool does what we need, and the team uses it fully.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you want to improve your service desk?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Not enough people', 'Our tool does not fit', 'No clear process', 'No time to improve', 'Getting budget approved'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'Needs attention',
        stick: 'When requests get lost and issues repeat, staff lose hours waiting and your support team spends its days firefighting.',
        carrot: 'A few basic practices, done well, make support faster and calmer for everyone.' },
      { min: 50, name: 'Solid base',
        stick: 'Gaps in root-cause fixes and measuring mean the same problems keep costing you time.',
        carrot: 'Close the gaps below to move from reacting to improving.' },
      { min: 80, name: 'Healthy',
        stick: 'The risk now is drift. Good habits slip when the team changes or ticket volume grows.',
        carrot: 'Your service desk has strong habits. The next step is fine-tuning and showing its value to leadership.' },
    ],
    ctaHigh: { title: 'Get an outside view', text: 'We can review your setup and reports and point out the next improvements worth making.' },
  },

  {
    slug: 'government-ready',
    serviceHref: '/government/',
    serviceLabel: 'See how we help with Government contracts',
    cardTitle: 'Government-ready checklist',
    cardText: 'Twelve quick questions to see what you have in place, and what is missing, before you bid.',
    title: 'Are you ready to bid on Government contracts?',
    metaTitle: 'Government-ready scorecard',
    description: 'Answer 12 quick questions and see what your business has in place, and what is missing, before you bid on federal contracts. Free, about 2 minutes.',
    lead: 'Answer 12 quick questions and see what you have in place, and what is missing, before you bid on a federal contract.',
    gets: ['A readiness score out of 100', 'Your score in 3 key areas', 'Practical tips with links to official sources', 'A printable report'],
    resultTitle: 'Government readiness',
    categories: [
      { id: 'register', name: 'Registration', tips: [
        { text: 'Get a business number from the Canada Revenue Agency. It is the starting point for registering as a federal supplier.',
          href: 'https://canadabuys.canada.ca/en/getting-started/preparing-sell-government', linkText: 'CanadaBuys: preparing to sell to the Government' },
        { text: 'Check whether you must register for GST/HST. You must register once your taxable sales pass $30,000 in one calendar quarter or over four quarters in a row.',
          href: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/when-register-charge', linkText: 'CRA: when to register for GST/HST' },
        { text: 'Register as a supplier in SAP Business Network and complete your profile before you need it. Many federal tenders are bid through it.' },
        { text: 'Find the UNSPSC and NAICS codes that describe what you sell, and use them to set up saved searches on CanadaBuys.' },
      ]},
      { id: 'bid', name: 'Bid readiness', tips: [
        { text: 'Write a one-page capability statement: what you do, your codes, relevant past work and who to contact.' },
        { text: 'Line up 2 or 3 references for similar work, and ask their permission before you list them.' },
        { text: 'Read a full solicitation before you need to bid on one. Note the mandatory requirements, the evaluation criteria and the pricing format.' },
        { text: 'Procurement Assistance Canada offers free seminars and help for businesses new to federal bidding.',
          href: 'https://canada.ca/pac', linkText: 'Procurement Assistance Canada' },
      ]},
      { id: 'comply', name: 'Compliance', tips: [
        { text: 'Prepare your list of names for integrity verification. For a private corporation, this means all directors and anyone with 5% or more ownership. Leaving it out can disqualify a bid.',
          href: 'https://www.canada.ca/en/public-services-procurement/services/standards-oversight/supplier-integrity-compliance/supplier-guidance/required-information.html', linkText: 'PSPC: information to submit with a bid' },
        { text: 'You cannot apply for security screening on your own. A government department or a cleared contractor must sponsor your organization through the Contract Security Program.',
          href: 'https://www.canada.ca/en/public-services-procurement/services/industrial-security/security-requirements-contracting/organization-security-screening/sponsorship-process.html', linkText: 'PSPC: Contract Security Program sponsorship' },
        { text: 'Read the insurance clauses in solicitations you want, and talk to your broker before you bid.' },
      ]},
    ],
    questions: [
      { cat: 'register', text: 'We have a business number from the Canada Revenue Agency.' },
      { cat: 'register', text: 'We are registered as a supplier in SAP Business Network, used to bid on CanadaBuys tenders.' },
      { cat: 'register', text: 'We know the UNSPSC and NAICS codes that describe what we sell.' },
      { cat: 'bid', text: 'We have an up-to-date one-page capability statement.' },
      { cat: 'bid', text: 'We have 2 or 3 recent references who can speak to similar work.' },
      { cat: 'bid', text: 'We have read a full federal solicitation and know how bids are evaluated and priced.' },
      { cat: 'comply', text: 'We can provide the list of names, such as directors and owners, needed for integrity checks.' },
      { cat: 'comply', text: 'We know whether the contracts we want need security screening, and how sponsorship works.' },
      { cat: 'comply', text: 'We have the business insurance that contracts commonly ask for, such as general liability.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you plan to bid on a Government contract?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Finding the right opportunities', 'Understanding the bid documents', 'Time to write bids', 'Security requirements', 'Pricing a bid'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'Getting started',
        stick: 'A missing registration or form can set a bid aside before anyone reads it.',
        carrot: 'Most of these steps are free, and you can finish them before you find a tender you want.' },
      { min: 50, name: 'Almost ready',
        stick: 'A bid can be disqualified for one missing form or one missed mandatory requirement.',
        carrot: 'Close the gaps below and you will be ready to bid when the right tender appears.' },
      { min: 80, name: 'Bid ready',
        stick: 'The risk now is spending time on bids that are a poor fit for your business.',
        carrot: 'You have the basics in place. The next step is choosing the right opportunities and writing strong bids.' },
    ],
    ctaHigh: { title: 'Get a second set of eyes', text: 'We can review your next bid with you, against every requirement, before you submit it.' },
  },

  {
    slug: 'network-connectivity',
    serviceAnchor: 'networking',
    serviceHref: '/services/#networking',
    serviceLabel: 'See our network and connectivity services',
    cardTitle: 'Network and connectivity check',
    cardText: 'Twelve quick questions to see if your internet, Wi-Fi and network security will keep your team working on a bad day.',
    title: 'Will your business stay online on a bad day?',
    metaTitle: 'Network and connectivity scorecard',
    description: 'Answer 12 quick questions and see how well your internet, Wi-Fi and network security hold up when something goes wrong. Free, about 2 minutes.',
    lead: 'Answer 12 quick questions about your internet, Wi-Fi and network security.',
    gets: ['A readiness score out of 100', 'Your score in 3 key areas', 'Practical tips for your weakest area', 'A printable report'],
    resultTitle: 'network readiness',
    categories: [
      { id: 'internet', name: 'Internet and backup', tips: [
        { text: 'Add a second internet line from a different provider or type, such as fibre plus 4G or 5G, so one outage does not stop work.' },
        { text: 'Use a router that switches to the backup line on its own, and test it by unplugging the main line.' },
        { text: 'Put your contract end dates on the calendar so you can compare prices before they renew.' },
      ]},
      { id: 'wifi', name: 'Wi-Fi and office network', tips: [
        { text: 'Walk your space and note the weak spots, then add or move access points to cover them.' },
        { text: 'Put guests on their own network so they cannot see your staff devices or systems.' },
        { text: 'Set up monitoring that alerts you, or your provider, when the network or a key device goes down.' },
      ]},
      { id: 'security', name: 'Network security', tips: [
        { text: 'Name one person or provider who is responsible for firewall updates and reviews.' },
        { text: 'Give remote staff one secure way to connect, and turn off old accounts and access nobody uses.' },
        { text: 'Book an outside security check once a year, and fix the top findings first.' },
      ]},
    ],
    questions: [
      { cat: 'internet', text: 'If our main internet goes down, a backup connection takes over on its own.' },
      { cat: 'internet', text: 'We get the internet speed we pay for, even at our busiest times of day.' },
      { cat: 'internet', text: 'We have reviewed our internet contracts and costs in the last 12 months.' },
      { cat: 'wifi', text: 'Our Wi-Fi works well in every part of our workspace, including meeting rooms.' },
      { cat: 'wifi', text: 'Guest Wi-Fi is kept separate from the network our staff and systems use.' },
      { cat: 'wifi', text: 'Someone gets an alert when our network goes down, before staff notice.' },
      { cat: 'security', text: 'Someone keeps our firewall updated and reviews it at least every 3 months.' },
      { cat: 'security', text: 'Staff who work from home or on the road connect through a secure, company-approved connection.' },
      { cat: 'security', text: 'An outside expert has checked our network security in the last 12 months.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you plan to make changes to your network?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Getting budget approved', 'Not enough time or staff', 'Not sure what to choose', 'Locked into current contracts'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'At risk',
        stick: 'Your network has gaps that could stop work during an outage or put your data at risk.',
        carrot: 'Most of these gaps are low-cost to fix once you know where to start.' },
      { min: 50, name: 'Mostly covered',
        stick: 'Your basics are in place, but a few weak spots could still cost you time or money.',
        carrot: 'Fix your weakest area first. It gives you the biggest gain for the effort.' },
      { min: 80, name: 'Well connected',
        stick: 'The risk now is drift. Contracts renew, equipment ages and settings change over time.',
        carrot: 'Your network is in good shape. Review contracts and security once a year to keep it that way.' },
    ],
    ctaHigh: { title: 'Get your contracts checked', text: 'Send us your current internet and network contracts and we will compare them with the options available today.' },
  },
  {
    slug: 'digital-certificates',
    serviceAnchor: 'cybersecurity',
    serviceHref: '/services/cybersecurity/',
    serviceLabel: 'See our cybersecurity services',
    cardTitle: 'Digital certificate check',
    cardText: 'Twelve quick questions to see if an expired certificate could take your website, email or VPN offline.',
    title: 'Will an expired certificate take you offline?',
    metaTitle: 'Digital certificate scorecard',
    description: 'Answer 12 quick questions and see how well your business tracks, renews and replaces its digital certificates. Free, about 2 minutes.',
    lead: 'Answer 12 quick questions about how you track, renew and replace your digital certificates.',
    gets: ['A readiness score out of 100', 'Your score in 3 key areas', 'Practical tips for your weakest area', 'A printable report'],
    resultTitle: 'certificate readiness',
    categories: [
      { id: 'know', name: 'Know your certificates', tips: [
        { text: 'Keep one list of every certificate you use, including websites, email, VPN, Wi-Fi and internal systems, with who issued it and when it expires.' },
        { text: 'Give each certificate a named owner, and send renewal notices to a shared mailbox so they are not lost when someone is away.' },
        { text: 'Write down which providers issue your certificates, and limit who is allowed to order new ones.' },
      ]},
      { id: 'renew', name: 'Renewal and automation', tips: [
        { text: 'Set alerts at 30 days and 7 days before every certificate expires.' },
        { text: 'Turn on automatic renewal for your public website certificates. Many hosting and certificate providers support it.' },
        { text: 'After any outage or browser warning, add the missed certificate to your list and find out why the renewal failed.' },
      ]},
      { id: 'change', name: 'Ready for change', tips: [
        { text: 'Public certificates now last 200 days at most. This drops to 100 days on March 15, 2027 and 47 days on March 15, 2029, so plan for renewals that need no manual steps.' },
        { text: 'Replace one certificate from start to finish and time it. This shows how long replacing all of them would take.' },
        { text: 'Ask your key vendors when their products will support newer encryption types, including post-quantum algorithms, and keep their answers on file.' },
      ]},
    ],
    questions: [
      { cat: 'know', text: 'We have one list of every certificate we use, including websites, email, VPN, Wi-Fi and internal systems.' },
      { cat: 'know', text: 'Each certificate has a named owner who gets the renewal notices.' },
      { cat: 'know', text: 'We know which providers issue our certificates and who is allowed to order new ones.' },
      { cat: 'renew', text: 'Someone gets an alert at least 30 days before any certificate expires.' },
      { cat: 'renew', text: 'Our public website certificates renew on their own, with no manual steps.' },
      { cat: 'renew', text: 'In the last 12 months, no expired certificate has caused an outage or a browser warning.' },
      { cat: 'change', text: 'We know public certificates now last 200 days at most, and that this drops to 100 days in March 2027 and 47 days in March 2029.' },
      { cat: 'change', text: 'If we had to, we could replace every certificate within one week.' },
      { cat: 'change', text: 'We know which of our systems and vendors can switch to newer encryption types, such as post-quantum algorithms.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you plan to make changes to how you manage certificates?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Not sure how many certificates we have', 'Not enough time or staff', 'No tool to automate renewals', 'Older systems that are hard to update', 'Getting budget approved'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'At risk',
        stick: 'One missed renewal can take your website, email or VPN offline, and shorter certificate lifespans mean more renewals every year.',
        carrot: 'One certificate list and a few alerts remove most of this risk.' },
      { min: 50, name: 'Mostly covered',
        stick: 'Manual renewal steps that work today will be needed about twice as often from March 2027.',
        carrot: 'Fix your weakest area first. It gives you the biggest gain for the effort.' },
      { min: 80, name: 'Well managed',
        stick: 'The risk now is drift. New systems get added and their certificates never make it onto the list.',
        carrot: 'Your certificates are in good shape. The next step is a plan for changing encryption types when you need to.' },
    ],
    ctaHigh: { title: 'Get your renewal plan checked', text: 'Send us your certificate list and renewal setup, and we will point out the gaps before lifespans get shorter again.' },
  },
  {
    slug: 'customer-experience',
    resultFirst: true,
    serviceAnchor: 'customer-experience',
    serviceHref: '/services/customer-experience/',
    serviceLabel: 'See our customer experience services',
    cardTitle: 'Customer service check',
    cardText: 'Twelve quick questions to see what to look at first: how people get through, how problems get fixed, or whether you can see why customers give up.',
    title: 'What should your customer service fix first?',
    metaTitle: 'Customer service scorecard',
    description: 'Answer 12 quick questions about how people get through, how problems get fixed and whether you can see why customers give up. Free, about 2 minutes.',
    lead: 'When customers give up, your reports may not say why. Answer 12 quick questions and see where to look first.',
    gets: ['A score out of 100', 'Your score in 3 key areas', 'Practical tips for your weakest area', 'A printable report if you tell us where you work'],
    resultTitle: 'customer service snapshot',
    categories: [
      { id: 'reach', name: 'Getting through', tips: [
        { text: 'Find out how many people gave up last week, on the phone, in chat and anywhere else you can count. A rough number is enough to start.' },
        { text: 'Draw a simple journey map for your most common request: how someone reaches you, each menu or transfer, and who answers in the end.' },
        { text: 'List what your phone and contact tools cannot do today, and find the date the contract ends or support stops.' },
      ]},
      { id: 'work', name: 'Fixing the cause', tips: [
        { text: 'Ask a few agents what they type or copy by hand every day. Start with what comes up most.' },
        { text: 'Do a ticket workflow review: follow one common request from first contact to close, and mark every handoff and wait.' },
        { text: 'Pick one reason people keep coming back, and name one person to find and fix the cause.' },
      ]},
      { id: 'know', name: 'Knowing why', tips: [
        { text: 'Take the people who gave up last week and try to find out how many came back, and why. Whatever your system cannot tell you goes at the top of your list of gaps.' },
        { text: 'Sketch a voice of the customer design on one page: where you hear from people, who reads it and who acts on it.' },
        { text: 'Read or listen to a few contacts each week with a short checklist. Include some where the person had to come back.' },
      ]},
    ],
    questions: [
      { cat: 'reach', text: 'We know how many people give up before they reach someone.' },
      { cat: 'reach', text: 'Most people reach someone who can help them without being transferred.' },
      { cat: 'reach', text: 'Our phone and contact tools can route contacts the way we need them to.' },
      { cat: 'work', text: 'When people keep contacting us about the same thing, someone is responsible for fixing the cause.' },
      { cat: 'work', text: 'When a request moves to another team, the person does not have to explain it again.' },
      { cat: 'work', text: 'Our agents enter each piece of information only once.' },
      { cat: 'know', text: 'When a service number gets worse, our reports can show us why.' },
      { cat: 'know', text: 'In the last 3 months, we changed something because of what customers told us.' },
      { cat: 'know', text: 'Someone reviews a sample of our customer contacts for quality at least once a month.' },
    ],
    extras: [
      { id: 'timing', text: 'When do you plan to make changes to your customer service?', options: ['Within 3 months', 'In 3 to 6 months', 'In 6 to 12 months', 'Just researching for now'] },
      { id: 'obstacle', text: 'What is your biggest obstacle right now?', options: ['Not enough time or staff', 'Not sure where to start', 'Systems that do not connect', 'Locked into current contracts', 'Getting budget approved', 'Pressure to add AI before we are ready'] },
      HELP,
    ],
    bands: [
      { min: 0, name: 'Start with the basics',
        stick: 'If you buy new technology before these gaps are understood, you can carry the same problems into the new system.',
        carrot: 'You do not need a big project to begin. Start with the tips below.' },
      { min: 50, name: 'Partly in place',
        stick: 'The gaps that are left can mean people repeat themselves, or staff do by hand what a system should do.',
        carrot: 'Some things are working. Work through the tips below before you add anything new.' },
      { min: 80, name: 'Strong habits',
        stick: 'The risk now is drift. Volumes shift, teams change and routing rules get old.',
        carrot: 'Your answers show good habits. Check them again before your next contract or budget decision.' },
    ],
    ctaHigh: { title: 'Test your next step', text: 'Bring your plans to a short call. We will talk through what you want to change, and in what order.' },
  },
];

export const scorecardForService = (anchor: string) => scorecards.find((s) => s.serviceAnchor === anchor);
export const scorecardForServicePage = (href: string) => scorecards.find((s) => s.serviceHref === href);
