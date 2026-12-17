// ROAR fellowship directory: fellowships, observerships, courses and funding schemes worldwide for
// radiation oncology residents and young radiation oncologists, country by country, with who can apply,
// what each asks for and when it closes.
// Checked against each programme's own pages or recent notices on CHECKED below. Dates, fees and rules
// change every cycle, so every entry links to the official page.
//   next: { date, sure }  sure = true when the date was published for the coming cycle;
//                         sure = false when it is our estimate from the last cycle ("expected").
//   next: { rolling: true } when applications are taken all year.
//   next: null            when no date is published.
// To add or correct an entry, edit this file (one object per programme) and push.
window.ROAR_FELLOWSHIPS = (() => {
  const CHECKED = '2026-12-17';

  const DOCS = {
    cv: 'CV (see the CV builder)',
    statement: 'Personal statement or letter of intent',
    lor2: 'Two letters of recommendation',
    lor3: 'Three letters of recommendation',
    degree: 'MD / DNB degree certificate (or proof you will finish before the start date)',
    marks: 'MBBS and MD / DNB mark sheets',
    reg: 'Medical council registration (NMC / state council)',
    goodstanding: 'Certificate of good standing from your medical council',
    english: 'English test result (IELTS or OET; TOEFL for some programmes)',
    passport: 'Passport valid for the whole stay',
    host: 'Written agreement from a host institution or supervisor',
    pubs: 'List of publications',
    noc: 'No-objection certificate from your institution, if you are employed',
    budget: 'Budget or travel plan',
    project: 'Project plan or learning objectives',
    experience: 'Experience certificates',
    dob: 'Proof of date of birth',
    membership: 'Society membership number',
    insurance: 'Health and travel insurance for the whole stay',
    photo: 'Recent passport-size photograph',
  };

  // Regions used for the "by country" view, in display order.
  const REGIONS = ['India', 'Worldwide', 'Europe', 'United Kingdom', 'North America', 'Asia-Pacific'];

  const list = [
    // ================================================================== INDIA
    {
      id: 'tmc-mumbai', region: 'India', country: 'India', city: 'Mumbai and Navi Mumbai',
      name: 'TMC fellowships in Radiation Oncology (site-specific)', org: 'Tata Memorial Centre (TMH and ACTREC)',
      kind: 'Clinical fellowship', topics: ['General', 'Thoracic', 'GU', 'Neuro', 'Paediatric'], funding: 'Paid post', duration: '1 year',
      who: 'MD or DNB in Radiation Oncology, or an equivalent postgraduate degree. Indian nationals. Some site-specific posts also ask for experience after the degree. Age and experience are counted on a fixed date given in each notice.',
      needs: ['Maharashtra Medical Council registration on joining', 'Security deposit (forfeited if a 1-year fellow leaves early)'],
      docs: ['cv', 'degree', 'marks', 'reg', 'experience', 'dob', 'noc'],
      next: null,
      cycle: 'Advertised on the TMC and ACTREC careers pages through the year. The 2026 ACTREC notice covered posts starting 1 August 2026; recent TMH notices covered paediatric, neuro, thoracic and uro-oncology fellowships. Some cycles use walk-in interviews, and a shortlist is published before the interview.',
      money: 'Paid post. A 2024 notice gave ₹1,21,200 a month (gross) for MD/DNB holders; check the current notice.',
      url: 'https://tmc.gov.in/postmaster/Careers.aspx',
      tips: 'Check the TMC and ACTREC careers pages every couple of weeks from March to July, when most notices appear. Shortlisting can depend on PG marks and publications, so keep your CV current.',
    },
    {
      id: 'tmc-kolkata', region: 'India', country: 'India', city: 'Kolkata',
      name: 'Radiation Oncology Fellowship', org: 'Tata Medical Center, Kolkata',
      kind: 'Clinical fellowship', topics: ['General'], funding: 'Paid post', duration: '1 to 2 years (see the advertisement)',
      who: 'Post MD / DNB in Radiation Oncology.',
      needs: ['West Bengal Medical Council registration on joining'],
      docs: ['cv', 'degree', 'reg', 'experience'],
      next: null,
      cycle: 'Openings are posted on the Tata Medical Center careers portal when available.',
      money: 'Paid post; see the advertisement.',
      url: 'https://tmckolkata.com/apps/hrd/careers.php',
      tips: 'Create a profile on the careers portal so you can apply as soon as a post opens.',
    },
    {
      id: 'manipal-advanced', region: 'India', country: 'India', city: 'Manipal',
      name: 'Fellowship in Advanced Radiation Oncology Techniques', org: 'Kasturba Medical College, Manipal (MAHE)',
      kind: 'Clinical fellowship', topics: ['SBRT/SRS', 'Brachytherapy'], funding: 'Varies', duration: '1 year in the 2025 notice (some pages say 2 years)',
      who: 'MD / DNB in Radiation Oncology, or an equivalent qualification recognised by the National Medical Commission. Covers SBRT and image-guided brachytherapy.',
      needs: ['NMC-recognised PG qualification'],
      docs: ['cv', 'degree', 'marks', 'reg'],
      next: null,
      cycle: 'Through the MAHE fellowship admissions, usually announced once a year.',
      money: 'Course fee and any stipend are given in the admissions notice.',
      url: 'https://www.manipal.edu/kmc-manipal/program-list/fellowship-in-advanced-radiation-oncology-techniques.html',
    },
    {
      id: 'manipal-sbrt', region: 'India', country: 'India', city: 'Manipal',
      name: 'Fellowships in SBRT and in Neuro-radiation Oncology', org: 'Kasturba Medical College, Manipal (MAHE)',
      kind: 'Clinical fellowship', topics: ['SBRT/SRS', 'Neuro'], funding: 'Varies', duration: 'See the programme page',
      who: 'Postgraduate qualification in Radiation Oncology; see the programme page for details.',
      needs: [],
      docs: ['cv', 'degree', 'reg'],
      next: null,
      cycle: 'Through the MAHE fellowship admissions.',
      money: 'See the admissions notice.',
      url: 'https://www.manipal.edu/kmc-manipal/program-list/Fellowship-SBRT.html',
    },
    {
      id: 'mrvv-brachy', region: 'India', country: 'India', city: 'Hyderabad',
      name: 'Fellowship in Brachytherapy', org: 'Malla Reddy Vishwavidyapeeth',
      kind: 'Clinical fellowship', topics: ['Brachytherapy'], funding: 'Varies', duration: '1 year',
      who: 'See the fellowship notice.',
      needs: [],
      docs: ['cv', 'degree', 'reg'],
      next: null,
      cycle: 'See the university notice.',
      money: 'See the notice.',
      url: 'https://mrvv.edu.in/wp-content/uploads/2026/02/FELLOWSHIP-IN-BRACHYTHERAPY.pdf',
    },
    {
      id: 'apollo-proton', region: 'India', country: 'India', city: 'Chennai',
      name: 'Proton therapy training and the annual Proton Practicum', org: 'Apollo Proton Cancer Centre',
      kind: 'Course', topics: ['Proton/particle'], funding: 'Self-funded', duration: 'Short course',
      who: 'Practising radiation oncologists and medical physicists. A formal radiation oncology fellowship is not listed publicly; ask the centre.',
      needs: [],
      docs: ['cv'],
      next: null,
      cycle: 'The Proton Practicum is held once a year; dates are announced on the centre\'s pages.',
      money: 'Course fee; see the announcement.',
      url: 'https://www.apollohospitals.com/hospitals/apollo-proton-cancer-centre-chennai',
      tips: 'India\'s only proton centres are few, so a short course here is the most practical way to see proton planning without going abroad.',
    },
    {
      id: 'aiims-brachy-course', region: 'India', country: 'India', city: 'New Delhi (NCI Jhajjar)',
      name: 'AIIMS Brachytherapy Course', org: 'Department of Radiation Oncology, AIIMS New Delhi',
      kind: 'Course', topics: ['Brachytherapy'], funding: 'Self-funded', duration: 'A few days',
      who: 'Radiation oncology postgraduates and early-career consultants, and medical physicists. AIIMS does not advertise a post-MD radiation oncology fellowship; this course is its main training event for outside doctors.',
      needs: [],
      docs: ['cv'],
      next: null,
      cycle: 'The last edition was held in December 2024 at the NCI Jhajjar campus. Watch the AIIMS conference notices for the next one.',
      money: 'Registration fee; see the flyer.',
      url: 'https://aiims.edu/index.php/en/radiothearpy',
    },
    {
      id: 'aroi-fellowships', region: 'India', country: 'India', city: 'Training in India and abroad',
      name: 'AROI fellowships and grants', org: 'Association of Radiation Oncologists of India (AROI)',
      kind: 'Funding scheme', topics: ['General', 'Research'], funding: 'Funded', duration: 'Short attachments; varies by award',
      who: 'AROI life members working full time in radiation oncology, mostly with MD / DNB, with age limits for some awards. One award funds training at higher centres within India; others support training abroad.',
      needs: ['AROI life membership', 'Interview at AROICON for some awards'],
      docs: ['cv', 'pubs', 'membership', 'dob'],
      next: null,
      cycle: 'Announced each year in the AROI fellowships and awards document. Applicants email a CV with publications, their AROI life membership number, proof of date of birth and a declaration that they work full time in radiation oncology. Selection usually includes an interview at the annual conference.',
      money: 'Fixed grants; see the current AROI document.',
      url: 'https://aroi.org/pdf/AROI-FELLOWSHIP-GRANTS-AWARDS-2026.pdf',
      tips: 'Presenting a paper at AROICON helps: some awards give preference to presenters.',
    },
    {
      id: 'dhr-hrd-abroad', region: 'India', country: 'India', city: 'Funding to train abroad',
      name: 'Short-term and long-term fellowships abroad (HRD scheme)', org: 'Department of Health Research (DHR) and ICMR, Government of India',
      kind: 'Funding scheme', topics: ['Research', 'General'], funding: 'Funded', duration: 'Short-term: 15 days to 3 months. Long-term: 6 to 12 months.',
      who: 'Regular faculty and scientists in medical colleges and health research institutions in India, with an age limit (check the call). Suited to young consultants with a faculty post who want to learn a technique abroad and bring it back.',
      needs: ['Regular faculty post in India', 'Host institution abroad', 'Forwarded through your institution', 'Bond to return and serve'],
      docs: ['cv', 'host', 'project', 'noc', 'dob', 'pubs'],
      next: { date: '2027-07-15', sure: false },
      cycle: 'The 2026-27 call opened on 22 April 2026 and closed on 15 July 2026 after an extension. Applications go through the ICMR International Fellowships portal (intfel.icmr.org.in) while a call is open. Expect the 2027-28 call around April to July 2027.',
      money: 'Travel and a monthly stipend abroad (a secondary summary gives US$3,000 a month); check the call.',
      url: 'https://www.icmr.gov.in/icmrobject/uploads/Call/1776842672_call_shortterm_longterm.pdf',
      tips: 'Line up the host and get your head of department\'s support before the call opens; the window is only a few weeks long.',
    },
    {
      id: 'icmr-intl', region: 'India', country: 'India', city: 'Funding to train abroad',
      name: 'ICMR International Fellowship for Indian biomedical scientists', org: 'Indian Council of Medical Research (ICMR)',
      kind: 'Funding scheme', topics: ['Research'], funding: 'Funded', duration: 'Young scientists: usually 3 to 6 months. Senior: shorter.',
      who: 'Indian biomedical scientists in Indian institutions. Separate tracks for young (age limit about 45) and senior scientists.',
      needs: ['Post in an Indian institution', 'Host institution abroad'],
      docs: ['cv', 'host', 'project', 'noc', 'dob', 'pubs'],
      next: null,
      cycle: 'Calls are announced on the ICMR website; dates vary by year.',
      money: 'Travel, a stipend and contingency; see the call.',
      url: 'https://icmr.gov.in/icmr-international-fellowship-programme-for-indian-biomedical-scientists',
    },
    {
      id: 'fulbright-ape', region: 'India', country: 'India', city: 'Funding to go to the USA',
      name: 'Fulbright-Nehru Academic and Professional Excellence Fellowships', org: 'USIEF (United States-India Educational Foundation)',
      kind: 'Funding scheme', topics: ['Research', 'Global oncology'], funding: 'Funded', duration: '4 to 9 months',
      who: 'Indian faculty and professionals (teaching or research tracks) with a host affiliation in the USA. Check the instructions for the minimum experience and whether a PhD is needed for your track.',
      needs: ['US host affiliation', 'Indian citizenship and residence'],
      docs: ['cv', 'statement', 'project', 'lor3', 'host', 'pubs', 'passport'],
      next: { date: '2027-09-15', sure: false },
      cycle: 'For 2027-28 the deadline was 15 September 2026. Expect the 2028-29 call to close around mid-September 2027.',
      money: 'Travel, a monthly stipend and health cover.',
      url: 'https://www.usief.org.in/?p=181',
    },
    {
      id: 'fulbright-postdoc', region: 'India', country: 'India', city: 'Funding to go to the USA',
      name: 'Fulbright-Nehru Postdoctoral Research Fellowships', org: 'USIEF',
      kind: 'Research fellowship', topics: ['Research'], funding: 'Funded', duration: '8 to 24 months',
      who: 'Indian researchers with a PhD awarded within the last four years. An MD alone does not qualify; this suits members who have also completed a PhD.',
      needs: ['PhD within the last 4 years', 'US host'],
      docs: ['cv', 'statement', 'project', 'lor3', 'pubs', 'passport'],
      next: { date: '2027-07-15', sure: false },
      cycle: 'For 2027-28 the deadline was 15 July 2026; finalists are told in April and start in August or September. Expect the next deadline in mid-July 2027.',
      money: 'Monthly stipend, travel and health cover.',
      url: 'https://www.usief.org.in/?p=184',
    },
    {
      id: 'commonwealth', region: 'India', country: 'India', city: 'Funding to study in the UK',
      name: 'Commonwealth Master\'s and PhD Scholarships', org: 'Commonwealth Scholarship Commission (UK), nominated through the Ministry of Education',
      kind: 'Degree scholarship', topics: ['Research', 'Global oncology'], funding: 'Funded', duration: 'Master\'s: 1 year. PhD: 3 to 4 years.',
      who: 'Indian citizens who could not afford UK study without it. Useful for a one-year taught master\'s (for example clinical research, medical physics or global health) or a PhD. Not for clinical training.',
      needs: ['Nomination by the Ministry of Education first', 'UK university place'],
      docs: ['cv', 'statement', 'lor2', 'degree', 'marks', 'project'],
      next: { date: '2027-10-20', sure: false },
      cycle: 'For 2027-28 the CSC deadline was 20 October 2026, after the Indian nomination round. Expect the Ministry of Education\'s nomination call around August to September 2027.',
      money: 'Fees, travel and a living allowance.',
      url: 'https://cscuk.fcdo.gov.uk/scholarships/commonwealth-masters-scholarship/',
    },

    // ================================================================== WORLDWIDE BODIES
    {
      id: 'iaea', region: 'Worldwide', country: 'International', city: '',
      name: 'IAEA fellowships and course places', org: 'International Atomic Energy Agency',
      kind: 'Funding scheme', topics: ['General', 'Brachytherapy', 'Proton/particle'], funding: 'Funded', duration: 'From a week-long course to several months',
      who: 'Radiation oncology trainees (often with at least a year of experience) and specialists, nominated by their government under an IAEA technical cooperation project.',
      needs: ['Government nomination (in India, through the Department of Atomic Energy)'],
      docs: ['cv', 'noc', 'english'],
      next: null,
      cycle: 'Calls go to the National Liaison Officer and are circulated to institutions. Deadlines are strict and short.',
      money: 'Usually fully funded.',
      url: 'https://www.iaea.org/services/technical-cooperation-programme/fellowships',
      tips: 'Ask your head of department to watch for IAEA course calls circulated to institutions, and keep your CV and NOC ready.',
    },
    {
      id: 'uicc-technical', region: 'Worldwide', country: 'International', city: '',
      name: 'Technical Fellowships', org: 'Union for International Cancer Control (UICC)',
      kind: 'Short visit', topics: ['General', 'Research'], funding: 'Funded', duration: '2 weeks to 2 months',
      who: 'Cancer professionals who want to learn a specific skill at a host institution abroad. Full criteria are published with each call.',
      needs: ['Host institution agreement'],
      docs: ['cv', 'host', 'project', 'budget'],
      next: { date: '2027-06-04', sure: false },
      cycle: 'The 2026 call ran from 3 April to 4 June 2026. Expect a similar window in 2027.',
      money: 'Covers travel and living costs for the visit.',
      url: 'https://www.uicc.org/what-we-do/member-benefits/learning-and-development/fellowships/technical-fellowships',
    },
    {
      id: 'uicc-yy', region: 'Worldwide', country: 'International', city: '',
      name: 'Yamagiwa-Yoshida Memorial International Study Grants', org: 'UICC',
      kind: 'Research fellowship', topics: ['Research'], funding: 'Funded', duration: 'About 1 to 3 months',
      who: 'Cancer researchers with peer-reviewed cancer research publications. You must return to your home institution afterwards. Not open to people linked to the tobacco industry.',
      needs: ['Publications', 'Host institution agreement'],
      docs: ['cv', 'pubs', 'host', 'project'],
      next: { date: '2027-11-15', sure: false },
      cycle: 'The last call we saw ran from 15 September to 17 November 2025. Check the page for the current call.',
      money: 'Covers travel and living costs.',
      url: 'https://www.uicc.org/what-we-do/member-benefits/learning-and-development/fellowships/yamagiwa-yoshida-memorial',
    },
    {
      id: 'asco-idea', region: 'Worldwide', country: 'USA', city: '',
      name: 'International Development and Education Award (IDEA)', org: 'ASCO / Conquer Cancer',
      kind: 'Travel grant', topics: ['Global oncology', 'General'], funding: 'Funded', duration: 'ASCO Annual Meeting plus a visit to a mentor\'s institution',
      who: 'Early-career oncologists (including radiation oncologists) from low- and middle-income countries, within 10 years of finishing oncology training, who have not had the award before. Indian applicants are eligible.',
      needs: ['Within 10 years of finishing training'],
      docs: ['cv', 'statement', 'lor2', 'project'],
      next: { date: '2027-10-01', sure: false },
      cycle: 'Applications usually open in July and close in early October; the 2027 cycle closed on 1 October 2026.',
      money: 'Travel, registration and the mentor visit are paid for.',
      url: 'https://www.asco.org/IDEA',
      tips: 'A clear plan for what you will take back to your department matters more than the length of your CV.',
    },
    {
      id: 'mayo-global', region: 'Worldwide', country: 'USA', city: 'Rochester, Minnesota',
      name: 'Global Oncology Fellowship', org: 'Mayo Clinic',
      kind: 'Research fellowship', topics: ['Global oncology', 'Research'], funding: 'Funded', duration: '2 years',
      who: 'Graduates of a recognised medical school who commit to return to practise in a low- or middle-income country afterwards. One place every two years.',
      needs: ['Commitment to return to an LMIC'],
      docs: ['cv', 'statement', 'lor3', 'degree', 'passport'],
      next: null,
      cycle: 'One place every two years, by competition. The deadline is not published on the page; contact the programme coordinator.',
      money: 'Described by third parties as fully funded; confirm with Mayo.',
      url: 'https://college.mayo.edu/academics/residencies-and-fellowships/global-oncology-fellowship-minnesota/',
    },

    // ================================================================== EUROPE
    {
      id: 'eso-ro', region: 'Europe', country: 'Any European country', city: '',
      name: 'Radiation Oncology Fellowship Programme', org: 'European School of Oncology (ESO), endorsed by ESTRO',
      kind: 'Clinical fellowship', topics: ['General', 'Brachytherapy', 'SBRT/SRS'], funding: 'Funded', duration: '6 months',
      who: 'Radiation oncologists early in their career. You must find a European host institution and get its agreement before applying.',
      needs: ['Host institution agreement before applying'],
      docs: ['cv', 'statement', 'lor2', 'host', 'project', 'english'],
      next: { date: '2027-10-29', sure: false },
      cycle: 'Two fellowships for the 2027 calendar year; the last deadline was 29 October 2026. Expect the next call in the second half of 2027.',
      money: '€2,500 a month (gross) for six months.',
      url: 'https://www.eso.net/catalogue/detail/?id=A121932',
      tips: 'Contact possible host departments early. A short, specific learning plan (for example image-guided brachytherapy or SBRT) makes a stronger case.',
    },
    {
      id: 'estro-visits', region: 'Europe', country: 'Any European country', city: '',
      name: 'Educational visits and course grants', org: 'ESTRO School',
      kind: 'Travel grant', topics: ['General'], funding: 'Part-funded', duration: 'Short visits (about 1 to 3 weeks) or a course',
      who: 'ESTRO members working in radiation oncology. Course grants help trainees attend ESTRO School courses.',
      needs: ['ESTRO membership'],
      docs: ['cv', 'statement', 'host', 'budget', 'membership'],
      next: { date: '2027-01-30', sure: true },
      cycle: 'Course grants for 2027 close on 30 January 2027. For 2027 visits the deadline was 30 October 2026; expect the next one in October 2027.',
      money: 'Covers part of travel and stay; see the call.',
      url: 'https://www.estro.org/Membership/Educational-Travel-Grants',
      tips: 'ESTRO membership for trainees is inexpensive and opens most of these grants.',
    },
    {
      id: 'estro-solidarity', region: 'Europe', country: 'Any European country', city: '',
      name: 'Solidarity Fund travel grants', org: 'ESTRO',
      kind: 'Travel grant', topics: ['General'], funding: 'Part-funded', duration: 'Congress or course attendance',
      who: 'ESTRO members in training, from countries in the World Bank income groups the fund lists (India qualifies at present).',
      needs: ['ESTRO membership'],
      docs: ['cv', 'statement', 'membership'],
      next: { date: '2027-01-30', sure: true },
      cycle: 'Grants for ESTRO courses close on 30 January 2027 (23:59 CET). Grants for the ESTRO 2027 congress closed on 11 December 2026; the next congress call usually opens in the autumn.',
      money: '€1,500 per recipient.',
      url: 'https://www.estro.org/Membership/ESTRO-Solidarity-Fund-Travel-Grants',
    },
    {
      id: 'eurobrachy', region: 'Europe', country: 'Any European country', city: '',
      name: 'EuroBrachytherapy (EuroBT) Fellowship', org: 'GEC-ESTRO (project lead: Medical University of Vienna)',
      kind: 'Clinical fellowship', topics: ['Brachytherapy', 'Gynae'], funding: 'Self-funded', duration: 'Short attachment to a year or more at a European brachytherapy centre',
      who: 'Radiation oncologists who want hands-on image-guided brachytherapy training. Applicants from outside Europe are taken only when centres have places and the applicant can pay for the stay. Fellows staying a year or more get a diploma.',
      needs: ['Self-funding if you are from outside Europe'],
      docs: ['cv', 'statement', 'lor2', 'budget'],
      next: { date: '2027-02-15', sure: false },
      cycle: 'The last call closed on 15 February 2026. Expect the 2027 call to close around mid-February; contact gec@estro.org.',
      money: 'Usually self-funded for applicants from outside Europe; pair it with an AROI, ESO or DHR grant.',
      url: 'https://www.estro.org/About/Newsroom/Newsletter/Brachytheraphy/EuroBrachytherapy-Fellowship',
    },
    {
      id: 'eortc', region: 'Europe', country: 'Belgium', city: 'Brussels',
      name: 'EORTC Fellowship Programme (including radiotherapy quality assurance)', org: 'EORTC',
      kind: 'Research fellowship', topics: ['Clinical trials', 'Research'], funding: 'Funded', duration: 'Up to 3 years',
      who: 'Physicians, statisticians and scientists interested in clinical trials. Radiotherapy QA fellowships suit radiation oncologists.',
      needs: [],
      docs: ['cv', 'statement', 'lor2', 'pubs'],
      next: null,
      cycle: 'Open positions are posted on the EORTC fellowship page when available.',
      money: 'Funded fellowship; see the post.',
      url: 'https://www.eortc.org/careers/fellowship/',
    },
    {
      id: 'vienna', region: 'Europe', country: 'Austria', city: 'Vienna',
      name: 'Clinical fellowships (including image-guided brachytherapy)', org: 'Medical University of Vienna, Department of Radiation Oncology',
      kind: 'Clinical fellowship', topics: ['Brachytherapy', 'Gynae'], funding: 'Self-funded', duration: 'Typically months to 1 year',
      who: 'Doctors from abroad, under a cooperation agreement with their home institution. Vienna leads the EMBRACE studies of MRI-guided cervical brachytherapy.',
      needs: ['Cooperation agreement with your home institution', 'Tuition fee (not an employment contract)'],
      docs: ['cv', 'statement', 'host', 'noc', 'insurance', 'passport'],
      next: { rolling: true },
      cycle: 'Arranged individually with the department and the university\'s international office.',
      money: 'A tuition fee applies and the fellowship is unpaid; bring a grant (for example ESO, AROI or DHR).',
      url: 'https://www.meduniwien.ac.at/web/fileadmin/content/serviceeinrichtungen/forschungsservice/international_office/Fellowship-Broschuere_2022.pdf',
    },
    {
      id: 'gustave-roussy', region: 'Europe', country: 'France', city: 'Villejuif (Paris)',
      name: 'Non-paid observership programme', org: 'Gustave Roussy',
      kind: 'Observership', topics: ['General'], funding: 'Self-funded', duration: 'Short',
      who: 'Doctors who want to observe a department at Gustave Roussy. See the programme page for conditions.',
      needs: ['Host department agreement'],
      docs: ['cv', 'statement', 'host', 'insurance', 'passport'],
      next: { rolling: true },
      cycle: 'Applications are taken through the year; see the programme page.',
      money: 'Unpaid; you pay travel and stay.',
      url: 'https://www.gustaveroussy.fr/en/non-paid-observership-program',
    },
    {
      id: 'hit-heidelberg', region: 'Europe', country: 'Germany', city: 'Heidelberg',
      name: 'Particle therapy courses and visits', org: 'Heidelberg Ion-Beam Therapy Center (HIT), DKFZ and Heidelberg University Hospital',
      kind: 'Course', topics: ['Proton/particle'], funding: 'Self-funded', duration: 'Course: a few days. Visits: arranged individually.',
      who: 'Radiation oncologists and physicists. There is no standing fellowship for doctors from abroad; visits are arranged through the hospital\'s Medical International Office.',
      needs: [],
      docs: ['cv', 'statement'],
      next: null,
      cycle: 'DKFZ runs particle therapy courses with HIT; dates are on the DKFZ page.',
      money: 'Course fee; visits self-funded.',
      url: 'https://dkfz.de/en/medphys/education_and_training/dateien_ptk/partikelkurs_en.html',
    },
    {
      id: 'umcu-mrlinac', region: 'Europe', country: 'Netherlands', city: 'Utrecht',
      name: 'MRI in Radiotherapy and MR-Linac course', org: 'UMC Utrecht, Department of Radiotherapy',
      kind: 'Course', topics: ['MR-guided'], funding: 'Self-funded', duration: 'About 30 to 40 hours of study',
      who: 'Radiation oncologists, radiologists, residents, physicists and radiation therapists. UMC Utrecht pioneered MR-guided radiotherapy.',
      needs: [],
      docs: ['cv'],
      next: null,
      cycle: 'Registration through the UMC Utrecht webshop; see the course page.',
      money: 'Course fee.',
      url: 'https://www.umcutrecht.nl/nl/mri-in-radiotherapy-and-mr-linac-course',
    },

    // ================================================================== UNITED KINGDOM
    {
      id: 'rcr-mti', region: 'United Kingdom', country: 'United Kingdom', city: '',
      name: 'Medical Training Initiative (MTI) in Clinical Oncology', org: 'The Royal College of Radiologists',
      kind: 'Clinical training post', topics: ['General'], funding: 'Paid post', duration: 'Up to 2 years',
      who: 'Overseas doctors competent to the level of a UK trainee who has finished core training. You need a post in an NHS department with a supervising consultant; the RCR sponsors your GMC registration and you travel on the Government Authorised Exchange visa.',
      needs: ['IELTS / OET at GMC level', 'An NHS post first', 'GMC registration through RCR sponsorship'],
      docs: ['cv', 'degree', 'english', 'lor3', 'passport', 'goodstanding'],
      next: { rolling: true },
      cycle: 'Rolling: you apply for sponsorship once an NHS post is found.',
      money: 'Paid NHS salary.',
      url: 'https://www.rcr.ac.uk/exams-training/medical-training-initiative-mti/eligibility-criteria/',
      tips: 'Find the post first (NHS Jobs, or by writing to departments), then apply for sponsorship. Start the English test early: results are valid for two years.',
    },
    {
      id: 'christie', region: 'United Kingdom', country: 'United Kingdom', city: 'Manchester',
      name: 'Christie International Fellowship Programme', org: 'The Christie NHS Foundation Trust',
      kind: 'Clinical fellowship', topics: ['General', 'Research', 'Proton/particle'], funding: 'Paid post', duration: 'Fixed-term, usually 1 to 2 years',
      who: 'Overseas oncologists. Recent radiation oncology posts asked for a medical degree, FRCR (Clinical Oncology) or an equivalent radiation oncology qualification, and GMC registration or eligibility. The Christie has one of the UK\'s two NHS proton centres.',
      needs: ['GMC registration or eligibility', 'IELTS / OET', 'Specialist qualification (FRCR or equivalent)'],
      docs: ['cv', 'statement', 'lor3', 'degree', 'english', 'passport', 'goodstanding'],
      next: null,
      cycle: 'Posts are advertised on NHS Jobs. Questions go to the-christie.fellowships@nhs.net.',
      money: 'Paid NHS salary.',
      url: 'https://www.christie.nhs.uk/education/international-education/the-christie-fellowship-programme',
    },
    {
      id: 'royal-marsden', region: 'United Kingdom', country: 'United Kingdom', city: 'London (Chelsea and Sutton)',
      name: 'Clinical research fellow posts in radiotherapy', org: 'The Royal Marsden NHS Foundation Trust and the Institute of Cancer Research',
      kind: 'Research fellowship', topics: ['Research', 'MR-guided', 'GU', 'Gynae'], funding: 'Paid post', duration: 'Usually 2 years, often towards an MD(Res) at the ICR',
      who: 'Doctors with UK registration. Recent posts covered gynae oncology, uro-oncology, adaptive pelvic radiotherapy and MR-guided radiotherapy, and asked for planning experience and publications.',
      needs: ['Current GMC registration', 'Peer-reviewed publications'],
      docs: ['cv', 'statement', 'lor3', 'pubs', 'english', 'goodstanding'],
      next: null,
      cycle: 'Advertised on NHS Jobs when funded. A gynae post starting September 2026 was advertised in 2026.',
      money: 'Paid NHS salary.',
      url: 'https://www.jobs.nhs.uk',
      tips: 'Most posts need UK registration already, so they suit members who have come through the MTI or PLAB route first.',
    },

    // ================================================================== NORTH AMERICA
    {
      id: 'uoft', region: 'North America', country: 'Canada', city: 'Toronto',
      name: 'Radiation Oncology Fellowship Program', org: 'University of Toronto (Princess Margaret and Odette Cancer Centres)',
      kind: 'Clinical fellowship', topics: ['General', 'Research', 'SBRT/SRS', 'Brachytherapy', 'MR-guided'], funding: 'Funded', duration: '1-year clinical research or 2-year research stream',
      who: 'Qualified radiation oncologists. International applicants must also meet the University of Toronto English requirement and the CPSO educational licence rules.',
      needs: ['English test (TOEFL or IELTS)', 'CPSO educational licence'],
      docs: ['cv', 'statement', 'lor3', 'english', 'degree', 'marks'],
      next: null,
      cycle: '20 to 25 places a year across all major tumour sites. Apply 12 to 18 months before the start date; the "How to apply" page gives the current intake.',
      money: 'Funded fellowships; see the programme page.',
      url: 'https://radonc.utoronto.ca/how-apply',
      tips: 'Write to the site group lead whose work matches yours, as well as applying centrally.',
    },
    {
      id: 'mcgill', region: 'North America', country: 'Canada', city: 'Montreal',
      name: 'Radiation Oncology Fellowships', org: 'McGill University',
      kind: 'Clinical fellowship', topics: ['General', 'Brachytherapy', 'Neuro', 'Head and neck'], funding: 'Varies', duration: '1 to 2 years',
      who: 'Radiation oncologists who have finished specialist training. Collège des médecins du Québec rules apply.',
      needs: ['Québec licensing rules (CMQ)'],
      docs: ['cv', 'statement', 'lor3', 'degree', 'english', 'passport'],
      next: { date: '2027-09-01', sure: false },
      cycle: 'Fixed yearly timeline: the online application opens on 1 March and closes on 1 September, files are reviewed from 15 September, and decisions come by 15 December, for a start about a year later.',
      money: 'Check with the programme; some fellows bring their own funding.',
      url: 'https://www.mcgill.ca/pgme/prospective-fellows/fellowship-programs/radiation-oncology',
    },
    {
      id: 'bccancer', region: 'North America', country: 'Canada', city: 'British Columbia (six centres)',
      name: 'Clinical Research Radiation Oncology Fellowships', org: 'BC Cancer and the University of British Columbia',
      kind: 'Clinical fellowship', topics: ['General', 'Research'], funding: 'Funded', duration: 'Usually 1 year',
      who: 'Radiation oncologists qualified to practise as specialists in their home country, with research experience shown by publications. Preference for those within three years of finishing residency.',
      needs: ['CPSBC licence', 'Publications'],
      docs: ['cv', 'statement', 'lor3', 'pubs', 'degree'],
      next: null,
      cycle: 'Positions are advertised across BC Cancer centres; recent deadlines were mid-year for the following July start.',
      money: 'Funded (for example, one centre\'s post was funded to 30 June 2027).',
      url: 'https://www.bccancer.bc.ca/careers',
    },
    {
      id: 'alberta', region: 'North America', country: 'Canada', city: 'Edmonton',
      name: 'Radiation Oncology Fellowship (Cross Cancer Institute)', org: 'University of Alberta',
      kind: 'Clinical fellowship', topics: ['General', 'Research'], funding: 'Funded', duration: '1 year (50% clinical, 50% research)',
      who: 'Junior faculty, or trainees in the final year of specialist radiation oncology training. Fellows are expected to present at a meeting and publish at least one paper.',
      needs: ['Alberta licensing (CPSA)'],
      docs: ['cv', 'statement', 'lor3', 'degree'],
      next: null,
      cycle: 'Currently inviting applications for a one-year fellowship starting by 1 July 2028. Contact the fellowship administrator for the deadline.',
      money: 'Funded; see the page.',
      url: 'https://www.ualberta.ca/en/oncology/programs/clinical-fellowships/radiation-oncology-fellowship.html',
    },
    {
      id: 'manitoba', region: 'North America', country: 'Canada', city: 'Winnipeg',
      name: 'Clinical Fellowship in Radiation Oncology', org: 'University of Manitoba (CancerCare Manitoba)',
      kind: 'Clinical fellowship', topics: ['General'], funding: 'Varies', duration: 'See the programme page',
      who: 'International applicants must have trained in radiation oncology at an institution the University of Manitoba recognises.',
      needs: ['Recognised training institution'],
      docs: ['cv', 'statement', 'lor3', 'degree'],
      next: null,
      cycle: 'See the fellowship details page.',
      money: 'See the programme page.',
      url: 'https://www.umanitoba.ca/medicine/clinical-fellowship-radiation-oncology',
    },
    {
      id: 'henry-ford', region: 'North America', country: 'USA', city: 'Detroit',
      name: 'International Radiation Oncology Research Fellowship', org: 'Henry Ford Health',
      kind: 'Research fellowship', topics: ['Research', 'SBRT/SRS'], funding: 'Varies', duration: '6 to 24 months',
      who: 'Qualified physicians from other countries with an interest in radiation oncology research, for example radiosurgery. Research and observation only, so a US licence is not needed.',
      needs: ['US visa for research scholars'],
      docs: ['cv', 'statement', 'lor2', 'pubs', 'passport'],
      next: { rolling: true },
      cycle: 'Contact the department\'s programme coordinator; no fixed deadline is published.',
      money: 'Check funding with the department before you apply.',
      url: 'https://www.henryford.com/hcp/med-ed/residencies-fellowships/hfh/rad-onc/international-fellowship',
    },
    {
      id: 'msk-observer', region: 'North America', country: 'USA', city: 'New York',
      name: 'International Observership Program', org: 'Memorial Sloan Kettering Cancer Center',
      kind: 'Observership', topics: ['General'], funding: 'Self-funded', duration: 'Up to 30 days',
      who: 'Fully trained international physicians with several years of practice who are working abroad. First find an MSK physician who agrees to host you. MSK\'s clinical fellowships need a completed radiation oncology residency and a New York licence, so most Indian graduates use the observership.',
      needs: ['An MSK physician who agrees to host', 'Several years of practice after training'],
      docs: ['cv', 'host', 'passport', 'insurance'],
      next: { rolling: true },
      cycle: 'Rolling; contact the host physician first, who then explains how to apply.',
      money: 'Self-funded. No patient care and no certificate.',
      url: 'https://www.mskcc.org/hcp-education-training/international/observership',
    },
    {
      id: 'mda-observer', region: 'North America', country: 'USA', city: 'Houston',
      name: 'Observer programme in Radiation Oncology', org: 'MD Anderson Cancer Center',
      kind: 'Observership', topics: ['General'], funding: 'Self-funded', duration: 'Up to 30 days, November to April only',
      who: 'Professionals invited by a radiation oncology faculty member who agrees to host. English proficiency is required (IELTS 6.5 is listed).',
      needs: ['Faculty host', 'IELTS 6.5'],
      docs: ['cv', 'host', 'english', 'passport'],
      next: { rolling: true },
      cycle: 'Apply at least four weeks before; observers are not taken from May to October.',
      money: 'Department fee US$1,000 plus the institutional fee of US$2,000 (professional observers). You pay travel and stay.',
      url: 'https://mdanderson.org/education-training/outreach-programs/observer-programs/observer-opportunities-in-radiation-oncology.html',
    },
    {
      id: 'utsw-observer', region: 'North America', country: 'USA', city: 'Dallas',
      name: 'Radiation Oncology Observership', org: 'UT Southwestern Medical Center',
      kind: 'Observership', topics: ['General', 'SBRT/SRS'], funding: 'Self-funded', duration: 'Short',
      who: 'See the application process page.',
      needs: [],
      docs: ['cv', 'statement', 'passport'],
      next: { rolling: true },
      cycle: 'See the application process page.',
      money: 'No programme fee; you pay travel, stay and visa.',
      url: 'https://www.utsouthwestern.edu/departments/radiation-oncology/education-training/observerships/application-process.html',
    },
    {
      id: 'mgh-observer', region: 'North America', country: 'USA', city: 'Boston',
      name: 'Radiation Oncology Observership', org: 'Massachusetts General Hospital',
      kind: 'Observership', topics: ['General', 'Proton/particle'], funding: 'Self-funded', duration: 'See the programme page',
      who: 'See the programme page. MGH has one of the longest-running proton centres.',
      needs: [],
      docs: ['cv', 'statement', 'passport'],
      next: { rolling: true },
      cycle: 'See the programme page.',
      money: 'See the programme page.',
      url: 'https://www.massgeneral.org/cancer-center/radiation-oncology/education-and-training/radiation-oncology-observership',
    },

    // ================================================================== ASIA-PACIFIC
    {
      id: 'nccs', region: 'Asia-Pacific', country: 'Singapore', city: 'Singapore',
      name: 'Radiation Oncology Fellowship', org: 'National Cancer Centre Singapore',
      kind: 'Clinical fellowship', topics: ['General', 'Brachytherapy'], funding: 'Self-funded', duration: '6 to 12 months',
      who: 'MBBS with good English, and at least three years after housemanship or a postgraduate diploma or degree. You must be eligible for temporary registration with the Singapore Medical Council and a Training Employment Pass. One page says clinical fellows need sponsorship from a government or regional health authority.',
      needs: ['SMC temporary registration', 'Training Employment Pass', 'Apply at least 8 months ahead', 'Possibly sponsorship by a health authority'],
      docs: ['cv', 'degree', 'reg', 'goodstanding', 'insurance', 'passport'],
      next: { rolling: true },
      cycle: 'Apply at least eight months before the start date you want: email your CV, the period and the division to pgeu@nccs.com.sg, then complete the NCCS application form.',
      money: 'Application fee S$300 and registration fee S$450 on the current page; bring your own medical insurance. Funding is not listed.',
      url: 'https://www.nccs.com.sg/education-training/fellowship/application-process',
    },
    {
      id: 'qst-carbon', region: 'Asia-Pacific', country: 'Japan', city: 'Chiba',
      name: 'International Carbon Ion Radiotherapy Training Program', org: 'QST Hospital (National Institutes for Quantum Science and Technology)',
      kind: 'Course', topics: ['Proton/particle'], funding: 'Self-funded', duration: '1 week',
      who: 'Registered radiation oncologists at institutions outside Japan. Two places per course.',
      needs: [],
      docs: ['cv', 'passport', 'insurance'],
      next: { date: '2027-08-06', sure: false },
      cycle: 'The 2026 course ran 7 to 11 December 2026 and applications closed on 6 August 2026. Expect a similar timeline in 2027. QST also co-hosts IAEA courses on carbon-ion therapy.',
      money: 'You pay travel, stay and insurance; check the course fee.',
      url: 'https://www.qst.go.jp/site/hospital/clinical-training-oncologist.html',
      tips: 'Chiba treated the world\'s first carbon-ion patients. With two places a course, apply on the day the call opens.',
    },
    {
      id: 'samsung', region: 'Asia-Pacific', country: 'South Korea', city: 'Seoul',
      name: 'International Observership Program', org: 'Samsung Medical Center',
      kind: 'Observership', topics: ['General', 'Proton/particle'], funding: 'Self-funded', duration: 'Short',
      who: 'Informal shadowing of conferences, rounds and seminars. Samsung has a proton therapy centre. Ask the radiation oncology department or the international office about doctors\' visits.',
      needs: ['Department agreement'],
      docs: ['cv', 'statement', 'passport', 'insurance'],
      next: { rolling: true },
      cycle: 'Arranged through the hospital\'s observership office.',
      money: 'Self-funded.',
      url: 'https://www.samsunghospital.com/en/healthcare-professionals/education/observership-electives.do',
    },
    {
      id: 'petermac', region: 'Asia-Pacific', country: 'Australia', city: 'Melbourne',
      name: 'Radiation Oncology Fellow posts', org: 'Peter MacCallum Cancer Centre',
      kind: 'Clinical fellowship', topics: ['General', 'Research', 'SBRT/SRS'], funding: 'Paid post', duration: 'Usually 1 to 2 years',
      who: 'Specialist radiation oncologists (or about to finish), usually within 5 years of training, with a medical degree registrable with AHPRA and the right to work in Australia. Peter Mac has trained international fellows for over 20 years.',
      needs: ['AHPRA registration', 'Australian work visa', 'English test'],
      docs: ['cv', 'statement', 'lor3', 'english', 'passport', 'goodstanding'],
      next: null,
      cycle: 'Posts are advertised on the Peter Mac careers site. The cover letter should give your reasons for choosing Peter Mac and three goals for the fellowship.',
      money: 'Paid post.',
      url: 'https://careers.petermac.org',
      tips: 'Check the Medical Board of Australia pathway for international medical graduates before you apply; registration takes months.',
    },
    {
      id: 'petermac-christie', region: 'Asia-Pacific', country: 'Australia', city: 'Melbourne, then Manchester',
      name: 'Joint international radiation oncology fellowship', org: 'Peter MacCallum Cancer Centre and The Christie',
      kind: 'Research fellowship', topics: ['Research'], funding: 'Paid post', duration: '2 years (80% research, 20% clinical)',
      who: 'Radiation oncologists who have finished specialist training (or will before starting), with a degree registrable with AHPRA and work rights.',
      needs: ['AHPRA registration', 'GMC registration for the UK year'],
      docs: ['cv', 'statement', 'lor3', 'english', 'passport'],
      next: null,
      cycle: 'The first round closed on 7 April 2026 for a start before August 2026. Watch the Peter Mac careers site for a second round.',
      money: 'Paid post.',
      url: 'https://careers.petermac.org/job/MELBOURNE-Fellow-Radiation-Oncology-VIC-3000/1358344266',
    },
    {
      id: 'nsw-fellows', region: 'Asia-Pacific', country: 'Australia', city: 'Sydney (Westmead, Blacktown, Liverpool)',
      name: 'Postgraduate fellow posts in radiation oncology', org: 'NSW Health (Western Sydney and South Western Sydney local health districts)',
      kind: 'Clinical fellowship', topics: ['General', 'Thoracic', 'Research'], funding: 'Paid post', duration: 'Usually 12 months',
      who: 'Doctors registered or eligible for registration with the Medical Board of Australia, with FRANZCR or an equivalent specialist qualification.',
      needs: ['AHPRA registration or eligibility', 'FRANZCR or equivalent'],
      docs: ['cv', 'statement', 'lor3', 'english', 'passport'],
      next: null,
      cycle: 'Advertised on the NSW Health jobs site (apply via eCredential).',
      money: 'Paid post.',
      url: 'https://jobs.health.nsw.gov.au',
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

  return { CHECKED, DOCS, REGIONS, list, TEMPLATES };
})();
