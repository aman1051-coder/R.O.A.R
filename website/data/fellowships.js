// ROAR fellowship directory: radiation oncology fellowships in India and abroad, country by country,
// with who can apply, what each asks for and when it closes. Grants, courses and observerships are not listed here.
// Checked against each programme's own pages or recent notices on CHECKED below. Dates, fees and rules change every
// round, so every entry links to the official page.
//   next: { date, sure }  sure = true when the date is published for the coming round;
//                         sure = false when it is our estimate from the last round ("expected").
//   next: { rolling: true } when applications are taken all year.  next: null when no date is published.
// COUNTRIES gives each country's code, a one-line summary and what you usually need to work there; ORDER is
// the order countries are shown in. To add or correct an entry, edit this file and push.
window.ROAR_FELLOWSHIPS = (() => {
  const CHECKED = '2026-12-17';

  const DOCS = {
    "cv": "CV (see the CV builder)",
    "statement": "Personal statement or letter of intent",
    "lor2": "Two letters of recommendation",
    "lor3": "Three letters of recommendation",
    "degree": "MD / DNB degree certificate (or proof you will finish before the start date)",
    "marks": "MBBS and MD / DNB mark sheets",
    "reg": "Medical council registration (NMC / state council)",
    "goodstanding": "Certificate of good standing from your medical council",
    "english": "English test result (IELTS or OET; TOEFL for some programmes)",
    "passport": "Passport valid for the whole stay",
    "host": "Written agreement from a host institution or supervisor",
    "pubs": "List of publications",
    "noc": "No-objection certificate from your institution, if you are employed",
    "budget": "Budget or travel plan",
    "project": "Project plan or learning objectives",
    "experience": "Experience certificates",
    "dob": "Proof of date of birth",
    "membership": "Society membership number",
    "insurance": "Health and travel insurance for the whole stay",
    "photo": "Recent passport-size photograph"
  };

  const COUNTRIES = {
    "India": {
      "code": "IN",
      "blurb": "Site-specific and technique fellowships at Indian cancer centres, mostly one or two years after MD / DNB.",
      "need": [
        "MD / DNB in Radiation Oncology recognised by the NMC",
        "Registration with the state medical council where you will work",
        "Most posts are advertised on the institute's own careers page, often between March and July"
      ]
    },
    "United Kingdom": {
      "code": "UK",
      "blurb": "Paid NHS fellowship and training posts; most need GMC registration before you start.",
      "need": [
        "GMC registration: through RCR sponsorship on the MTI, or through PLAB or the specialist route",
        "IELTS or OET at the GMC's level",
        "A Health and Care Worker or Government Authorised Exchange visa",
        "Posts are advertised on NHS Jobs"
      ]
    },
    "Canada": {
      "code": "CA",
      "blurb": "Structured one- and two-year clinical and research fellowships, most starting on 1 July.",
      "need": [
        "An educational licence from the provincial college (CPSO, CMQ, CPSBC, CPSA or CPSM)",
        "English test (French for some Québec posts)",
        "Apply 12 to 18 months before the start date"
      ]
    },
    "USA": {
      "code": "US",
      "blurb": "Clinical fellowships need ECFMG certification; research fellowships are more open to doctors trained abroad.",
      "need": [
        "ECFMG certification (USMLE Step 1 and Step 2 CK) for clinical fellowships",
        "Usually a J-1 visa sponsored by ECFMG",
        "Most fellowships start on 1 July and close the October before"
      ]
    },
    "Australia": {
      "code": "AU",
      "blurb": "Paid clinical and research fellow posts at major centres, open to international applicants who can register.",
      "need": [
        "AHPRA registration (specialist or limited registration)",
        "FRANZCR or an equivalent specialist qualification",
        "English test and an Australian work visa",
        "Posts are advertised on hospital and state health careers sites"
      ]
    },
    "Singapore": {
      "code": "SG",
      "blurb": "Six- to twelve-month clinical fellowships at the National Cancer Centre.",
      "need": [
        "Temporary registration with the Singapore Medical Council",
        "A Training Employment Pass",
        "Apply at least eight months before you want to start"
      ]
    },
    "Taiwan": {
      "code": "TW",
      "blurb": "Proton therapy training at Taiwan's first proton centre.",
      "need": [
        "Agreement from the department",
        "Terms for doctors from abroad are arranged individually"
      ]
    },
    "Austria": {
      "code": "AT",
      "blurb": "Image-guided brachytherapy at the centre that leads the EMBRACE studies.",
      "need": [
        "A cooperation agreement with your home institution",
        "A tuition fee; the fellowship is unpaid"
      ]
    },
    "Across Europe": {
      "code": "EU",
      "blurb": "Fellowships you can take at a host centre of your choice in Europe.",
      "need": [
        "A host centre's agreement before you apply",
        "Funding: ESO pays a stipend; EuroBrachytherapy is usually self-funded for applicants from outside Europe"
      ]
    }
  };

  const ORDER = [
    "India",
    "United Kingdom",
    "Canada",
    "USA",
    "Australia",
    "Singapore",
    "Taiwan",
    "Austria",
    "Across Europe"
  ];

  const list = [
    {
      "id": "tmc-mumbai",
      "country": "India",
      "city": "Mumbai and Navi Mumbai",
      "name": "TMC fellowships in Radiation Oncology (site-specific)",
      "org": "Tata Memorial Centre (TMH and ACTREC)",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Thoracic",
        "GU",
        "Neuro",
        "Paediatric"
      ],
      "funding": "Paid post",
      "duration": "1 year",
      "who": "MD or DNB in Radiation Oncology, or an equivalent postgraduate degree. Indian nationals. Some site-specific posts also ask for experience after the degree. Age and experience are counted on a fixed date given in each notice.",
      "needs": [
        "Maharashtra Medical Council registration on joining",
        "Security deposit (forfeited if a 1-year fellow leaves early)"
      ],
      "docs": [
        "cv",
        "degree",
        "marks",
        "reg",
        "experience",
        "dob",
        "noc"
      ],
      "next": null,
      "cycle": "Advertised on the TMC and ACTREC careers pages through the year. The 2026 ACTREC notice covered posts starting 1 August 2026; recent TMH notices covered paediatric, neuro, thoracic and uro-oncology fellowships. Some cycles use walk-in interviews, and a shortlist is published before the interview.",
      "money": "Paid post. A 2024 notice gave ₹1,21,200 a month (gross) for MD/DNB holders; check the current notice.",
      "url": "https://tmc.gov.in/postmaster/Careers.aspx",
      "tips": "Check the TMC and ACTREC careers pages every couple of weeks from March to July, when most notices appear. Shortlisting can depend on PG marks and publications, so keep your CV current."
    },
    {
      "id": "tmc-kolkata",
      "country": "India",
      "city": "Kolkata",
      "name": "Radiation Oncology Fellowship",
      "org": "Tata Medical Center, Kolkata",
      "kind": "Clinical fellowship",
      "topics": [
        "General"
      ],
      "funding": "Paid post",
      "duration": "1 to 2 years (see the advertisement)",
      "who": "Post MD / DNB in Radiation Oncology.",
      "needs": [
        "West Bengal Medical Council registration on joining"
      ],
      "docs": [
        "cv",
        "degree",
        "reg",
        "experience"
      ],
      "next": null,
      "cycle": "Openings are posted on the Tata Medical Center careers portal when available.",
      "money": "Paid post; see the advertisement.",
      "url": "https://tmckolkata.com/apps/hrd/careers.php",
      "tips": "Create a profile on the careers portal so you can apply as soon as a post opens."
    },
    {
      "id": "manipal-advanced",
      "country": "India",
      "city": "Manipal",
      "name": "Fellowship in Advanced Radiation Oncology Techniques",
      "org": "Kasturba Medical College, Manipal (MAHE)",
      "kind": "Clinical fellowship",
      "topics": [
        "SBRT/SRS",
        "Brachytherapy"
      ],
      "funding": "Varies",
      "duration": "24 months full-time on the current page (the 2025 notice said 1 year)",
      "who": "MD / DNB in Radiation Oncology, or an equivalent qualification recognised by the National Medical Commission. Covers SBRT and image-guided brachytherapy.",
      "needs": [
        "NMC-recognised PG qualification"
      ],
      "docs": [
        "cv",
        "degree",
        "marks",
        "reg"
      ],
      "next": null,
      "cycle": "Through the MAHE fellowship admissions, usually announced once a year.",
      "money": "Course fee and any stipend are given in the admissions notice.",
      "url": "https://www.manipal.edu/kmc-manipal/program-list/fellowship-in-advanced-radiation-oncology-techniques.html"
    },
    {
      "id": "manipal-sbrt",
      "country": "India",
      "city": "Manipal",
      "name": "Fellowship in SBRT (thoracic and gastrointestinal)",
      "org": "Kasturba Medical College, Manipal (MAHE)",
      "kind": "Clinical fellowship",
      "topics": [
        "SBRT/SRS",
        "Thoracic",
        "GI"
      ],
      "funding": "Varies",
      "duration": "12 months",
      "who": "MD / DNB in Radiation Oncology. Focused on SBRT for thoracic and gastrointestinal cancers.",
      "needs": [],
      "docs": [
        "cv",
        "degree",
        "reg"
      ],
      "next": null,
      "cycle": "Through the MAHE fellowship admissions. Selection is by a detailed application form, review and shortlisting, then an interview.",
      "money": "See the admissions notice.",
      "url": "https://www.manipal.edu/kmc-manipal/program-list/Fellowship-SBRT.html"
    },
    {
      "id": "mrvv-brachy",
      "country": "India",
      "city": "Hyderabad",
      "name": "Fellowship in Brachytherapy",
      "org": "Malla Reddy Vishwavidyapeeth",
      "kind": "Clinical fellowship",
      "topics": [
        "Brachytherapy"
      ],
      "funding": "Varies",
      "duration": "1 year",
      "who": "See the fellowship notice.",
      "needs": [],
      "docs": [
        "cv",
        "degree",
        "reg"
      ],
      "next": null,
      "cycle": "See the university notice.",
      "money": "See the notice.",
      "url": "https://mrvv.edu.in/wp-content/uploads/2026/02/FELLOWSHIP-IN-BRACHYTHERAPY.pdf"
    },
    {
      "id": "manipal-neuro",
      "country": "India",
      "city": "Manipal",
      "name": "Fellowship in Neuro-radiation Oncology",
      "org": "Kasturba Medical College, Manipal (MAHE)",
      "kind": "Clinical fellowship",
      "topics": [
        "Neuro",
        "SBRT/SRS"
      ],
      "funding": "Varies",
      "duration": "See the programme page",
      "who": "MD / DNB in Radiation Oncology. Covers brain and spine tumours, radiosurgery and stereotactic radiotherapy.",
      "needs": [
        "NMC-recognised PG qualification"
      ],
      "docs": [
        "cv",
        "degree",
        "marks",
        "reg"
      ],
      "next": null,
      "cycle": "Through the MAHE fellowship admissions, with an application form, shortlisting and an interview.",
      "money": "See the admissions notice.",
      "url": "https://www.manipal.edu/kmc-manipal/program-list/Fellowship-neuro-radiation-oncology.html"
    },
    {
      "id": "mrvv-advanced",
      "country": "India",
      "city": "Hyderabad",
      "name": "Fellowship in Advanced Radiation Techniques",
      "org": "Malla Reddy Vishwavidyapeeth",
      "kind": "Clinical fellowship",
      "topics": [
        "SBRT/SRS",
        "General"
      ],
      "funding": "Varies",
      "duration": "1 year",
      "who": "MD / DNB in Radiation Oncology, or equivalent.",
      "needs": [],
      "docs": [
        "cv",
        "degree",
        "reg"
      ],
      "next": null,
      "cycle": "See the university notice.",
      "money": "See the notice.",
      "url": "https://mrvv.edu.in/wp-content/uploads/2026/02/FELLOWSHIP-IN-ADVANCED-RADIATION-TECHNIQUES.pdf"
    },
    {
      "id": "amrita-precision",
      "country": "India",
      "city": "Faridabad",
      "name": "Fellowship in Precision Radiation Oncology",
      "org": "Amrita Institute of Medical Sciences, Faridabad",
      "kind": "Clinical fellowship",
      "topics": [
        "SBRT/SRS",
        "General"
      ],
      "funding": "Varies",
      "duration": "2 years",
      "who": "MD in Radiation Oncology. One seat.",
      "needs": [],
      "docs": [
        "cv",
        "degree",
        "marks",
        "reg"
      ],
      "next": null,
      "cycle": "Admission through Amrita's fellowship notices; the intake date is not shown on the page.",
      "money": "See the programme page.",
      "url": "https://www.amrita.edu/program/fellowship-in-pricision-radiation-oncology/"
    },
    {
      "id": "rcr-mti",
      "country": "United Kingdom",
      "city": "",
      "name": "Medical Training Initiative (MTI) in Clinical Oncology",
      "org": "The Royal College of Radiologists",
      "kind": "Clinical training post",
      "topics": [
        "General"
      ],
      "funding": "Paid post",
      "duration": "Up to 2 years",
      "who": "Overseas doctors competent to the level of a UK trainee who has finished core training. You need a post in an NHS department with a supervising consultant; the RCR sponsors your GMC registration and you travel on the Government Authorised Exchange visa.",
      "needs": [
        "IELTS / OET at GMC level",
        "An NHS post first",
        "GMC registration through RCR sponsorship"
      ],
      "docs": [
        "cv",
        "degree",
        "english",
        "lor3",
        "passport",
        "goodstanding"
      ],
      "next": {
        "rolling": true
      },
      "cycle": "Rolling: you apply for sponsorship once an NHS post is found.",
      "money": "Paid NHS salary.",
      "url": "https://www.rcr.ac.uk/exams-training/medical-training-initiative-mti/eligibility-criteria/",
      "tips": "Find the post first (NHS Jobs, or by writing to departments), then apply for sponsorship. Start the English test early: results are valid for two years."
    },
    {
      "id": "christie",
      "country": "United Kingdom",
      "city": "Manchester",
      "name": "Christie International Fellowship Programme",
      "org": "The Christie NHS Foundation Trust",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Research",
        "Proton/particle"
      ],
      "funding": "Paid post",
      "duration": "Fixed-term, usually 1 to 2 years",
      "who": "Overseas oncologists. Recent radiation oncology posts asked for a medical degree, FRCR (Clinical Oncology) or an equivalent radiation oncology qualification, and GMC registration or eligibility. The Christie has one of the UK's two NHS proton centres.",
      "needs": [
        "GMC registration or eligibility",
        "IELTS / OET",
        "Specialist qualification (FRCR or equivalent)"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree",
        "english",
        "passport",
        "goodstanding"
      ],
      "next": null,
      "cycle": "Posts are advertised on NHS Jobs. Questions go to the-christie.fellowships@nhs.net.",
      "money": "Paid NHS salary.",
      "url": "https://www.christie.nhs.uk/education/international-education/the-christie-fellowship-programme"
    },
    {
      "id": "royal-marsden",
      "country": "United Kingdom",
      "city": "London (Chelsea and Sutton)",
      "name": "Clinical research fellow posts in radiotherapy",
      "org": "The Royal Marsden NHS Foundation Trust and the Institute of Cancer Research",
      "kind": "Research fellowship",
      "topics": [
        "Research",
        "MR-guided",
        "GU",
        "Gynae"
      ],
      "funding": "Paid post",
      "duration": "Usually 2 years, often towards an MD(Res) at the ICR",
      "who": "Doctors with UK registration. Recent posts covered gynae oncology, uro-oncology, adaptive pelvic radiotherapy and MR-guided radiotherapy, and asked for planning experience and publications.",
      "needs": [
        "Current GMC registration",
        "Peer-reviewed publications"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "pubs",
        "english",
        "goodstanding"
      ],
      "next": null,
      "cycle": "Advertised on NHS Jobs when funded. A gynae post starting September 2026 was advertised in 2026.",
      "money": "Paid NHS salary.",
      "url": "https://www.jobs.nhs.uk",
      "tips": "Most posts need UK registration already, so they suit members who have come through the MTI or PLAB route first."
    },
    {
      "id": "uoft",
      "country": "Canada",
      "city": "Toronto",
      "name": "Radiation Oncology Fellowship Program",
      "org": "University of Toronto (Princess Margaret and Odette Cancer Centres)",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Research",
        "SBRT/SRS",
        "Brachytherapy",
        "MR-guided"
      ],
      "funding": "Funded",
      "duration": "1-year clinical research or 2-year research stream",
      "who": "Qualified radiation oncologists. International applicants must also meet the University of Toronto English requirement and the CPSO educational licence rules.",
      "needs": [
        "English test (TOEFL or IELTS)",
        "CPSO educational licence"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "degree",
        "marks"
      ],
      "next": null,
      "cycle": "20 to 25 places a year across all major tumour sites. Apply 12 to 18 months before the start date; the \"How to apply\" page gives the current intake.",
      "money": "Funded fellowships; see the programme page.",
      "url": "https://radonc.utoronto.ca/how-apply",
      "tips": "Write to the site group lead whose work matches yours, as well as applying centrally."
    },
    {
      "id": "mcgill",
      "country": "Canada",
      "city": "Montreal",
      "name": "Radiation Oncology Fellowships",
      "org": "McGill University",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Brachytherapy",
        "Neuro",
        "Head and neck"
      ],
      "funding": "Varies",
      "duration": "1 to 2 years",
      "who": "Radiation oncologists who have finished specialist training. Collège des médecins du Québec rules apply.",
      "needs": [
        "Québec licensing rules (CMQ)"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree",
        "english",
        "passport"
      ],
      "next": {
        "date": "2027-09-01",
        "sure": false
      },
      "cycle": "Fixed yearly timeline: the online application opens on 1 March and closes on 1 September, files are reviewed from 15 September, and decisions come by 15 December, for a start about a year later.",
      "money": "Check with the programme; some fellows bring their own funding.",
      "url": "https://www.mcgill.ca/pgme/prospective-fellows/fellowship-programs/radiation-oncology"
    },
    {
      "id": "bccancer",
      "country": "Canada",
      "city": "British Columbia (six centres)",
      "name": "Clinical Research Radiation Oncology Fellowships",
      "org": "BC Cancer and the University of British Columbia",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Research"
      ],
      "funding": "Funded",
      "duration": "Usually 1 year",
      "who": "Radiation oncologists qualified to practise as specialists in their home country, with research experience shown by publications. Preference for those within three years of finishing residency.",
      "needs": [
        "CPSBC licence",
        "Publications"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "pubs",
        "degree"
      ],
      "next": null,
      "cycle": "Positions are advertised across BC Cancer centres; recent deadlines were mid-year for the following July start.",
      "money": "Funded (for example, one centre's post was funded to 30 June 2027).",
      "url": "https://www.bccancer.bc.ca/careers"
    },
    {
      "id": "alberta",
      "country": "Canada",
      "city": "Edmonton",
      "name": "Radiation Oncology Fellowship (Cross Cancer Institute)",
      "org": "University of Alberta",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Research"
      ],
      "funding": "Funded",
      "duration": "1 year (50% clinical, 50% research)",
      "who": "Junior faculty, or trainees in the final year of specialist radiation oncology training. Fellows are expected to present at a meeting and publish at least one paper.",
      "needs": [
        "Alberta licensing (CPSA)"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree"
      ],
      "next": null,
      "cycle": "Currently inviting applications for a one-year fellowship starting by 1 July 2028. Contact the fellowship administrator for the deadline.",
      "money": "Funded; see the page.",
      "url": "https://www.ualberta.ca/en/oncology/programs/clinical-fellowships/radiation-oncology-fellowship.html"
    },
    {
      "id": "manitoba",
      "country": "Canada",
      "city": "Winnipeg",
      "name": "Clinical Fellowship in Radiation Oncology",
      "org": "University of Manitoba (CancerCare Manitoba)",
      "kind": "Clinical fellowship",
      "topics": [
        "General"
      ],
      "funding": "Varies",
      "duration": "See the programme page",
      "who": "International applicants must have trained in radiation oncology at an institution the University of Manitoba recognises.",
      "needs": [
        "Recognised training institution"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree"
      ],
      "next": null,
      "cycle": "See the fellowship details page.",
      "money": "See the programme page.",
      "url": "https://www.umanitoba.ca/medicine/clinical-fellowship-radiation-oncology"
    },
    {
      "id": "queens",
      "country": "Canada",
      "city": "Kingston, Ontario",
      "name": "Fellowship in Radiation Oncology",
      "org": "Queen's University, Cancer Centre of Southeastern Ontario",
      "kind": "Clinical fellowship",
      "topics": [
        "General"
      ],
      "funding": "Varies",
      "duration": "See the notice",
      "who": "Radiation oncologists who have finished specialist training. CPSO educational licence rules apply.",
      "needs": [
        "CPSO educational licence",
        "English test"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree",
        "english"
      ],
      "next": null,
      "cycle": "Announced by the department when a place is available; see the notice.",
      "money": "See the notice.",
      "url": "https://oncology.queensu.ca/sites/oncology/files/inline-files/Fellowship%20Opportunity%20in%20Radiation%20Oncology%40CCSEO_1.PDF"
    },
    {
      "id": "henry-ford",
      "country": "USA",
      "city": "Detroit",
      "name": "International Radiation Oncology Research Fellowship",
      "org": "Henry Ford Health",
      "kind": "Research fellowship",
      "topics": [
        "Research",
        "SBRT/SRS"
      ],
      "funding": "Varies",
      "duration": "6 to 24 months",
      "who": "Qualified physicians from other countries with an interest in radiation oncology research, for example radiosurgery. Research and observation only, so a US licence is not needed.",
      "needs": [
        "US visa for research scholars"
      ],
      "docs": [
        "cv",
        "statement",
        "lor2",
        "pubs",
        "passport"
      ],
      "next": {
        "rolling": true
      },
      "cycle": "Contact the department's programme coordinator; no fixed deadline is published.",
      "money": "Check funding with the department before you apply.",
      "url": "https://www.henryford.com/hcp/med-ed/residencies-fellowships/hfh/rad-onc/international-fellowship"
    },
    {
      "id": "cleveland",
      "country": "USA",
      "city": "Cleveland, Ohio",
      "name": "Clinical Radiation Oncology Fellowship (PGY-6)",
      "org": "Cleveland Clinic",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "SBRT/SRS"
      ],
      "funding": "Paid post",
      "duration": "1 year, starting 1 July",
      "who": "Graduating or recently qualified radiation oncologists. International medical graduates (other than Canadian) must hold ECFMG certification. One place a year.",
      "needs": [
        "ECFMG certification",
        "US visa (confirm sponsorship with the programme)"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree",
        "passport"
      ],
      "next": {
        "date": "2027-10-31",
        "sure": false
      },
      "cycle": "Applications for the following year are taken from June to October.",
      "money": "Paid fellowship post.",
      "url": "https://my.clevelandclinic.org/departments/cancer/medical-professionals/radiation-oncology-education/fellowship-program",
      "tips": "ECFMG certification needs USMLE Step 1 and Step 2 CK, so plan at least a year ahead."
    },
    {
      "id": "utsw-prof",
      "country": "USA",
      "city": "Dallas, Texas",
      "name": "PROF Fellowship in Radiation Oncology",
      "org": "UT Southwestern Medical Center",
      "kind": "Clinical fellowship",
      "topics": [
        "SBRT/SRS",
        "Research"
      ],
      "funding": "Paid post",
      "duration": "See the programme page",
      "who": "Radiation oncologists who have completed an ACGME-accredited residency or equivalent and are eligible for a Texas licence. International graduates train on a J-1 visa sponsored by ECFMG and need a valid ECFMG certificate.",
      "needs": [
        "ECFMG certificate",
        "J-1 visa sponsored by ECFMG",
        "Texas licence eligibility"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "degree",
        "passport"
      ],
      "next": null,
      "cycle": "See the eligibility and process page for the current intake.",
      "money": "Paid fellowship post.",
      "url": "https://www.utsouthwestern.edu/departments/radiation-oncology/education-training/gme/prof-fellowship/application-eligibility.html"
    },
    {
      "id": "petermac",
      "country": "Australia",
      "city": "Melbourne",
      "name": "Radiation Oncology Fellow posts",
      "org": "Peter MacCallum Cancer Centre",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Research",
        "SBRT/SRS"
      ],
      "funding": "Paid post",
      "duration": "Usually 1 to 2 years",
      "who": "Specialist radiation oncologists (or about to finish), usually within 5 years of training, with a medical degree registrable with AHPRA and the right to work in Australia. Peter Mac has trained international fellows for over 20 years.",
      "needs": [
        "AHPRA registration",
        "Australian work visa",
        "English test"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "passport",
        "goodstanding"
      ],
      "next": null,
      "cycle": "Posts are advertised on the Peter Mac careers site. The cover letter should give your reasons for choosing Peter Mac and three goals for the fellowship.",
      "money": "Paid post.",
      "url": "https://careers.petermac.org",
      "tips": "Check the Medical Board of Australia pathway for international medical graduates before you apply; registration takes months."
    },
    {
      "id": "petermac-christie",
      "country": "Australia",
      "city": "Melbourne, then Manchester",
      "name": "Joint international radiation oncology fellowship",
      "org": "Peter MacCallum Cancer Centre and The Christie",
      "kind": "Research fellowship",
      "topics": [
        "Research"
      ],
      "funding": "Paid post",
      "duration": "2 years (80% research, 20% clinical)",
      "who": "Radiation oncologists who have finished specialist training (or will before starting), with a degree registrable with AHPRA and work rights.",
      "needs": [
        "AHPRA registration",
        "GMC registration for the UK year"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "passport"
      ],
      "next": null,
      "cycle": "The first round closed on 7 April 2026 for a start before August 2026. Watch the Peter Mac careers site for a second round.",
      "money": "Paid post.",
      "url": "https://careers.petermac.org/job/MELBOURNE-Fellow-Radiation-Oncology-VIC-3000/1358344266"
    },
    {
      "id": "nsw-fellows",
      "country": "Australia",
      "city": "Sydney (Westmead, Blacktown, Liverpool)",
      "name": "Postgraduate fellow posts in radiation oncology",
      "org": "NSW Health (Western Sydney and South Western Sydney local health districts)",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Thoracic",
        "Research"
      ],
      "funding": "Paid post",
      "duration": "Usually 12 months",
      "who": "Doctors registered or eligible for registration with the Medical Board of Australia, with FRANZCR or an equivalent specialist qualification.",
      "needs": [
        "AHPRA registration or eligibility",
        "FRANZCR or equivalent"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "passport"
      ],
      "next": null,
      "cycle": "Advertised on the NSW Health jobs site (apply via eCredential).",
      "money": "Paid post.",
      "url": "https://jobs.health.nsw.gov.au"
    },
    {
      "id": "austin",
      "country": "Australia",
      "city": "Melbourne (Heidelberg)",
      "name": "Clinical Research Fellow in Radiation Oncology",
      "org": "Austin Health",
      "kind": "Research fellowship",
      "topics": [
        "Research",
        "General"
      ],
      "funding": "Paid post",
      "duration": "Usually 12 months",
      "who": "Radiation oncologists eligible for medical registration in Australia (AHPRA) who hold FRANZCR or an equivalent qualification, or expect to pass the exams. International applicants are encouraged.",
      "needs": [
        "AHPRA registration or eligibility",
        "FRANZCR or equivalent",
        "Australian work visa"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "passport"
      ],
      "next": null,
      "cycle": "Advertised on the Austin Health careers site; a recent round was for February 2025 to February 2026, and a 2027-28 round has been listed. Upload a CV and cover letter.",
      "money": "Paid post.",
      "url": "https://careers.austin.org.au/job/Heidelberg-Clinical-Research-Fellow-Radiation-Oncology/1062818266"
    },
    {
      "id": "qld-fellows",
      "country": "Australia",
      "city": "Brisbane (Princess Alexandra Hospital)",
      "name": "Radiation Oncology Fellow posts",
      "org": "Queensland Health (Metro South)",
      "kind": "Clinical fellowship",
      "topics": [
        "General"
      ],
      "funding": "Paid post",
      "duration": "Usually 12 months",
      "who": "Specialist radiation oncologists, or trainees near the end of training, registrable in Australia. Fellows care for in-patients and out-patients under supervision.",
      "needs": [
        "AHPRA registration or eligibility",
        "Australian work visa"
      ],
      "docs": [
        "cv",
        "statement",
        "lor3",
        "english",
        "passport"
      ],
      "next": null,
      "cycle": "Advertised on Smart Jobs Queensland; the last post we saw closed on 19 August 2025.",
      "money": "Paid post.",
      "url": "https://smartjobs.qld.gov.au/jobs/QLD-PA07650281"
    },
    {
      "id": "nccs",
      "country": "Singapore",
      "city": "Singapore",
      "name": "Radiation Oncology Fellowship",
      "org": "National Cancer Centre Singapore",
      "kind": "Clinical fellowship",
      "topics": [
        "General",
        "Brachytherapy"
      ],
      "funding": "Self-funded",
      "duration": "6 to 12 months",
      "who": "MBBS with good English, and at least three years after housemanship or a postgraduate diploma or degree. You must be eligible for temporary registration with the Singapore Medical Council and a Training Employment Pass. One page says clinical fellows need sponsorship from a government or regional health authority.",
      "needs": [
        "SMC temporary registration",
        "Training Employment Pass",
        "Apply at least 8 months ahead",
        "Possibly sponsorship by a health authority"
      ],
      "docs": [
        "cv",
        "degree",
        "reg",
        "goodstanding",
        "insurance",
        "passport"
      ],
      "next": {
        "rolling": true
      },
      "cycle": "Apply at least eight months before the start date you want: email your CV, the period and the division to pgeu@nccs.com.sg, then complete the NCCS application form.",
      "money": "Application fee S$300 and registration fee S$450 on the current page; bring your own medical insurance. Funding is not listed.",
      "url": "https://www.nccs.com.sg/education-training/fellowship/application-process"
    },
    {
      "id": "changgung-proton",
      "country": "Taiwan",
      "city": "Linkou (Taoyuan)",
      "name": "Proton therapy fellowship",
      "org": "Chang Gung Memorial Hospital, Proton and Radiation Therapy Center",
      "kind": "Clinical fellowship",
      "topics": [
        "Proton/particle"
      ],
      "funding": "Varies",
      "duration": "Arranged individually",
      "who": "Radiation oncologists who want proton therapy training at Taiwan's first proton centre. Fellows from other hospitals have trained here; terms for doctors from abroad are not published, so ask the department.",
      "needs": [
        "Department agreement"
      ],
      "docs": [
        "cv",
        "statement",
        "lor2",
        "passport",
        "insurance"
      ],
      "next": {
        "rolling": true
      },
      "cycle": "Contact the department or the hospital's international medical centre.",
      "money": "Not published; confirm before you plan.",
      "url": "https://www1.cgmh.org.tw/intr/intr2/c33e0/english/proton-center.html"
    },
    {
      "id": "vienna",
      "country": "Austria",
      "city": "Vienna",
      "name": "Clinical fellowship in radiation oncology (including image-guided brachytherapy)",
      "org": "Medical University of Vienna, Department of Radiation Oncology",
      "kind": "Clinical fellowship",
      "topics": [
        "Brachytherapy",
        "Gynae"
      ],
      "funding": "Self-funded",
      "duration": "Typically months to 1 year",
      "who": "Doctors from abroad, under a cooperation agreement with their home institution. Vienna leads the EMBRACE studies of MRI-guided cervical brachytherapy.",
      "needs": [
        "Cooperation agreement with your home institution",
        "Tuition fee (not an employment contract)"
      ],
      "docs": [
        "cv",
        "statement",
        "host",
        "noc",
        "insurance",
        "passport"
      ],
      "next": {
        "rolling": true
      },
      "cycle": "Arranged individually with the department and the university's international office.",
      "money": "A tuition fee applies and the fellowship is unpaid; bring a grant (for example ESO, AROI or DHR).",
      "url": "https://www.meduniwien.ac.at/web/fileadmin/content/serviceeinrichtungen/forschungsservice/international_office/Fellowship-Broschuere_2022.pdf"
    },
    {
      "id": "eso-ro",
      "country": "Across Europe",
      "city": "Host centre of your choice",
      "name": "Radiation Oncology Fellowship Programme",
      "org": "European School of Oncology (ESO), endorsed by ESTRO",
      "kind": "Clinical fellowship",
      "topics": [
        "Paediatric",
        "Breast",
        "Adaptive"
      ],
      "funding": "Funded",
      "duration": "6 months",
      "who": "Radiation oncologists early in their career. For 2027 the fellowships are in paediatric radiation oncology, breast radiotherapy or adaptive radiotherapy, at a European host centre you choose and agree with beforehand.",
      "needs": [
        "Host institution agreement before applying"
      ],
      "docs": [
        "cv",
        "statement",
        "lor2",
        "host",
        "project",
        "english"
      ],
      "next": {
        "date": "2027-10-29",
        "sure": false
      },
      "cycle": "Two fellowships for the 2027 calendar year; the last deadline was 29 October 2026. Expect the next call in the second half of 2027.",
      "money": "€2,500 a month (gross) for six months.",
      "url": "https://www.eso.net/catalogue/detail/?id=A121932",
      "tips": "Contact possible host departments early. A short, specific learning plan (for example image-guided brachytherapy or SBRT) makes a stronger case."
    },
    {
      "id": "eurobrachy",
      "country": "Across Europe",
      "city": "Brachytherapy centres across Europe (coordinated from Vienna)",
      "name": "EuroBrachytherapy (EuroBT) Fellowship",
      "org": "GEC-ESTRO (project lead: Medical University of Vienna)",
      "kind": "Clinical fellowship",
      "topics": [
        "Brachytherapy",
        "Gynae"
      ],
      "funding": "Self-funded",
      "duration": "Short attachment to a year or more at a European brachytherapy centre",
      "who": "Radiation oncologists who want hands-on image-guided brachytherapy training. Applicants from outside Europe are taken only when centres have places and the applicant can pay for the stay. Fellows staying a year or more get a diploma.",
      "needs": [
        "Self-funding if you are from outside Europe"
      ],
      "docs": [
        "cv",
        "statement",
        "lor2",
        "budget"
      ],
      "next": {
        "date": "2027-02-15",
        "sure": false
      },
      "cycle": "The last call closed on 15 February 2026. Expect the 2027 call to close around mid-February; contact gec@estro.org.",
      "money": "Usually self-funded for applicants from outside Europe; pair it with an AROI, ESO or DHR grant.",
      "url": "https://www.estro.org/About/Newsroom/Newsletter/Brachytheraphy/EuroBrachytherapy-Fellowship"
    }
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

  return { CHECKED, DOCS, COUNTRIES, ORDER, list, TEMPLATES };
})();
