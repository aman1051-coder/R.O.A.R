// ROAR fellowship directory: Indian and international fellowships, grants and observerships for
// radiation oncology residents and young radiation oncologists, with what each asks for.
// Checked against each programme's own pages, or recent notices, on CHECKED below. Dates, fees and
// rules change every cycle, so every entry links to the official page; "cycle" says what we last saw.
// To add or correct an entry, edit this file (one object per programme) and push.
window.ROAR_FELLOWSHIPS = (() => {
  const CHECKED = '2026-12-16';

  const DOCS = {
    cv: 'CV (see the CV builder)',
    statement: 'Personal statement or letter of intent',
    lor2: 'Two letters of recommendation',
    lor3: 'Three letters of recommendation',
    degree: 'MD / DNB degree certificate (or proof you will finish before the start date)',
    reg: 'Medical Council registration (NMC / state council)',
    english: 'English test (IELTS or OET, or TOEFL for some programmes)',
    passport: 'Passport valid for the whole stay',
    host: 'Written agreement from a host institution or supervisor',
    pubs: 'List of publications',
    noc: 'No-objection certificate from your institution, if you are employed',
    budget: 'Budget or travel plan',
    project: 'Project plan or learning objectives',
  };

  const list = [
    // ------------------------------------------------------------------ India
    {
      id: 'tmc-mumbai', where: 'India', country: 'India', city: 'Mumbai and Navi Mumbai',
      name: 'Fellowships in Radiation Oncology (site-specific)', org: 'Tata Memorial Centre (TMH and ACTREC)',
      kind: 'Clinical fellowship', duration: '1 year',
      who: 'MD or DNB in Radiation Oncology, or an equivalent postgraduate degree. Some site-specific posts also ask for a year of experience after the degree. Indian nationals. Registration with the Maharashtra Medical Council is needed on joining.',
      docs: ['cv', 'degree', 'reg', 'noc'],
      cycle: 'Advertised on tmc.gov.in through the year. Recent notices covered paediatric, neuro, thoracic and uro-oncology posts; the 2026 ACTREC notice was for posts starting 1 August 2026. Some cycles use walk-in interviews.',
      money: 'Paid post. A 2024 notice gave ₹1,21,200 a month (gross) for MD/DNB holders; check the current notice.',
      url: 'https://tmc.gov.in',
      tips: 'Watch the "Recruitment" and "Academics" notices. Shortlisting can depend on your PG marks and publications, so keep your CV current.',
    },
    {
      id: 'tmc-kolkata', where: 'India', country: 'India', city: 'Kolkata',
      name: 'Radiation Oncology Fellowship', org: 'Tata Medical Center, Kolkata',
      kind: 'Clinical fellowship', duration: 'Check the advertisement (1 to 2 years)',
      who: 'Post MD / DNB in Radiation Oncology.',
      docs: ['cv', 'degree', 'reg'],
      cycle: 'Openings are posted on the Tata Medical Center careers portal when available.',
      money: 'Paid post; see the advertisement.',
      url: 'https://tmckolkata.com/apps/hrd/careers.php',
      tips: 'Create a profile on the careers portal so you can apply as soon as a post opens.',
    },
    {
      id: 'manipal-advanced', where: 'India', country: 'India', city: 'Manipal',
      name: 'Fellowship in Advanced Radiation Oncology Techniques', org: 'Kasturba Medical College, Manipal (MAHE)',
      kind: 'Clinical fellowship', duration: '1 year in the 2025 admission notice (some pages say 24 months)',
      who: 'MD / DNB in Radiation Oncology, or an equivalent qualification recognised by the National Medical Commission. Selection by a departmental test and interview.',
      docs: ['cv', 'degree', 'reg'],
      cycle: 'Through Manipal Academy of Higher Education fellowship admissions; the admissions notice gives dates each year.',
      money: 'See the admissions notice for fees and stipend.',
      url: 'https://manipal.edu/academics/programs/fellowship-in-advanced-radiation-oncology-techniques-kmc-manipal',
      tips: 'Covers IMRT, VMAT, IGRT, SRS, SBRT and image-guided brachytherapy. Manipal also lists SBRT and neuro-radiation oncology fellowships.',
    },
    {
      id: 'manipal-sbrt', where: 'India', country: 'India', city: 'Manipal',
      name: 'Fellowships in SBRT and in Neuro-radiation Oncology', org: 'Kasturba Medical College, Manipal (MAHE)',
      kind: 'Clinical fellowship', duration: 'See the programme page',
      who: 'Postgraduate qualification in Radiation Oncology; see the programme page for details.',
      docs: ['cv', 'degree', 'reg'],
      cycle: 'Through the MAHE fellowship admissions.',
      money: 'See the admissions notice.',
      url: 'https://www.manipal.edu/kmc-manipal/program-list/Fellowship-SBRT.html',
    },
    {
      id: 'aroi-fellowships', where: 'India', country: 'India and abroad', city: '',
      name: 'AROI fellowships and grants', org: 'Association of Radiation Oncologists of India (AROI)',
      kind: 'Fellowship grant', duration: 'Short attachments; varies by award',
      who: 'AROI life members working full time in radiation oncology, mostly with MD / DNB, with age limits for some awards. One award funds training at higher centres within India; others support training abroad.',
      docs: ['cv', 'pubs'],
      cycle: 'Announced each year in the AROI fellowships and awards document; selection usually includes an interview at the annual conference (AROICON). Applicants email a CV with publications, their AROI life membership number, proof of date of birth and a declaration that they work full time in radiation oncology.',
      money: 'Fixed grants; see the current AROI document.',
      url: 'https://aroi.org/pdf/AROI-FELLOWSHIP-GRANTS-AWARDS-2026.pdf',
      tips: 'Presenting a paper at AROICON helps: some awards give preference to presenters.',
    },
    {
      id: 'mrvv-brachy', where: 'India', country: 'India', city: 'Hyderabad',
      name: 'Fellowship in Brachytherapy', org: 'Malla Reddy Vishwavidyapeeth',
      kind: 'Clinical fellowship', duration: '1 year',
      who: 'See the fellowship notice.',
      docs: ['cv', 'degree', 'reg'],
      cycle: 'See the university notice.',
      money: 'See the notice.',
      url: 'https://mrvv.edu.in/wp-content/uploads/2026/02/FELLOWSHIP-IN-BRACHYTHERAPY.pdf',
    },
    {
      id: 'apollo-proton', where: 'India', country: 'India', city: 'Chennai',
      name: 'Proton therapy training and the annual Proton Practicum', org: 'Apollo Proton Cancer Centre',
      kind: 'Course or training', duration: 'Short course',
      who: 'Practising radiation oncologists and medical physicists. A formal radiation oncology fellowship is not listed publicly; ask the centre.',
      docs: ['cv'],
      cycle: 'The Proton Practicum is held once a year; dates are announced on the centre\'s pages.',
      money: 'Course fee; see the announcement.',
      url: 'https://www.apollohospitals.com/hospitals/apollo-proton-cancer-centre-chennai',
    },

    // ------------------------------------------------------------------ Europe and international bodies
    {
      id: 'eso-ro', where: 'International', country: 'Europe', city: '',
      name: 'Radiation Oncology Fellowship Programme', org: 'European School of Oncology (ESO), endorsed by ESTRO',
      kind: 'Clinical fellowship', duration: '6 months',
      who: 'Radiation oncologists early in their career. You must find a European host institution and get its agreement before applying. See the programme page for the full criteria.',
      docs: ['cv', 'statement', 'lor2', 'host', 'project', 'english'],
      cycle: 'The last deadline was 29 October 2026; expect the next call in the second half of 2027.',
      money: '€2,500 a month (gross) for six months.',
      url: 'https://www.eso.net/catalogue/detail/?id=A121932',
      tips: 'Contact possible host departments early. A short, specific learning plan (for example image-guided brachytherapy or SBRT) makes a stronger case.',
    },
    {
      id: 'estro-visits', where: 'International', country: 'Europe', city: '',
      name: 'Educational visits and course grants', org: 'ESTRO School',
      kind: 'Travel grant', duration: 'Short visits (about 1 to 3 weeks) or a course',
      who: 'ESTRO members working in radiation oncology. Course grants help trainees attend ESTRO School courses.',
      docs: ['cv', 'statement', 'host', 'budget'],
      cycle: 'For 2027 visits the deadline was 30 October 2026; ESTRO 2027 course grants close 30 January 2027.',
      money: 'Covers part of travel and stay; see the call.',
      url: 'https://www.estro.org/Education/Activities',
      tips: 'ESTRO membership for trainees is inexpensive and opens most of these grants.',
    },
    {
      id: 'estro-solidarity', where: 'International', country: 'Europe', city: '',
      name: 'Solidarity Fund travel grants for the ESTRO congress', org: 'ESTRO',
      kind: 'Travel grant', duration: 'Congress attendance',
      who: 'ESTRO members currently in training; aimed at people from lower- and middle-income countries.',
      docs: ['cv', 'statement'],
      cycle: 'For the 2027 congress the deadline was 11 December 2026; the next call usually opens in the autumn.',
      money: 'A fixed grant towards travel and registration.',
      url: 'https://www.estro.org/Membership/ESTRO-Solidarity-Fund-Travel-Grants',
    },
    {
      id: 'eurobrachy', where: 'International', country: 'Europe', city: '',
      name: 'EuroBrachytherapy Fellowship', org: 'GEC-ESTRO',
      kind: 'Clinical fellowship', duration: 'Short attachment at a European brachytherapy centre',
      who: 'Radiation oncologists who want hands-on image-guided brachytherapy training.',
      docs: ['cv', 'statement', 'lor2'],
      cycle: 'Recent calls closed in mid-February (15 February 2026). Watch for the 2027 call.',
      money: 'See the call.',
      url: 'https://www.estro.org/About/Newsroom/Newsletter/Brachytheraphy/EuroBrachytherapy-Fellowship',
    },
    {
      id: 'eortc', where: 'International', country: 'Belgium', city: 'Brussels',
      name: 'EORTC Fellowship Programme (including radiotherapy quality assurance)', org: 'EORTC',
      kind: 'Research fellowship', duration: 'Up to 3 years',
      who: 'Physicians, statisticians and scientists interested in clinical trials. Radiotherapy QA fellowships suit radiation oncologists.',
      docs: ['cv', 'statement', 'lor2', 'pubs'],
      cycle: 'Open positions are posted on the EORTC fellowship page when available.',
      money: 'Funded fellowship; see the post.',
      url: 'https://www.eortc.org/careers/fellowship/',
    },
    {
      id: 'uicc-technical', where: 'International', country: 'Worldwide', city: '',
      name: 'Technical Fellowships', org: 'Union for International Cancer Control (UICC)',
      kind: 'Short visit', duration: '2 weeks to 2 months',
      who: 'Cancer professionals who want to learn a specific skill at a host institution abroad. Full criteria are published with each call.',
      docs: ['cv', 'host', 'project', 'budget'],
      cycle: 'The 2026 call ran from 3 April to 4 June 2026; expect a similar window in 2027.',
      money: 'Covers travel and living costs for the visit.',
      url: 'https://www.uicc.org/what-we-do/member-benefits/learning-and-development/fellowships/technical-fellowships',
    },
    {
      id: 'uicc-yy', where: 'International', country: 'Worldwide', city: '',
      name: 'Yamagiwa-Yoshida Memorial International Study Grants', org: 'UICC',
      kind: 'Research grant', duration: 'About 1 to 3 months',
      who: 'Cancer researchers with peer-reviewed cancer research publications. You must return to your home institution afterwards. Not open to people linked to the tobacco industry.',
      docs: ['cv', 'pubs', 'host', 'project'],
      cycle: 'The last call ran from 15 September to 17 November 2025.',
      money: 'Covers travel and living costs.',
      url: 'https://www.uicc.org/what-we-do/member-benefits/learning-and-development/fellowships/yamagiwa-yoshida-memorial',
    },
    {
      id: 'asco-idea', where: 'International', country: 'USA', city: '',
      name: 'International Development and Education Award (IDEA)', org: 'ASCO / Conquer Cancer',
      kind: 'Travel award and mentorship', duration: 'Annual meeting plus a visit to a mentor\'s institution',
      who: 'Early-career oncologists (any specialty, including radiation oncology) from low- and middle-income countries, under 10 years from finishing oncology training, who have not had the award before.',
      docs: ['cv', 'statement', 'lor2', 'project'],
      cycle: 'Applications usually open in July and close in early October (the 2027 cycle closed 1 October 2026).',
      money: 'Travel, registration and the mentor visit are paid for.',
      url: 'https://www.asco.org/IDEA',
      tips: 'Indian applicants are eligible. A clear plan for what you will take back to your department matters.',
    },
    {
      id: 'iaea', where: 'International', country: 'Worldwide', city: '',
      name: 'IAEA fellowships and course places', org: 'International Atomic Energy Agency',
      kind: 'Fellowship or course place', duration: 'From a week-long course to several months',
      who: 'Radiation oncology trainees (often with at least a year of experience) and specialists, nominated by their government under an IAEA technical cooperation project.',
      docs: ['cv', 'noc'],
      cycle: 'Calls go to the National Liaison Officer; in India nominations go through the Department of Atomic Energy. Deadlines are strict.',
      money: 'Usually fully funded.',
      url: 'https://www.iaea.org',
      tips: 'Ask your head of department to watch for IAEA course calls circulated to institutions.',
    },

    // ------------------------------------------------------------------ UK, Canada, Australia, Asia
    {
      id: 'rcr-mti', where: 'International', country: 'United Kingdom', city: '',
      name: 'Medical Training Initiative (MTI) in Clinical Oncology', org: 'The Royal College of Radiologists',
      kind: 'Clinical training post', duration: 'Up to 2 years',
      who: 'Overseas doctors competent to the level of a UK trainee who has finished core medical training. You need a post in an NHS department with a supervising consultant; the RCR sponsors your GMC registration, and you travel on the Government Authorised Exchange visa.',
      docs: ['cv', 'degree', 'english', 'lor3', 'passport'],
      cycle: 'Rolling: applications are made once an NHS post is found.',
      money: 'Paid NHS salary.',
      url: 'https://www.rcr.ac.uk/exams-training/medical-training-initiative-mti/eligibility-criteria/',
      tips: 'Find the post first (NHS Jobs, or by writing to departments), then apply for sponsorship. Start the English test early.',
    },
    {
      id: 'uoft', where: 'International', country: 'Canada', city: 'Toronto',
      name: 'Radiation Oncology Fellowship Program', org: 'University of Toronto (Princess Margaret and Odette Cancer Centres)',
      kind: 'Clinical and research fellowship', duration: '1-year clinical research or 2-year research stream',
      who: 'Qualified radiation oncologists. International applicants also need to meet the University of Toronto English requirement.',
      docs: ['cv', 'statement', 'lor3', 'english', 'degree'],
      cycle: '20 to 25 places a year across tumour sites. Apply well ahead of the start date; see the programme page for the intake.',
      money: 'Funded fellowships; see the programme page.',
      url: 'https://radonc.utoronto.ca/radiation-oncology-fellowship',
      tips: 'Write to the site group lead whose work matches yours, as well as applying centrally.',
    },
    {
      id: 'petermac', where: 'International', country: 'Australia', city: 'Melbourne',
      name: 'Radiation Oncology Fellow posts', org: 'Peter MacCallum Cancer Centre',
      kind: 'Clinical fellowship', duration: 'Usually 1 to 2 years',
      who: 'Specialist radiation oncologists (or about to finish), usually within 5 years of training, with a qualification registrable in Australia (AHPRA).',
      docs: ['cv', 'statement', 'lor3', 'english'],
      cycle: 'Posts are advertised on the Peter Mac careers site. A joint two-year international fellowship with The Christie (Manchester) has been offered in some years.',
      money: 'Paid post.',
      url: 'https://careers.petermac.org',
      tips: 'Check the Medical Board of Australia pathway for international medical graduates before you apply; registration takes time.',
    },
    {
      id: 'nccs', where: 'International', country: 'Singapore', city: 'Singapore',
      name: 'Radiation Oncology Fellowship', org: 'National Cancer Centre Singapore',
      kind: 'Clinical fellowship', duration: '6 to 12 months',
      who: 'Qualified doctors who meet the department\'s criteria.',
      docs: ['cv', 'degree', 'reg'],
      cycle: 'Email your CV with the period and division you want to pgeu@nccs.com.sg, then complete the NCCS application form. You have three weeks to accept an offer.',
      money: 'Administrative fee of S$160.50; bring your own medical insurance for the whole stay. Funding is not listed.',
      url: 'https://www.nccs.com.sg/education/division-of-cancer-education/fellowships-and-training/radiation-oncology-fellowship',
    },

    // ------------------------------------------------------------------ Observerships
    {
      id: 'mda-observer', where: 'International', country: 'USA', city: 'Houston',
      name: 'Observer programme in Radiation Oncology', org: 'MD Anderson Cancer Center',
      kind: 'Observership', duration: 'Up to 30 days, November to April only',
      who: 'Professionals invited by a radiation oncology faculty member who agrees to host. English proficiency is required (IELTS 6.5 is listed).',
      docs: ['cv', 'host', 'english', 'passport'],
      cycle: 'Apply at least four weeks before; observers are not taken from May to October.',
      money: 'Department fee US$1,000 plus the institutional fee of US$2,000 (professional observers). You pay travel and stay.',
      url: 'https://mdanderson.org/education-training/outreach-programs/observer-programs/observer-opportunities-in-radiation-oncology.html',
    },
    {
      id: 'utsw-observer', where: 'International', country: 'USA', city: 'Dallas',
      name: 'Radiation Oncology Observership', org: 'UT Southwestern Medical Center',
      kind: 'Observership', duration: 'Short',
      who: 'See the application process page.',
      docs: ['cv', 'statement', 'passport'],
      cycle: 'See the application process page.',
      money: 'No programme fee; you pay travel, stay and visa.',
      url: 'https://www.utsouthwestern.edu/departments/radiation-oncology/education-training/observerships/application-process.html',
    },
    {
      id: 'mgh-observer', where: 'International', country: 'USA', city: 'Boston',
      name: 'Radiation Oncology Observership', org: 'Massachusetts General Hospital',
      kind: 'Observership', duration: 'See the programme page',
      who: 'See the programme page.',
      docs: ['cv', 'statement', 'passport'],
      cycle: 'See the programme page.',
      money: 'See the programme page.',
      url: 'https://www.massgeneral.org/cancer-center/radiation-oncology/education-and-training/radiation-oncology-observership',
    },
  ];

  // ---------------------------------------------------------------- Templates
  const TEMPLATES = [
    {
      id: 'statement', title: 'Personal statement or letter of intent',
      intro: 'Most programmes want one page. Write it for this programme: a statement that could be sent anywhere reads like one. Replace everything in [square brackets].',
      text: `[Your name], MD/DNB (Radiation Oncology)
[Current post, institution, city]

Dear [Programme director's name],

I am applying for the [name of fellowship] at [institution], starting [month and year].

Why this area. During my residency at [institution] I [one specific experience, e.g. "planned and followed up 40 patients treated with image-guided cervical brachytherapy"]. It showed me [what you learned or the gap you saw]. I want to [what you want to be able to do after the fellowship].

Why this programme. Your department [something specific: a technique, a trial, a person's work, the case volume]. In particular, [name a project or service] matches [your interest or experience].

What I bring. [Two or three concrete things: a skill, a project, publications, teaching, audit work. Numbers help.]

What I will do with it. When I return to [institution or region], I plan to [concrete plan: start a service, train colleagues, run an audit]. [One sentence on the need where you work.]

Thank you for considering my application. My CV and the letters from [referees' names] are attached.

Yours sincerely,
[Name]
[Email] · [Phone]`,
    },
    {
      id: 'lor', title: 'Letter of recommendation (for your referee)',
      intro: 'Referees are busy. Send them this outline with your CV, the programme details and the deadline. They should write the letter in their own words on letterhead and sign it.',
      text: `[Letterhead of the referee's institution]
[Date]

To the Selection Committee, [name of fellowship], [institution]

Re: Dr [candidate's name]

1. How I know the candidate
I am [referee's position] at [institution]. I have known Dr [name] since [year] as [their resident / junior colleague] and supervised [them] in [clinics, planning, brachytherapy, research] for [period].

2. Clinical ability
[Specific examples: contouring and planning skills, judgement, how they handle difficult cases, comparison with peers, e.g. "among the best three residents I have trained in ten years".]

3. Academic work
[Research, presentations, publications, teaching, audits. What their role was.]

4. Professional qualities
[Reliability, communication with patients and the team, how they respond to feedback.]

5. Fit for this fellowship
[Why this programme suits them and what they will gain and give back.]

I recommend Dr [name] [without reservation / strongly]. Please contact me if you need more information.

[Signature]
[Name, qualifications, designation]
[Email] · [Phone]`,
    },
    {
      id: 'ask-referee', title: 'Email asking someone to be your referee',
      intro: 'Ask at least six weeks before the deadline, and remind them a week before.',
      text: `Subject: Request for a reference: [name of fellowship], deadline [date]

Dear Dr [name],

I am applying for the [name of fellowship] at [institution], which starts in [month and year]. Would you be willing to write a letter of recommendation for me?

I have attached my CV, my draft personal statement and the programme details. The letter should [be uploaded to the portal / emailed to address] by [date]. A short outline of what the programme asks referees to cover is below, in case it helps.

I would be grateful for your support, and happy to meet if you would like to discuss it.

With thanks,
[Name]
[Phone]`,
    },
    {
      id: 'host', title: 'Email to a possible host or supervisor',
      intro: 'Needed for ESO, UICC, ESTRO visits and most observerships. Keep it short and specific, and attach your CV.',
      text: `Subject: [Observership / fellowship] in [area] at [institution], [months, year]

Dear Dr [name],

I am a [radiation oncology resident / consultant] at [institution], India. I have followed your department's work on [specific topic or publication] and would like to spend [length of time] with your team in [months, year] to learn [specific skill].

I am applying for the [grant or fellowship], which [covers my costs / needs a host's agreement by date]. If you are willing to host me, I would need [a letter of acceptance / a short statement of the training plan].

My CV is attached. Thank you for considering this.

Yours sincerely,
[Name]
[Email] · [Phone]`,
    },
    {
      id: 'timeline', title: 'Planning timeline',
      intro: 'Work back from the deadline.',
      text: `12 months before:  Shortlist programmes. Check eligibility, English tests and registration rules.
9 months before:   Take IELTS or OET if needed. Ask your department about leave and a no-objection certificate.
6 months before:   Contact possible hosts or supervisors. Update your CV.
2 months before:   Ask referees (send them your CV, statement and the deadline).
6 weeks before:    Draft your personal statement; ask a mentor to read it.
2 weeks before:    Check every document against the programme's list. Scan certificates.
1 week before:     Remind referees. Submit early: portals slow down near deadlines.
After submitting:  Prepare for the interview: your cases, your plan after the fellowship, questions for them.`,
    },
    {
      id: 'cv-check', title: 'CV checklist for fellowship applications',
      intro: 'Two to four pages. Most recent first.',
      text: `☐ Name, contact details, medical council registration number
☐ Education: MBBS, MD/DNB with institution and year; gold medals or ranks
☐ Training posts: dates, institution, what you did (case numbers if you track them)
☐ Skills: contouring sites, planning systems, techniques (IMRT, VMAT, SBRT, brachytherapy)
☐ Research: publications in reference style, with your position in the author list
☐ Presentations: conference, year, oral or poster
☐ Teaching and audit work
☐ Courses and certificates (ROAR certificates count)
☐ Awards, grants and fellowships
☐ Memberships (ROAR, AROI, ESTRO)
☐ Referees: name, designation, email
☐ No gaps without an explanation; consistent dates and formatting`,
    },
  ];

  return { CHECKED, DOCS, list, TEMPLATES };
})();
