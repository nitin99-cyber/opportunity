const fs = require("fs");
const path = require("path");
const { INSTITUTIONS_CATALOG, findInstitutionByUrlOrText } = require("./institutions-catalog");
const { canonicalizeUrl } = require("./url-utils");

const ORGANIZATIONS_SEED = INSTITUTIONS_CATALOG.map(inst => ({
  name: inst.name,
  organization_type: inst.organization_type,
  website: inst.website,
  location: inst.location,
  country: inst.country || "India",
  region: inst.region || "India",
  is_international: inst.is_international || 0
}));

const INITIAL_OPPORTUNITIES = [
  // 1. IIT Madras SFP
  {
    title: "IIT Madras Summer Fellowship Programme (SFP)",
    organization: "IIT Madras",
    department: "Computer Science and Engineering",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Chennai, Tamil Nadu",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 6,000 / month",
    duration: "2 Months (May - July)",
    deadline: "2027-02-28",
    is_predicted_date: 0,
    official_url: "https://sfp.iitm.ac.in/",
    application_url: "https://sfp.iitm.ac.in/",
    application_procedure: "Submit online application with academic transcripts, recommendation letter and statement of purpose.",
    description: "Two-month research internship program designed to encourage motivated undergraduate students to pursue research under faculty supervision at IIT Madras.",
    eligibility: "Candidates currently pursuing 2nd or 3rd year of B.Tech / B.E. with good academic record.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Electrical, Mechanical, and Allied Engineering",
    year_requirements: "2nd or 3rd year undergraduate",
    cgpa_requirements: "7.5",
    skills_required: "Algorithms, Data Structures, Python, C++, Analytical Thinking",
    nationality_restrictions: "Indian nationals and accredited universities",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://sfp.iitm.ac.in/",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 6,000", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Fellowship of Rs. 6,000/- per month for a maximum period of 2 months" },
      { component: "ACCOMMODATION", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Subsidized campus accommodation provided" },
      { component: "TUITION", amount: "0", currency: "INR", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "No programme fee charged" },
      { component: "TRAVEL", amount: "0", currency: "", frequency: "", is_covered: 0, is_unknown: 0, evidence_snippet: "Travel expenses must be borne by candidates" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Last date for online submission of application: 28th February." },
      { field_name: "stipend", snippet: "Fellowship of Rs. 6,000/- per month for a maximum period of 2 months with subsidized accommodation." },
      { field_name: "eligibility", snippet: "Students registered for a B.E./B.Tech/B.Sc. (Engg)/Integrated M.E./M.Tech programme with outstanding academic record." }
    ]
  },

  // 2. IIT Kanpur SURGE
  {
    title: "IIT Kanpur SURGE — Students Undergraduate Research Graduate Excellence",
    organization: "IIT Kanpur",
    department: "Computer Science & Engineering / C3i Center",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Kanpur, Uttar Pradesh",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 12,500 total award + campus stay",
    duration: "8 Weeks (May - July)",
    deadline: "2027-02-15",
    is_predicted_date: 0,
    official_url: "https://surge.iitk.ac.in/",
    application_url: "https://surge.iitk.ac.in/",
    application_procedure: "Online portal submission including project selection, SOP, transcript, and faculty nomination.",
    description: "Undergraduate research programme providing opportunities to work on cutting-edge research projects with IIT Kanpur faculty members in systems, cybersecurity, AI, and theoretical computer science.",
    eligibility: "Undergraduate students studying in recognized institutions across India who have completed at least 2 years of B.Tech.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Information Technology, Electronics",
    year_requirements: "2nd / 3rd year completed",
    cgpa_requirements: "7.5",
    skills_required: "C/C++, Linux, Network Security, Python, Git",
    nationality_restrictions: "Students from recognized Indian universities / colleges",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://surge.iitk.ac.in/",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 12,500", currency: "INR", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Fixed award of Rs. 12,500 for the 8-week duration" },
      { component: "ACCOMMODATION", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Hostel accommodation provided in IIT Kanpur student residences" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Zero tuition charges" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications close on 15th February 2027." },
      { field_name: "stipend", snippet: "SURGE fellowship stipend of Rs. 12,500/- for 8 weeks and hostel accommodation." },
      { field_name: "eligibility", snippet: "B.Tech/BE 2nd and 3rd year students with minimum CGPA of 7.5 or 70% aggregate." }
    ]
  },

  // 3. CERN Summer Student Programme (Switzerland - Fully Funded)
  {
    title: "CERN Summer Student Programme 2027 (Computing & Physics)",
    organization: "CERN",
    department: "Information Technology & Advanced Systems",
    category: "SUMMER_INTERNSHIP",
    region: "Europe",
    country: "Switzerland",
    location: "Geneva, Switzerland",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 1,
    funding: "FUNDED",
    funding_classification: "FULLY_FUNDED",
    funding_score: 1.0,
    stipend_amount: "90 CHF per day (tax-free)",
    duration: "8 to 13 Weeks (June - August 2027)",
    deadline: "2027-01-31",
    is_predicted_date: 0,
    official_url: "https://home.cern/summer-student-programme",
    application_url: "https://careers.cern/summer-students",
    application_procedure: "Apply via CERN online portal with CV, statement of motivation, recent academic transcript, and 2 reference letters.",
    description: "Prestigious world-class summer research program at CERN in Geneva. Join day-to-day work of research teams in distributed computing, machine learning, physics software, cloud platforms, and cybersecurity.",
    eligibility: "Bachelor or Master students in Computer Science, Engineering, Mathematics or Physics who have completed at least 3 years of full-time studies (or currently in 2nd/3rd year). Open to students of all nationalities worldwide.",
    degree_requirements: "Bachelor / Master / B.Tech / M.Tech in STEM",
    branch_requirements: "Computer Science, Software Engineering, IT, Physics, Mathematics",
    year_requirements: "2nd, 3rd, or 4th year undergraduate / graduate",
    cgpa_requirements: "8.0",
    skills_required: "Linux, C++, Python, Git, Distributed Systems, High Performance Computing",
    nationality_restrictions: "Open to all nationalities worldwide (Member and Non-Member States)",
    language_requirements: "Good knowledge of English or French",
    visa_support: "Official Swiss/French work authorization invitation and visa facilitation provided",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.99,
    source_url: "https://home.cern/summer-student-programme",
    funding_components: [
      { component: "STIPEND", amount: "90 CHF/day (~2,700 CHF/mo)", currency: "CHF", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "A subsistence allowance of 90 CHF per day (net of tax) to cover the cost of accommodation and meals" },
      { component: "ACCOMMODATION", amount: "", currency: "CHF", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Living allowance explicitly covers CERN hostel/local accommodation booking" },
      { component: "TRAVEL", amount: "Return airfare / train fare", currency: "CHF", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Comprehensive travel allowance covering return trip between home institute and Geneva" },
      { component: "VISA", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "CERN provides official Swiss/French convention d'accueil and visa documentation" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Free comprehensive summer lecture series" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications close on 31 January 2027 at 23:59 CET." },
      { field_name: "stipend", snippet: "A subsistence allowance of 90 CHF per calendar day is paid to cover costs in the Geneva area." },
      { field_name: "travel", snippet: "A travel allowance on a lump sum basis is paid to assist with return travel costs." },
      { field_name: "eligibility", snippet: "Open to undergraduate students of any nationality who have completed at least 2-3 years of university studies." }
    ]
  },

  // 4. ETH Zürich Student Summer Research Fellowship (Switzerland - Fully Funded)
  {
    title: "ETH Student Summer Research Fellowship (ETH SSRF 2027)",
    organization: "ETH Zürich",
    department: "Department of Computer Science",
    category: "SUMMER_INTERNSHIP",
    region: "Europe",
    country: "Switzerland",
    location: "Zurich, Switzerland",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 1,
    funding: "FUNDED",
    funding_classification: "FULLY_FUNDED",
    funding_score: 1.0,
    stipend_amount: "CHF 1,750 / month (~CHF 4,000 total)",
    duration: "2 Months (July 1 - August 31, 2027)",
    deadline: "2027-02-01",
    is_predicted_date: 0,
    official_url: "https://inf.ethz.ch/studies/summer-research-fellowship.html",
    application_url: "https://inf.ethz.ch/studies/summer-research-fellowship.html",
    application_procedure: "Submit online application with CV, transcripts, letter of motivation, and research area preferences.",
    description: "The ETH Student Summer Research Fellowship offers undergraduate and graduate students the opportunity to gain research experience in an internationally leading computer science department.",
    eligibility: "Undergraduate (bachelor) or master's students in computer science or related fields from all universities worldwide.",
    degree_requirements: "B.Tech / B.E. / B.Sc. in Computer Science or Electrical Engineering",
    branch_requirements: "Computer Science, Software Systems, Machine Learning, Information Security",
    year_requirements: "Undergraduate students who have completed at least 2 years",
    cgpa_requirements: "8.5",
    skills_required: "Algorithms, Systems Programming, Python, C++, Analytical Research",
    nationality_restrictions: "Open to all nationalities worldwide",
    language_requirements: "Proficiency in English",
    visa_support: "Visa invitation letter and full Swiss immigration support provided by ETH",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.99,
    source_url: "https://inf.ethz.ch/studies/summer-research-fellowship.html",
    funding_components: [
      { component: "STIPEND", amount: "CHF 1,750/month", currency: "CHF", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Fellows receive a monthly allowance of CHF 1,750 to cover living costs" },
      { component: "ACCOMMODATION", amount: "", currency: "CHF", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Accommodation is pre-reserved and covered/subsidized in student housing" },
      { component: "TRAVEL", amount: "Airfare reimbursement up to CHF 800", currency: "CHF", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Travel costs to and from Switzerland will be reimbursed" },
      { component: "VISA", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "ETH will reimburse visa expenses" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "No tuition or administrative fees" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Application deadline is 1 February 2027 at 12:00 (noon) Central European Time." },
      { field_name: "stipend", snippet: "Fellows receive CHF 1,750 per month to cover housing and living costs." },
      { field_name: "travel", snippet: "Travel costs to and from Zurich will be reimbursed." },
      { field_name: "eligibility", snippet: "Applicants must be enrolled in a Bachelor or Master program in Computer Science or closely related field." }
    ]
  },

  // 5. DAAD RISE Germany (Fully Funded)
  {
    title: "DAAD RISE Germany — Research Internships in Science and Engineering",
    organization: "DAAD",
    department: "German Universities and Public Research Institutes",
    category: "RESEARCH_INTERNSHIP",
    region: "Europe",
    country: "Germany",
    location: "Various Cities, Germany",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 1,
    funding: "FUNDED",
    funding_classification: "FULLY_FUNDED",
    funding_score: 1.0,
    stipend_amount: "934 EUR / month + travel allowance",
    duration: "10 to 12 Weeks (Summer 2027)",
    deadline: "2027-01-15",
    is_predicted_date: 0,
    official_url: "https://www.daad.de/rise/en/rise-germany/",
    application_url: "https://www.daad.de/rise/en/rise-germany/find-an-internship/",
    application_procedure: "Register on DAAD RISE portal, select up to three lab projects, submit letter of motivation, CV, and university enrollment certificate.",
    description: "RISE Germany matches undergraduate students with researchers at German universities and research institutions (Max Planck, Fraunhofer, Helmholtz) for summer research internships.",
    eligibility: "Undergraduate students in biology, chemistry, computer science, engineering, earth sciences or physics who have completed at least 2 years of undergraduate study.",
    degree_requirements: "B.Tech / B.E. / B.Sc. in STEM disciplines",
    branch_requirements: "Computer Science, Engineering, Mathematics, Natural Sciences",
    year_requirements: "2nd or 3rd year enrolled undergraduate",
    cgpa_requirements: "7.8",
    skills_required: "Programming, Scientific Modeling, Python, C++, Lab Research",
    nationality_restrictions: "Open to international students enrolled at partner/accredited universities",
    language_requirements: "English (German not mandatory)",
    visa_support: "DAAD certificate for fast-track Schengen research visa provided",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://www.daad.de/rise/en/rise-germany/",
    funding_components: [
      { component: "STIPEND", amount: "934 EUR / month", currency: "EUR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Monthly scholarship of 934 Euros to assist with living expenses" },
      { component: "ACCOMMODATION", amount: "", currency: "EUR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Host university assists with finding affordable student housing" },
      { component: "TRAVEL", amount: "Lump sum international travel allowance", currency: "EUR", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Travel subsidy provided for international flight costs" },
      { component: "VISA", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "DAAD health insurance and visa support package included" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Tuition-free academic internship" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "The application period runs until January 15, 2027." },
      { field_name: "stipend", snippet: "DAAD provides a monthly scholarship of 934 Euros and a travel subsidy." },
      { field_name: "eligibility", snippet: "Undergraduate students in computer science and engineering enrolled at accredited universities." }
    ]
  },

  // 6. MIT MSRP Research Fellowship (USA - Substantially Funded)
  {
    title: "MIT Summer Research Program (MSRP 2027)",
    organization: "MIT",
    department: "EECS & CSAIL",
    category: "RESEARCH_INTERNSHIP",
    region: "North America",
    country: "United States",
    location: "Cambridge, Massachusetts",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 1,
    funding: "FUNDED",
    funding_classification: "FULLY_FUNDED",
    funding_score: 1.0,
    stipend_amount: "$5,500 stipend + housing + travel",
    duration: "9 Weeks (June - August 2027)",
    deadline: "2027-01-10",
    is_predicted_date: 0,
    official_url: "https://oge.mit.edu/msrp/",
    application_url: "https://oge.mit.edu/msrp/apply/",
    application_procedure: "Submit online application with essays, transcripts, resume, and 3 faculty recommendation letters.",
    description: "Intensive 9-week research internship at MIT in Cambridge, MA. Fellows work with faculty and postdocs in MIT CSAIL on artificial intelligence, distributed systems, quantum computing, and cybersecurity.",
    eligibility: "Undergraduate students enrolled in accredited institutions who will be in their 2nd, 3rd, or 4th year.",
    degree_requirements: "B.Tech / B.S. in Computer Science or Electrical Engineering",
    branch_requirements: "Computer Science, Electrical Engineering, Applied Math",
    year_requirements: "Sophomore or Junior standing (2nd/3rd year)",
    cgpa_requirements: "8.5",
    skills_required: "Python, C++, PyTorch, Distributed Systems, Research Methodology",
    nationality_restrictions: "Open to international and domestic applicants",
    language_requirements: "English",
    visa_support: "J-1 research scholar visa sponsorship provided by MIT",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://oge.mit.edu/msrp/",
    funding_components: [
      { component: "STIPEND", amount: "$5,500 total", currency: "USD", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Weekly living stipend totaling $5,500" },
      { component: "ACCOMMODATION", amount: "Full MIT campus housing", currency: "USD", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "MIT campus dorm housing provided at no cost" },
      { component: "TRAVEL", amount: "Round-trip domestic / international airfare", currency: "USD", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Round-trip travel provided to and from Boston" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Zero tuition charges" },
      { component: "VISA", amount: "", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Full J-1 visa sponsorship and SEVIS fee coverage" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "The MSRP application closes January 10, 2027 at 11:59 PM EST." },
      { field_name: "stipend", snippet: "Fellows receive a weekly stipend, round-trip travel, and campus housing." },
      { field_name: "eligibility", snippet: "Undergraduate students in STEM with sophomore or junior standing." }
    ]
  },

  // 7. Microsoft Research Global Internship (Hybrid / Worldwide)
  {
    title: "Microsoft Research Summer Research Internship (Systems & AI)",
    organization: "Microsoft Research",
    department: "Systems, Security & Machine Learning",
    category: "RESEARCH_INTERNSHIP",
    region: "Worldwide",
    country: "India / USA",
    location: "Bengaluru, India / Hybrid",
    work_mode: "HYBRID",
    season: "Summer 2027",
    is_international: 1,
    funding: "PAID",
    funding_classification: "FULLY_FUNDED",
    funding_score: 1.0,
    stipend_amount: "Rs. 85,000 - 1,20,000 / month ($8,000/mo US)",
    duration: "10 to 12 Weeks (May - July 2027)",
    deadline: "2027-02-20",
    is_predicted_date: 0,
    official_url: "https://www.microsoft.com/research/careers/",
    application_url: "https://careers.microsoft.com/",
    application_procedure: "Submit resume, list of research projects or publications, and GitHub profile via Microsoft Careers.",
    description: "Join leading corporate scientists at Microsoft Research investigating frontier AI models, privacy-preserving machine learning, secure hardware enclaves, and distributed systems.",
    eligibility: "Undergraduate (B.Tech) and graduate students in Computer Science, Data Science, or related engineering branches.",
    degree_requirements: "B.Tech / M.Tech / PhD",
    branch_requirements: "Computer Science, Software Engineering, AI/ML, Mathematics",
    year_requirements: "2nd, 3rd, or pre-final year",
    cgpa_requirements: "8.0",
    skills_required: "C++, Python, PyTorch, Cloud Computing, Distributed Systems, Git",
    nationality_restrictions: "No nationality restrictions; remote and hybrid options available worldwide",
    language_requirements: "English",
    visa_support: "Corporate relocation and visa support provided where relocation is required",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.99,
    source_url: "https://www.microsoft.com/research/careers/",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 95,000 / month", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Competitive corporate research salary / stipend" },
      { component: "ACCOMMODATION", amount: "Relocation and housing stipend", currency: "INR", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Corporate housing allowance or company accommodation provided" },
      { component: "TRAVEL", amount: "Travel reimbursement", currency: "INR", frequency: "TOTAL", is_covered: 1, is_unknown: 0, evidence_snippet: "Relocation airfare covered" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Industry paid fellowship" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications reviewed on a rolling basis until February 20, 2027." },
      { field_name: "stipend", snippet: "Offers industry-leading stipend, housing stipend, and travel benefits." },
      { field_name: "eligibility", snippet: "Enrolled students in B.Tech/M.Tech with strong programming and research record." }
    ]
  },

  // 8. IIT Roorkee SPARK
  {
    title: "IIT Roorkee SPARK — Institute Summer Internship Programme",
    organization: "IIT Roorkee",
    department: "Computer Science and Engineering",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Roorkee, Uttarakhand",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 2,500 / week",
    duration: "Minimum 6 Weeks (Summer 2027)",
    deadline: "2027-03-31",
    is_predicted_date: 0,
    official_url: "https://spark.iitr.ac.in/",
    application_url: "https://spark.iitr.ac.in/",
    application_procedure: "Submit online application through the SPARK portal with project selection, recommendation letter, and transcripts.",
    description: "Institute summer fellowship program at IIT Roorkee attracting undergraduate engineering students to work on active faculty research projects.",
    eligibility: "Students currently enrolled in B.Tech / B.E. 2nd or 3rd year with minimum CGPA of 7.5.",
    degree_requirements: "B.Tech / B.E. / Integrated M.Tech",
    branch_requirements: "Computer Science, Electrical, Mechanical, Civil and related STEM",
    year_requirements: "2nd / 3rd year undergraduate",
    cgpa_requirements: "7.5",
    skills_required: "Python, C++, Algorithms, Linux",
    nationality_restrictions: "Students from recognized Indian universities / institutes",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://spark.iitr.ac.in/",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 2,500 / week", currency: "INR", frequency: "WEEKLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Weekly fellowship of Rs. 2,500/- for minimum 6 weeks" },
      { component: "ACCOMMODATION", amount: "", currency: "INR", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Hostel accommodation provided on campus" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Zero fees" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Online application deadline: 31st March 2027." },
      { field_name: "stipend", snippet: "Fellowship of Rs. 2,500 per week and subsidized hostel accommodation." },
      { field_name: "eligibility", snippet: "Students currently enrolled in 2nd/3rd year of undergraduate program with CGPA >= 7.5." }
    ]
  },

  // 9. IIT Bombay FOSSEE
  {
    title: "IIT Bombay FOSSEE Summer Research Fellowship",
    organization: "IIT Bombay",
    department: "Computer Science & Open Source Initiative",
    category: "FELLOWSHIP",
    region: "India",
    country: "India",
    location: "Mumbai, Maharashtra / Remote",
    work_mode: "HYBRID",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 10,000 / month",
    duration: "2 Months (June - July 2027)",
    deadline: "2027-04-10",
    is_predicted_date: 0,
    official_url: "https://fossee.in/fellowship",
    application_url: "https://fossee.in/fellowship",
    application_procedure: "Complete a coding or documentation screening task and submit source code to the review portal.",
    description: "MHRD & IIT Bombay sponsored fellowship for students in engineering, open-source software development, computational science, and network tools.",
    eligibility: "Open to undergraduate students across all universities in India who successfully complete the screening task.",
    degree_requirements: "B.Tech / B.E. / BCA / MCA / B.Sc",
    branch_requirements: "Computer Science, IT, Electronics, All Engineering",
    year_requirements: "All years eligible with valid task submission",
    cgpa_requirements: "6.5",
    skills_required: "Python, C++, Linux, Git, Open Source Tools, SQL",
    nationality_restrictions: "Indian enrolled students",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.96,
    source_url: "https://fossee.in/fellowship",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 10,000 / month", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Monthly stipend of Rs. 10,000 and certificate of fellowship" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Zero fees" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Task submission deadline: 10th April 2027." },
      { field_name: "stipend", snippet: "Fellowship of Rs. 10,000 per month upon milestone evaluation." },
      { field_name: "eligibility", snippet: "Open to all bona-fide college students in India through screening test." }
    ]
  },

  // 10. DRDO Project Assistant
  {
    title: "DRDO SAG Student Project Training & Research Internship",
    organization: "DRDO",
    department: "Scientific Analysis Group (SAG) — Cryptology & Cybersecurity",
    category: "GOV_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Delhi NCR, Delhi",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "STIPEND_UNKNOWN",
    funding_classification: "STIPEND_ONLY",
    funding_score: 0.5,
    stipend_amount: "Nominal project allowance as per DRDO apprentice/project norms",
    duration: "8 to 12 Weeks (May - July 2027)",
    deadline: "2027-03-15",
    is_predicted_date: 0,
    official_url: "https://drdo.gov.in/drdo/careers/student-training",
    application_url: "https://drdo.gov.in/drdo/careers/student-training",
    application_procedure: "Formal application through college Head of Department with security clearance and police verification.",
    description: "Hands-on research training in network defense, applied cryptology, side-channel analysis, and malware investigation at DRDO SAG laboratory.",
    eligibility: "Indian nationals pursuing 2nd or 3rd year B.Tech in CSE / IT with security clearance from college.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Information Technology, Cyber Security",
    year_requirements: "2nd or 3rd year",
    cgpa_requirements: "7.0",
    skills_required: "Network Protocols, Cryptography, Python, Linux, C",
    nationality_restrictions: "Strictly Indian citizens only (Government defense facility)",
    language_requirements: "English, Hindi",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.95,
    source_url: "https://drdo.gov.in/drdo/careers/student-training",
    funding_components: [
      { component: "STIPEND", amount: "DRDO project stipend", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Stipend as per DRDO student intern guidelines" },
      { component: "ACCOMMODATION", amount: "0", currency: "", frequency: "", is_covered: 0, is_unknown: 0, evidence_snippet: "Candidates must arrange their own accommodation in Delhi NCR" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "No fees charged" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications should reach Director SAG by 15th March 2027." },
      { field_name: "stipend", snippet: "Nominal stipend as per Ministry of Defence norms." },
      { field_name: "eligibility", snippet: "Indian citizens in engineering colleges with recommendation from Principal." }
    ]
  },

  // 11. ISRO RESPOND
  {
    title: "ISRO RESPOND & Student Academic Research Training (START)",
    organization: "ISRO",
    department: "Telemetry, Space Data & Computer Systems",
    category: "GOV_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru, Karnataka",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "FUNDED",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 8,000 / month project grant",
    duration: "2-3 Months (Summer 2027)",
    deadline: "2027-03-25",
    is_predicted_date: 0,
    official_url: "https://www.isro.gov.in/Student_Opportunities.html",
    application_url: "https://www.isro.gov.in/Student_Opportunities.html",
    application_procedure: "Apply via institution nodal officer on the ISRO academic portal.",
    description: "Research internships in satellite data processing, telemetry security, computer vision for orbital imagery, and autonomous flight software.",
    eligibility: "B.Tech students in 2nd or 3rd year with minimum 75% or 7.5 CGPA.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Electronics, Telecommunication",
    year_requirements: "2nd or 3rd year",
    cgpa_requirements: "7.5",
    skills_required: "Python, C++, Image Processing, Satellite Systems, Linux",
    nationality_restrictions: "Indian citizens only",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.95,
    source_url: "https://www.isro.gov.in/Student_Opportunities.html",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 8,000 / month", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Student research grant of Rs. 8,000 per month" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Government sponsored research grant" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Last date for summer session nominations: 25th March 2027." },
      { field_name: "stipend", snippet: "Project stipend of Rs. 8,000/- per month provided." },
      { field_name: "eligibility", snippet: "Engineering students in 2nd/3rd year with clean academic record." }
    ]
  },

  // 12. C-DAC Internship
  {
    title: "C-DAC High Performance Computing & Cybersecurity Project Internship",
    organization: "C-DAC",
    department: "HPC & Advanced Cyber Security Group",
    category: "GOV_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Pune, Maharashtra",
    work_mode: "HYBRID",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "STIPEND_ONLY",
    funding_score: 0.5,
    stipend_amount: "Rs. 7,500 / month",
    duration: "2-3 Months (Summer 2027)",
    deadline: "2027-03-20",
    is_predicted_date: 0,
    official_url: "https://www.cdac.in/index.aspx?id=academic_internship",
    application_url: "https://www.cdac.in/index.aspx?id=academic_internship",
    application_procedure: "Submit online resume and project interest form on C-DAC academic portal.",
    description: "Live project development on PARAM supercomputing clusters, hardware security, high-throughput network monitoring, and forensic data analysis.",
    eligibility: "B.Tech CSE/IT students in 2nd or 3rd year.",
    degree_requirements: "B.Tech / B.E. / MCA",
    branch_requirements: "Computer Science, IT, Network Security",
    year_requirements: "2nd or 3rd year",
    cgpa_requirements: "7.0",
    skills_required: "Linux, C++, Python, MPI/OpenMP, Network Security",
    nationality_restrictions: "Indian citizens",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.94,
    source_url: "https://www.cdac.in/index.aspx?id=academic_internship",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 7,500 / month", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Stipend of Rs. 7,500/- per month for full-time project interns" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Zero fees" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications close on 20th March 2027." },
      { field_name: "stipend", snippet: "Monthly stipend of Rs. 7,500/- provided." },
      { field_name: "eligibility", snippet: "Students pursuing engineering in computer science/IT." }
    ]
  },

  // 13. IIT Gandhinagar SRIP
  {
    title: "IIT Gandhinagar SRIP — Summer Research Internship Program",
    organization: "IIT Gandhinagar",
    department: "Computer Science and Electrical Engineering",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Gandhinagar, Gujarat",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.8,
    stipend_amount: "Rs. 2,000 / week + hostel accommodation",
    duration: "8 Weeks (May - July 2027)",
    deadline: "2027-03-05",
    is_predicted_date: 0,
    official_url: "https://srip.iitgn.ac.in/",
    application_url: "https://srip.iitgn.ac.in/",
    application_procedure: "Online application selecting up to 3 faculty projects with statement of purpose and academic transcripts.",
    description: "8-week residential summer research program at IIT Gandhinagar with faculty supervision across machine learning, security, and hardware architecture.",
    eligibility: "Undergraduate students in 2nd or 3rd year B.Tech with strong academic record.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Electrical, and Allied Engineering",
    year_requirements: "2nd or 3rd year",
    cgpa_requirements: "7.5",
    skills_required: "Python, C++, Machine Learning, Algorithms",
    nationality_restrictions: "Students from recognized Indian universities",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.98,
    source_url: "https://srip.iitgn.ac.in/",
    funding_components: [
      { component: "STIPEND", amount: "Rs. 2,000 / week", currency: "INR", frequency: "WEEKLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Weekly fellowship of Rs. 2,000/- for 8 weeks" },
      { component: "ACCOMMODATION", amount: "", currency: "INR", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "Hostel accommodation provided on campus" },
      { component: "TUITION", amount: "0", currency: "", frequency: "", is_covered: 1, is_unknown: 0, evidence_snippet: "No program fee" }
    ],
    evidence: [
      { field_name: "deadline", snippet: "Applications close: 5th March 2027." },
      { field_name: "stipend", snippet: "Weekly stipend of Rs. 2,000/- and on-campus hostel accommodation." },
      { field_name: "eligibility", snippet: "Enrolled 2nd and 3rd year undergraduate students." }
    ]
  },

  // 14. Google STEP / Software Engineering Internship
  {
    title: "Google Software Engineering & STEP Internship (India & Global)",
    organization: "Google",
    institution_type: "COMPANY",
    department: "Engineering & Core Systems",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru & Hyderabad",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.9,
    stipend_amount: "Rs. 80,000 - 1,25,000 / month",
    duration: "10-12 Weeks (May - August 2027)",
    deadline: "2027-02-20",
    is_predicted_date: 1,
    official_url: "https://www.google.com/about/careers/applications/students/",
    application_url: "https://www.google.com/about/careers/applications/students/",
    application_procedure: "Apply via Google Careers student portal with resume, transcript, and coding assessment.",
    description: "Software engineering internship working with Google product and infrastructure teams on distributed systems, backend APIs, security, and machine learning.",
    eligibility: "Currently enrolled in B.Tech / B.E. / Dual Degree in Computer Science or related technical field.",
    degree_requirements: "B.Tech / B.E. / Dual Degree",
    branch_requirements: "Computer Science, Information Technology, Electronics",
    year_requirements: "2nd or 3rd year undergraduate",
    cgpa_requirements: "7.0",
    skills_required: "C++, Python, JavaScript, Data Structures, Algorithms, Distributed Systems",
    nationality_restrictions: "Open to students eligible to work in India",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.92,
    source_url: "https://www.google.com/about/careers/applications/students/",
    funding_components: [
      { component: "STIPEND", amount: "Competitive monthly salary", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Paid student engineering internship with relocation support" },
      { component: "RELOCATION", amount: "", currency: "INR", frequency: "ONE_TIME", is_covered: 1, is_unknown: 0, evidence_snippet: "Relocation / housing stipend provided for eligible interns" }
    ],
    evidence: [
      { field_name: "eligibility", snippet: "Currently pursuing a Bachelor's degree in Computer Science or related technical field." }
    ]
  },

  // 15. Amazon SDE Intern
  {
    title: "Amazon Software Development Engineer (SDE) Intern",
    organization: "Amazon",
    institution_type: "COMPANY",
    department: "AWS & Consumer Tech",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru, Hyderabad & Chennai",
    work_mode: "HYBRID",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.9,
    stipend_amount: "Rs. 1,10,000 / month",
    duration: "2-6 Months",
    deadline: "2027-03-10",
    is_predicted_date: 1,
    official_url: "https://www.amazon.jobs/en/teams/internships-for-students",
    application_url: "https://www.amazon.jobs/en/teams/internships-for-students",
    application_procedure: "Apply on Amazon Jobs student portal followed by online coding assessment and technical interviews.",
    description: "Build scalable cloud services, distributed backend systems, and customer-facing products alongside senior Amazon engineers.",
    eligibility: "Undergraduate students in Computer Science, IT, or circuit branches graduating in 2028/2029.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Information Technology, Electronics",
    year_requirements: "2nd or 3rd year undergraduate",
    cgpa_requirements: "7.0",
    skills_required: "Python, C++, JavaScript, SQL, Linux, Distributed Systems, Backend Engineering",
    nationality_restrictions: "Open to eligible Indian university students",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.92,
    source_url: "https://www.amazon.jobs/en/teams/internships-for-students",
    funding_components: [
      { component: "STIPEND", amount: "Competitive monthly stipend", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Paid SDE internship with relocation allowance" }
    ],
    evidence: [
      { field_name: "eligibility", snippet: "Enrolled in Bachelor's degree in CS/Engineering with strong problem-solving and coding fundamentals." }
    ]
  },

  // 16. NVIDIA Deep Learning & Systems Engineering Intern
  {
    title: "NVIDIA Systems, Networking & AI Software Intern",
    organization: "NVIDIA",
    institution_type: "COMPANY",
    department: "Systems Software & AI Infrastructure",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru, Pune & Hyderabad",
    work_mode: "ON_SITE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "SUBSTANTIALLY_FUNDED",
    funding_score: 0.88,
    stipend_amount: "Rs. 75,000 - 1,00,000 / month",
    duration: "3-6 Months",
    deadline: "2027-03-15",
    is_predicted_date: 1,
    official_url: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    application_url: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    application_procedure: "Apply via NVIDIA University Recruiting portal with GitHub/project portfolio.",
    description: "Work on GPU systems software, Linux kernel networking, AI inference optimization, and security tooling.",
    eligibility: "B.Tech / M.Tech students in CSE or ECE with strong C/C++, Python, and systems fundamentals.",
    degree_requirements: "B.Tech / M.Tech",
    branch_requirements: "Computer Science, Electronics",
    year_requirements: "2nd, 3rd or 4th year",
    cgpa_requirements: "7.5",
    skills_required: "C, C++, Python, Linux, Machine Learning, Computer Networks",
    nationality_restrictions: "Open to students authorized to work in India",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.9,
    source_url: "https://www.nvidia.com/en-us/about-nvidia/careers/university-recruiting/",
    funding_components: [
      { component: "STIPEND", amount: "Monthly engineering intern stipend", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Paid university recruiting internship" }
    ],
    evidence: [
      { field_name: "eligibility", snippet: "Pursuing BS/MS/B.Tech in CS, EE, or related field." }
    ]
  },

  // 17. Razorpay Backend & Security Engineering Intern (Startup / Unicorn)
  {
    title: "Razorpay Backend & Platform Security Intern",
    organization: "Razorpay",
    institution_type: "STARTUP",
    department: "Payments Infrastructure & Security",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru, Karnataka",
    work_mode: "HYBRID",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "STIPEND_ONLY",
    funding_score: 0.72,
    stipend_amount: "Rs. 45,000 - 65,000 / month",
    duration: "2-6 Months",
    deadline: "2027-03-20",
    is_predicted_date: 1,
    official_url: "https://razorpay.com/jobs/",
    application_url: "https://razorpay.com/jobs/",
    application_procedure: "Apply on Razorpay Careers or reach out to engineering leads with backend/security projects.",
    description: "Build resilient high-throughput payment APIs, fraud detection pipelines, and application security tooling.",
    eligibility: "Undergraduate engineering students with hands-on backend, databases, Docker, or security project experience.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Information Technology",
    year_requirements: "2nd or 3rd year undergraduate",
    cgpa_requirements: "7.0",
    skills_required: "Python, JavaScript, SQL, Docker, Backend Engineering, Cybersecurity",
    nationality_restrictions: "Open to students in India",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.88,
    source_url: "https://razorpay.com/jobs/",
    funding_components: [
      { component: "STIPEND", amount: "Monthly paid internship", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Paid engineering internship at Razorpay" }
    ],
    evidence: [
      { field_name: "procedure", snippet: "Apply via Razorpay Jobs portal or engineering referral." }
    ]
  },

  // 18. Postman API Platform & Developer Tools Intern
  {
    title: "Postman Software Engineering Intern (Backend & AI)",
    organization: "Postman",
    institution_type: "STARTUP",
    department: "Platform Engineering",
    category: "SUMMER_INTERNSHIP",
    region: "India",
    country: "India",
    location: "Bengaluru / Remote",
    work_mode: "REMOTE",
    season: "Summer 2027",
    is_international: 0,
    funding: "PAID",
    funding_classification: "STIPEND_ONLY",
    funding_score: 0.75,
    stipend_amount: "Rs. 50,000 - 75,000 / month",
    duration: "3-6 Months",
    deadline: "2027-03-25",
    is_predicted_date: 1,
    official_url: "https://www.postman.com/company/careers/",
    application_url: "https://www.postman.com/company/careers/",
    application_procedure: "Apply via Postman Careers with GitHub repositories and API/backend project highlights.",
    description: "Work on developer tooling, API testing infrastructure, LLM-assisted workflows, and high-scale Node.js/Python microservices.",
    eligibility: "Undergraduate students passionate about APIs, open-source developer tools, backend systems, and AI.",
    degree_requirements: "B.Tech / B.E.",
    branch_requirements: "Computer Science, Information Technology",
    year_requirements: "2nd or 3rd year undergraduate",
    cgpa_requirements: "7.0",
    skills_required: "JavaScript, Python, Git, Docker, SQL, Backend Engineering",
    nationality_restrictions: "Open to remote applicants in India",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.88,
    source_url: "https://www.postman.com/company/careers/",
    funding_components: [
      { component: "STIPEND", amount: "Paid remote/hybrid stipend", currency: "INR", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "Paid software engineering internship" }
    ],
    evidence: [
      { field_name: "procedure", snippet: "Apply through Postman Careers student engineering tracks." }
    ]
  },

  // 19. YC Work at a Startup — Direct Startup Internships
  {
    title: "Y Combinator Startups — Remote AI, Backend & Security Internships",
    organization: "Y Combinator Startups",
    institution_type: "STARTUP",
    department: "Founding Engineering Teams",
    category: "SUMMER_INTERNSHIP",
    region: "Worldwide",
    country: "United States",
    location: "Remote & Global",
    work_mode: "REMOTE",
    season: "Summer 2027",
    is_international: 1,
    funding: "PAID",
    funding_classification: "STIPEND_ONLY",
    funding_score: 0.78,
    stipend_amount: "Paid startup stipend ($1,500 - $4,000 / month equiv.)",
    duration: "2-4 Months (Flexible)",
    deadline: "2027-04-01",
    is_predicted_date: 1,
    official_url: "https://www.workatastartup.com/",
    application_url: "https://www.workatastartup.com/",
    application_procedure: "Create one Work at a Startup profile and apply directly to YC founders and CTOs.",
    description: "Direct internships with seed and Series-A Y Combinator startups building AI agents, security tooling, developer infrastructure, and SaaS.",
    eligibility: "Undergraduate builders with strong GitHub projects in Python, JavaScript/TypeScript, AI/ML, or security.",
    degree_requirements: "B.Tech / B.E. / B.S.",
    branch_requirements: "Computer Science, Engineering, Builders",
    year_requirements: "Any undergraduate year with strong projects",
    cgpa_requirements: "",
    skills_required: "Python, JavaScript, Docker, SQL, Machine Learning, Backend Engineering",
    nationality_restrictions: "Open globally for remote startups",
    language_requirements: "English",
    visa_support: "",
    application_status: "OPEN",
    verification_status: "VERIFIED",
    confidence_score: 0.87,
    source_url: "https://www.workatastartup.com/",
    funding_components: [
      { component: "STIPEND", amount: "Paid monthly stipend", currency: "USD", frequency: "MONTHLY", is_covered: 1, is_unknown: 0, evidence_snippet: "YC startups offer paid engineering internships" }
    ],
    evidence: [
      { field_name: "procedure", snippet: "Apply directly to YC founders via Work at a Startup." }
    ]
  }
];

const INITIAL_RESEARCHERS = [
  // Indian Researchers
  {
    name: "Prof. Sandeep Shukla",
    organization: "IIT Kanpur",
    department: "Computer Science & Engineering",
    designation: "Professor & Coordinator, C3iHub",
    country: "India",
    region: "India",
    is_international: 0,
    research_areas: "Cybersecurity, Critical Infrastructure Protection, Blockchain, Applied Cryptography, ICS/SCADA Security",
    profile_url: "https://www.cse.iitk.ac.in/users/sandeeps/",
    lab_url: "https://c3ihub.org/",
    email: "sandeeps@cse.iitk.ac.in",
    signal_status: "CONFIRMED_OPEN",
    recruitment_evidence: "C3iHub actively recruits undergraduate student project assistants for hardware and network security research.",
    notes: "Top match for Network Security and Applied Cryptography interests."
  },
  {
    name: "Prof. Chester Rebeiro",
    organization: "IIT Madras",
    department: "Computer Science and Engineering",
    designation: "Associate Professor",
    country: "India",
    region: "India",
    is_international: 0,
    research_areas: "Hardware Security, Micro-architectural Side-Channel Attacks, Applied Cryptography, Fault Attacks",
    profile_url: "https://www.cse.iitm.ac.in/~chester/",
    lab_url: "https://www.cse.iitm.ac.in/",
    email: "chester@cse.iitm.ac.in",
    signal_status: "POTENTIAL_OPENING",
    recruitment_evidence: "Accepts summer interns through IIT Madras SFP in microarchitectural side channel research.",
    notes: "High alignment with low-level systems and cryptography."
  },
  {
    name: "Prof. Bernard Menezes",
    organization: "IIT Bombay",
    department: "Computer Science & Engineering",
    designation: "Professor",
    country: "India",
    region: "India",
    is_international: 0,
    research_areas: "Information and Network Security, Vulnerability Analysis, Cryptography, Electronic Voting Security",
    profile_url: "https://www.cse.iitb.ac.in/~bernard/",
    lab_url: "https://www.cse.iitb.ac.in/",
    email: "bernard@cse.iitb.ac.in",
    signal_status: "RESEARCH_LEAD",
    recruitment_evidence: "Guides B.Tech and external summer research interns under IIT Bombay fellowship schemes.",
    notes: "Strong focus on practical network security and protocol vulnerabilities."
  },
  {
    name: "Prof. Kolin Paul",
    organization: "IIT Delhi",
    department: "Computer Science and Engineering",
    designation: "Professor",
    country: "India",
    region: "India",
    is_international: 0,
    research_areas: "Embedded Systems, Hardware Security, Trusted Computing, Reconfigurable Architectures",
    profile_url: "https://www.cse.iitd.ac.in/~kolin/",
    lab_url: "https://www.cse.iitd.ac.in/",
    email: "kolin@cse.iitd.ac.in",
    signal_status: "POTENTIAL_OPENING",
    recruitment_evidence: "Regularly mentors undergraduate research interns through IIT Delhi Summer Fellowship.",
    notes: "Systems and trusted hardware focus."
  },
  {
    name: "Prof. Sukumar Nandi",
    organization: "IIT Guwahati",
    department: "Computer Science and Engineering",
    designation: "Professor",
    country: "India",
    region: "India",
    is_international: 0,
    research_areas: "Computer Networks, Network Security, Wireless Sensor Networks, Distributed Systems",
    profile_url: "https://www.iitg.ac.in/sukumar/",
    lab_url: "https://www.iitg.ac.in/cse/",
    email: "sukumar@iitg.ac.in",
    signal_status: "RESEARCH_LEAD",
    recruitment_evidence: "Directs active networking research laboratory accepting student project researchers.",
    notes: "Leading network security authority in eastern India."
  },

  // International Faculty Leads
  {
    name: "Prof. Adrian Perrig",
    organization: "ETH Zürich",
    department: "Department of Computer Science",
    designation: "Professor of Network Security",
    country: "Switzerland",
    region: "Europe",
    is_international: 1,
    research_areas: "Network Security, SCION Secure Internet Architecture, Applied Cryptography, Future Internet Routing",
    profile_url: "https://netsec.ethz.ch/people/adrian-perrig/",
    lab_url: "https://netsec.ethz.ch/",
    email: "adrian.perrig@inf.ethz.ch",
    signal_status: "CONFIRMED_OPEN",
    recruitment_evidence: "Network Security Group actively participates in ETH Student Summer Research Fellowship (SSRF) and SCION development.",
    notes: "World authority on secure Internet architectures and network security."
  },
  {
    name: "Prof. Nickolai Zeldovich",
    organization: "MIT",
    department: "EECS & CSAIL",
    designation: "Professor & Head of Systems and Security",
    country: "United States",
    region: "North America",
    is_international: 1,
    research_areas: "Operating Systems, Computer Systems Security, Cryptographic Systems, Formal Verification of Software",
    profile_url: "https://people.csail.mit.edu/nickolai/",
    lab_url: "https://pdos.csail.mit.edu/",
    email: "nickolai@csail.mit.edu",
    signal_status: "POTENTIAL_OPENING",
    recruitment_evidence: "Parallel and Distributed Operating Systems (PDOS) group hosts summer undergraduate researchers via MIT MSRP and UROP.",
    notes: "Premier research group in secure OS kernels and verified systems."
  },
  {
    name: "Prof. Dan Boneh",
    organization: "Stanford University",
    department: "Computer Science & Electrical Engineering",
    designation: "Professor & Head of Applied Cryptography Group",
    country: "United States",
    region: "North America",
    is_international: 1,
    research_areas: "Applied Cryptography, Blockchain Security, Post-Quantum Cryptography, Secure Computation",
    profile_url: "https://crypto.stanford.edu/~dabo/",
    lab_url: "https://crypto.stanford.edu/",
    email: "dabo@cs.stanford.edu",
    signal_status: "RESEARCH_LEAD",
    recruitment_evidence: "Stanford Applied Crypto Group publishes active undergraduate research projects in cryptographic protocols.",
    notes: "Leading global authority in cryptology."
  }
];

function seedDatabase(db) {
  // 1. Seed Organizations
  const insertOrg = db.prepare(`
    INSERT INTO organizations (name, organization_type, website, location, country, region, is_international, description)
    VALUES (@name, @organization_type, @website, @location, @country, @region, @is_international, @description)
    ON CONFLICT(name) DO UPDATE SET
      website = excluded.website,
      location = excluded.location,
      country = excluded.country,
      region = excluded.region,
      is_international = excluded.is_international,
      organization_type = excluded.organization_type
  `);
  for (const org of ORGANIZATIONS_SEED) {
    insertOrg.run({
      name: org.name,
      organization_type: org.organization_type,
      website: org.website,
      location: org.location,
      country: org.country || "India",
      region: org.region || "India",
      is_international: org.is_international || 0,
      description: `${org.name} — Premier research and educational institution.`
    });
  }

  // 2. Seed Initial Opportunities (non-destructive, deduplicated by canonical_url / title)
  const existingCanonical = new Set(
    db.prepare("SELECT canonical_url, title FROM opportunities").all()
      .flatMap(r => [r.canonical_url, r.title].filter(Boolean))
  );

  const insertOpp = db.prepare(`
    INSERT INTO opportunities (
      title, organization, institution_type, canonical_url, department, category, location, country, region, work_mode, season,
      is_international, funding, funding_classification, funding_score, stipend_amount,
      duration, deadline, is_predicted_date, official_url, application_url, application_procedure,
      description, eligibility, degree_requirements, branch_requirements, year_requirements,
      cgpa_requirements, skills_required, nationality_restrictions, language_requirements, visa_support,
      application_status, verification_status, confidence_score, source_url
    ) VALUES (
      @title, @organization, @institution_type, @canonical_url, @department, @category, @location, @country, @region, @work_mode, @season,
      @is_international, @funding, @funding_classification, @funding_score, @stipend_amount,
      @duration, @deadline, @is_predicted_date, @official_url, @application_url, @application_procedure,
      @description, @eligibility, @degree_requirements, @branch_requirements, @year_requirements,
      @cgpa_requirements, @skills_required, @nationality_restrictions, @language_requirements, @visa_support,
      @application_status, @verification_status, @confidence_score, @source_url
    )
  `);

  const insertEvidence = db.prepare(`
    INSERT INTO opportunity_evidence (opportunity_id, field_name, snippet, source_url)
    VALUES (?, ?, ?, ?)
  `);

  const insertFundingComp = db.prepare(`
    INSERT INTO opportunity_funding (opportunity_id, component, amount, currency, frequency, is_covered, is_unknown, evidence_snippet, source_url)
    VALUES (@opportunity_id, @component, @amount, @currency, @frequency, @is_covered, @is_unknown, @evidence_snippet, @source_url)
  `);

  for (const opp of INITIAL_OPPORTUNITIES) {
    const canon = canonicalizeUrl(opp.official_url || opp.source_url);
    if (existingCanonical.has(canon) || existingCanonical.has(opp.title)) continue;

    const inst = findInstitutionByUrlOrText(opp.official_url, opp.organization);
    const res = insertOpp.run({
      ...opp,
      institution_type: opp.institution_type || (inst ? inst.organization_type : "OTHER"),
      canonical_url: canon
    });
    const oppId = res.lastInsertRowid;

    if (opp.evidence && Array.isArray(opp.evidence)) {
      for (const ev of opp.evidence) {
        insertEvidence.run(oppId, ev.field_name, ev.snippet, opp.source_url);
      }
    }

    if (opp.funding_components && Array.isArray(opp.funding_components)) {
      for (const fc of opp.funding_components) {
        insertFundingComp.run({
          opportunity_id: oppId,
          component: fc.component,
          amount: fc.amount || "",
          currency: fc.currency || "",
          frequency: fc.frequency || "",
          is_covered: fc.is_covered !== undefined ? fc.is_covered : 1,
          is_unknown: fc.is_unknown !== undefined ? fc.is_unknown : 0,
          evidence_snippet: fc.evidence_snippet || "",
          source_url: opp.source_url || ""
        });
      }
    }
  }

  // Backfill institution_type and canonical_url for any existing rows
  const toBackfill = db.prepare("SELECT id, organization, official_url, source_url, institution_type, canonical_url FROM opportunities").all();
  for (const row of toBackfill) {
    if (!row.institution_type || row.institution_type === "OTHER" || !row.canonical_url) {
      const inst = findInstitutionByUrlOrText(row.official_url || row.source_url, row.organization);
      const canon = row.canonical_url || canonicalizeUrl(row.official_url || row.source_url);
      db.prepare("UPDATE opportunities SET institution_type = ?, canonical_url = ? WHERE id = ?")
        .run(inst ? inst.organization_type : (row.institution_type || "OTHER"), canon, row.id);
    }
  }

  // 3. Seed Initial Researchers
  const resCount = db.prepare("SELECT COUNT(*) AS n FROM researchers").get().n;
  if (resCount < INITIAL_RESEARCHERS.length) {
    if (resCount > 0) {
      db.exec("DELETE FROM researchers;");
    }
    const insertResearcher = db.prepare(`
      INSERT INTO researchers (
        name, organization, department, designation, country, region, is_international,
        research_areas, profile_url, lab_url, email, signal_status, recruitment_evidence, notes
      ) VALUES (
        @name, @organization, @department, @designation, @country, @region, @is_international,
        @research_areas, @profile_url, @lab_url, @email, @signal_status, @recruitment_evidence, @notes
      )
    `);
    for (const r of INITIAL_RESEARCHERS) {
      insertResearcher.run(r);
    }
  }
}

module.exports = {
  seedDatabase,
  ORGANIZATIONS_SEED,
  INITIAL_OPPORTUNITIES,
  INITIAL_RESEARCHERS
};
