/**
 * Comprehensive Institutional Catalog for Opportunity Radar
 * Covers:
 * - All 23 IITs
 * - All 31 NITs
 * - 26 IIITs
 * - 28 Indian Government Research Orgs, IISc, IISERs & National Science Agencies
 * - Major International Research Universities & Corporate Labs
 */

const INSTITUTIONS_CATALOG = [
  // ========================
  // 23 IITs
  // ========================
  { name: "IIT Bombay", organization_type: "IIT", domain: "iitb.ac.in", website: "https://www.iitb.ac.in/", location: "Mumbai, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "IIT Delhi", organization_type: "IIT", domain: "iitd.ac.in", website: "https://home.iitd.ac.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "IIT Madras", organization_type: "IIT", domain: "iitm.ac.in", website: "https://www.iitm.ac.in/", location: "Chennai, Tamil Nadu", country: "India", region: "India", is_international: 0 },
  { name: "IIT Kanpur", organization_type: "IIT", domain: "iitk.ac.in", website: "https://www.iitk.ac.in/", location: "Kanpur, Uttar Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Kharagpur", organization_type: "IIT", domain: "iitkgp.ac.in", website: "https://www.iitkgp.ac.in/", location: "Kharagpur, West Bengal", country: "India", region: "India", is_international: 0 },
  { name: "IIT Roorkee", organization_type: "IIT", domain: "iitr.ac.in", website: "https://iitr.ac.in/", location: "Roorkee, Uttarakhand", country: "India", region: "India", is_international: 0 },
  { name: "IIT Guwahati", organization_type: "IIT", domain: "iitg.ac.in", website: "https://www.iitg.ac.in/", location: "Guwahati, Assam", country: "India", region: "India", is_international: 0 },
  { name: "IIT Hyderabad", organization_type: "IIT", domain: "iith.ac.in", website: "https://www.iith.ac.in/", location: "Sangareddy, Telangana", country: "India", region: "India", is_international: 0 },
  { name: "IIT (BHU) Varanasi", organization_type: "IIT", domain: "iitbhu.ac.in", website: "https://www.iitbhu.ac.in/", location: "Varanasi, Uttar Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Indore", organization_type: "IIT", domain: "iiti.ac.in", website: "https://www.iiti.ac.in/", location: "Indore, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Ropar", organization_type: "IIT", domain: "iitrpr.ac.in", website: "https://www.iitrpr.ac.in/", location: "Rupnagar, Punjab", country: "India", region: "India", is_international: 0 },
  { name: "IIT Mandi", organization_type: "IIT", domain: "iitmandi.ac.in", website: "https://www.iitmandi.ac.in/", location: "Mandi, Himachal Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Gandhinagar", organization_type: "IIT", domain: "iitgn.ac.in", website: "https://www.iitgn.ac.in/", location: "Gandhinagar, Gujarat", country: "India", region: "India", is_international: 0 },
  { name: "IIT Jodhpur", organization_type: "IIT", domain: "iitj.ac.in", website: "https://www.iitj.ac.in/", location: "Jodhpur, Rajasthan", country: "India", region: "India", is_international: 0 },
  { name: "IIT Patna", organization_type: "IIT", domain: "iitp.ac.in", website: "https://www.iitp.ac.in/", location: "Patna, Bihar", country: "India", region: "India", is_international: 0 },
  { name: "IIT Bhubaneswar", organization_type: "IIT", domain: "iitbbs.ac.in", website: "https://www.iitbbs.ac.in/", location: "Bhubaneswar, Odisha", country: "India", region: "India", is_international: 0 },
  { name: "IIT Tirupati", organization_type: "IIT", domain: "iittp.ac.in", website: "https://www.iittp.ac.in/", location: "Tirupati, Andhra Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Palakkad", organization_type: "IIT", domain: "iitpkd.ac.in", website: "https://iitpkd.ac.in/", location: "Palakkad, Kerala", country: "India", region: "India", is_international: 0 },
  { name: "IIT Dharwad", organization_type: "IIT", domain: "iitdh.ac.in", website: "https://www.iitdh.ac.in/", location: "Dharwad, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "IIT Jammu", organization_type: "IIT", domain: "iitjammu.ac.in", website: "https://www.iitjammu.ac.in/", location: "Jammu, Jammu & Kashmir", country: "India", region: "India", is_international: 0 },
  { name: "IIT Bhilai", organization_type: "IIT", domain: "iitbhilai.ac.in", website: "https://www.iitbhilai.ac.in/", location: "Durg, Chhattisgarh", country: "India", region: "India", is_international: 0 },
  { name: "IIT Goa", organization_type: "IIT", domain: "iitgoa.ac.in", website: "https://www.iitgoa.ac.in/", location: "Ponda, Goa", country: "India", region: "India", is_international: 0 },
  { name: "IIT (ISM) Dhanbad", organization_type: "IIT", domain: "iitism.ac.in", website: "https://www.iitism.ac.in/", location: "Dhanbad, Jharkhand", country: "India", region: "India", is_international: 0 },

  // ========================
  // 31 NITs
  // ========================
  { name: "NIT Tiruchirappalli", aliases: ["NIT Trichy", "NITT"], organization_type: "NIT", domain: "nitt.edu", website: "https://www.nitt.edu/", location: "Tiruchirappalli, Tamil Nadu", country: "India", region: "India", is_international: 0 },
  { name: "NIT Karnataka Surathkal", aliases: ["NIT Surathkal", "NITK"], organization_type: "NIT", domain: "nitk.ac.in", website: "https://www.nitk.ac.in/", location: "Surathkal, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "NIT Rourkela", aliases: ["NITR"], organization_type: "NIT", domain: "nitrkl.ac.in", website: "https://www.nitrkl.ac.in/", location: "Rourkela, Odisha", country: "India", region: "India", is_international: 0 },
  { name: "NIT Warangal", aliases: ["NITW"], organization_type: "NIT", domain: "nitw.ac.in", website: "https://nitw.ac.in/", location: "Warangal, Telangana", country: "India", region: "India", is_international: 0 },
  { name: "NIT Calicut", aliases: ["NITC"], organization_type: "NIT", domain: "nitc.ac.in", website: "https://nitc.ac.in/", location: "Kozhikode, Kerala", country: "India", region: "India", is_international: 0 },
  { name: "MNNIT Allahabad", aliases: ["NIT Allahabad", "Motilal Nehru National Institute of Technology"], organization_type: "NIT", domain: "mnnit.ac.in", website: "https://www.mnnit.ac.in/", location: "Prayagraj, Uttar Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "MNIT Jaipur", aliases: ["NIT Jaipur", "Malaviya National Institute of Technology"], organization_type: "NIT", domain: "mnit.ac.in", website: "https://www.mnit.ac.in/", location: "Jaipur, Rajasthan", country: "India", region: "India", is_international: 0 },
  { name: "VNIT Nagpur", aliases: ["NIT Nagpur", "Visvesvaraya National Institute of Technology"], organization_type: "NIT", domain: "vnit.ac.in", website: "https://vnit.ac.in/", location: "Nagpur, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "NIT Kurukshetra", aliases: ["NITKKR"], organization_type: "NIT", domain: "nitkkr.ac.in", website: "https://nitkkr.ac.in/", location: "Kurukshetra, Haryana", country: "India", region: "India", is_international: 0 },
  { name: "NIT Silchar", aliases: ["NITS"], organization_type: "NIT", domain: "nits.ac.in", website: "https://www.nits.ac.in/", location: "Silchar, Assam", country: "India", region: "India", is_international: 0 },
  { name: "NIT Durgapur", aliases: ["NITDGP"], organization_type: "NIT", domain: "nitdgp.ac.in", website: "https://nitdgp.ac.in/", location: "Durgapur, West Bengal", country: "India", region: "India", is_international: 0 },
  { name: "SVNIT Surat", aliases: ["NIT Surat"], organization_type: "NIT", domain: "svnit.ac.in", website: "https://www.svnit.ac.in/", location: "Surat, Gujarat", country: "India", region: "India", is_international: 0 },
  { name: "MANIT Bhopal", aliases: ["NIT Bhopal"], organization_type: "NIT", domain: "manit.ac.in", website: "https://www.manit.ac.in/", location: "Bhopal, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "NIT Jalandhar", aliases: ["Dr B R Ambedkar NIT Jalandhar", "NITJ"], organization_type: "NIT", domain: "nitj.ac.in", website: "https://www.nitj.ac.in/", location: "Jalandhar, Punjab", country: "India", region: "India", is_international: 0 },
  { name: "NIT Jamshedpur", aliases: ["NITJSR"], organization_type: "NIT", domain: "nitjsr.ac.in", website: "https://www.nitjsr.ac.in/", location: "Jamshedpur, Jharkhand", country: "India", region: "India", is_international: 0 },
  { name: "NIT Hamirpur", aliases: ["NITH"], organization_type: "NIT", domain: "nith.ac.in", website: "https://nith.ac.in/", location: "Hamirpur, Himachal Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "NIT Patna", aliases: ["NITP"], organization_type: "NIT", domain: "nitp.ac.in", website: "https://www.nitp.ac.in/", location: "Patna, Bihar", country: "India", region: "India", is_international: 0 },
  { name: "NIT Raipur", aliases: ["NITRR"], organization_type: "NIT", domain: "nitrr.ac.in", website: "https://www.nitrr.ac.in/", location: "Raipur, Chhattisgarh", country: "India", region: "India", is_international: 0 },
  { name: "NIT Delhi", aliases: ["NITD"], organization_type: "NIT", domain: "nitdelhi.ac.in", website: "https://nitdelhi.ac.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "NIT Goa", aliases: ["NITG"], organization_type: "NIT", domain: "nitgoa.ac.in", website: "https://www.nitgoa.ac.in/", location: "Farmagudi, Goa", country: "India", region: "India", is_international: 0 },
  { name: "NIT Puducherry", aliases: ["NITPY"], organization_type: "NIT", domain: "nitpy.ac.in", website: "https://www.nitpy.ac.in/", location: "Karaikal, Puducherry", country: "India", region: "India", is_international: 0 },
  { name: "NIT Uttarakhand", aliases: ["NITUK"], organization_type: "NIT", domain: "nituk.ac.in", website: "https://nituk.ac.in/", location: "Srinagar, Uttarakhand", country: "India", region: "India", is_international: 0 },
  { name: "NIT Agartala", aliases: ["NITA"], organization_type: "NIT", domain: "nita.ac.in", website: "https://www.nita.ac.in/", location: "Agartala, Tripura", country: "India", region: "India", is_international: 0 },
  { name: "NIT Meghalaya", aliases: ["NITM"], organization_type: "NIT", domain: "nitm.ac.in", website: "https://www.nitm.ac.in/", location: "Shillong, Meghalaya", country: "India", region: "India", is_international: 0 },
  { name: "NIT Srinagar", aliases: ["NITSRI"], organization_type: "NIT", domain: "nitsri.ac.in", website: "https://nitsri.ac.in/", location: "Srinagar, Jammu & Kashmir", country: "India", region: "India", is_international: 0 },
  { name: "NIT Andhra Pradesh", aliases: ["NITAP"], organization_type: "NIT", domain: "nitandhra.ac.in", website: "https://www.nitandhra.ac.in/", location: "Tadepalligudem, Andhra Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "NIT Arunachal Pradesh", organization_type: "NIT", domain: "nitap.ac.in", website: "https://www.nitap.ac.in/", location: "Yupia, Arunachal Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "NIT Manipur", organization_type: "NIT", domain: "nitmanipur.ac.in", website: "https://www.nitmanipur.ac.in/", location: "Imphal, Manipur", country: "India", region: "India", is_international: 0 },
  { name: "NIT Mizoram", organization_type: "NIT", domain: "nitmz.ac.in", website: "https://www.nitmz.ac.in/", location: "Aizawl, Mizoram", country: "India", region: "India", is_international: 0 },
  { name: "NIT Nagaland", organization_type: "NIT", domain: "nitnagaland.ac.in", website: "https://www.nitnagaland.ac.in/", location: "Dimapur, Nagaland", country: "India", region: "India", is_international: 0 },
  { name: "NIT Sikkim", organization_type: "NIT", domain: "nitsikkim.ac.in", website: "https://nitsikkim.ac.in/", location: "Ravangla, Sikkim", country: "India", region: "India", is_international: 0 },

  // ========================
  // 26 IIITs
  // ========================
  { name: "IIIT Hyderabad", aliases: ["IIIT-H"], organization_type: "IIIT", domain: "iiit.ac.in", website: "https://www.iiit.ac.in/", location: "Hyderabad, Telangana", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Delhi", aliases: ["IIIT-D", "Indraprastha Institute of Information Technology"], organization_type: "IIIT", domain: "iiitd.ac.in", website: "https://iiitd.ac.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Bangalore", aliases: ["IIIT-B"], organization_type: "IIIT", domain: "iiitb.ac.in", website: "https://www.iiitb.ac.in/", location: "Bengaluru, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Allahabad", aliases: ["IIIT-A"], organization_type: "IIIT", domain: "iiita.ac.in", website: "https://www.iiita.ac.in/", location: "Prayagraj, Uttar Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "ABV-IIITM Gwalior", aliases: ["IIIT Gwalior", "IIITM Gwalior"], organization_type: "IIIT", domain: "iiitm.ac.in", website: "https://www.iiitm.ac.in/", location: "Gwalior, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIITDM Jabalpur", aliases: ["IIIT Jabalpur", "PDPM IIITDM Jabalpur"], organization_type: "IIIT", domain: "iiitdmj.ac.in", website: "https://www.iiitdmj.ac.in/", location: "Jabalpur, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIITDM Kancheepuram", aliases: ["IIIT Kancheepuram"], organization_type: "IIIT", domain: "iiitdm.ac.in", website: "https://www.iiitdm.ac.in/", location: "Chennai, Tamil Nadu", country: "India", region: "India", is_international: 0 },
  { name: "IIITDM Kurnool", aliases: ["IIIT Kurnool"], organization_type: "IIIT", domain: "iiitk.ac.in", website: "https://iiitk.ac.in/", location: "Kurnool, Andhra Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Guwahati", aliases: ["IIITG"], organization_type: "IIIT", domain: "iiitg.ac.in", website: "https://www.iiitg.ac.in/", location: "Guwahati, Assam", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Lucknow", aliases: ["IIITL"], organization_type: "IIIT", domain: "iiitl.ac.in", website: "https://iiitl.ac.in/", location: "Lucknow, Uttar Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Pune", aliases: ["IIITP"], organization_type: "IIIT", domain: "iiitp.ac.in", website: "https://www.iiitp.ac.in/", location: "Pune, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Sri City", aliases: ["IIITS"], organization_type: "IIIT", domain: "iiits.ac.in", website: "https://www.iiits.ac.in/", location: "Sri City, Andhra Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Nagpur", aliases: ["IIITN"], organization_type: "IIIT", domain: "iiitn.ac.in", website: "https://iiitn.ac.in/", location: "Nagpur, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Kottayam", aliases: ["IIITK"], organization_type: "IIIT", domain: "iiitkottayam.ac.in", website: "https://www.iiitkottayam.ac.in/", location: "Kottayam, Kerala", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Una", aliases: ["IIITU"], organization_type: "IIIT", domain: "iiitu.ac.in", website: "https://iiitu.ac.in/", location: "Una, Himachal Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Surat", organization_type: "IIIT", domain: "iiitsurat.ac.in", website: "https://iiitsurat.ac.in/", location: "Surat, Gujarat", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Bhopal", organization_type: "IIIT", domain: "iiitbhopal.ac.in", website: "https://iiitbhopal.ac.in/", location: "Bhopal, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Naya Raipur", aliases: ["IIITNR"], organization_type: "IIIT", domain: "iiitnr.ac.in", website: "https://www.iiitnr.ac.in/", location: "Naya Raipur, Chhattisgarh", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Kota", organization_type: "IIIT", domain: "iiitkota.ac.in", website: "https://iiitkota.ac.in/", location: "Kota, Rajasthan", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Vadodara", organization_type: "IIIT", domain: "iiitvadodara.ac.in", website: "https://iiitvadodara.ac.in/", location: "Gandhinagar, Gujarat", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Dharwad", organization_type: "IIIT", domain: "iiitdwd.ac.in", website: "https://iiitdwd.ac.in/", location: "Dharwad, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Sonepat", organization_type: "IIIT", domain: "iiitsonepat.ac.in", website: "https://iiitsonepat.ac.in/", location: "Sonepat, Haryana", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Tiruchirappalli", aliases: ["IIIT Trichy"], organization_type: "IIIT", domain: "iiitt.ac.in", website: "https://www.iiitt.ac.in/", location: "Tiruchirappalli, Tamil Nadu", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Bhagalpur", organization_type: "IIIT", domain: "iiitbh.ac.in", website: "https://www.iiitbh.ac.in/", location: "Bhagalpur, Bihar", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Kalyani", organization_type: "IIIT", domain: "iiitkalyani.ac.in", website: "https://iiitkalyani.ac.in/", location: "Kalyani, West Bengal", country: "India", region: "India", is_international: 0 },
  { name: "IIIT Ranchi", organization_type: "IIIT", domain: "iiitranchi.ac.in", website: "https://iiitranchi.ac.in/", location: "Ranchi, Jharkhand", country: "India", region: "India", is_international: 0 },

  // ========================
  // Indian Government Research Orgs, National Academies & IISc / IISERs
  // ========================
  { name: "DRDO", organization_type: "GOV_RESEARCH", domain: "drdo.gov.in", website: "https://drdo.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "ISRO", organization_type: "GOV_RESEARCH", domain: "isro.gov.in", website: "https://www.isro.gov.in/", location: "Bengaluru, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "CSIR", organization_type: "GOV_RESEARCH", domain: "csir.res.in", website: "https://csir.res.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "C-DAC", organization_type: "GOV_RESEARCH", domain: "cdac.in", website: "https://www.cdac.in/", location: "Pune, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "BARC", organization_type: "GOV_RESEARCH", domain: "barc.gov.in", website: "https://www.barc.gov.in/", location: "Mumbai, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "TIFR", organization_type: "GOV_RESEARCH", domain: "tifr.res.in", website: "https://www.tifr.res.in/", location: "Mumbai, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "NIELIT", organization_type: "GOV_RESEARCH", domain: "nielit.gov.in", website: "https://www.nielit.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "MeitY", organization_type: "GOV_RESEARCH", domain: "meity.gov.in", website: "https://www.meity.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "DST", organization_type: "GOV_RESEARCH", domain: "dst.gov.in", website: "https://dst.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "DAE", organization_type: "GOV_RESEARCH", domain: "dae.gov.in", website: "https://dae.gov.in/", location: "Mumbai, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "ICAR", organization_type: "GOV_RESEARCH", domain: "icar.org.in", website: "https://icar.org.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "ICMR", organization_type: "GOV_RESEARCH", domain: "icmr.gov.in", website: "https://icmr.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "IISc Bangalore", aliases: ["Indian Institute of Science"], organization_type: "GOV_RESEARCH", domain: "iisc.ac.in", website: "https://iisc.ac.in/", location: "Bengaluru, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "IASc-INSA-NASI", aliases: ["Indian Academy of Sciences", "Science Academies Summer Research Fellowship"], organization_type: "GOV_RESEARCH", domain: "ias.ac.in", website: "https://webjapps.ias.ac.in/", location: "Bengaluru, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "JNCASR", organization_type: "GOV_RESEARCH", domain: "jncasr.ac.in", website: "https://www.jncasr.ac.in/", location: "Bengaluru, Karnataka", country: "India", region: "India", is_international: 0 },
  { name: "IndiaAI (MeitY)", aliases: ["IndiaAI Fellowship"], organization_type: "GOV_RESEARCH", domain: "indiaai.gov.in", website: "https://fellowship.indiaai.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "AICTE", organization_type: "GOV_RESEARCH", domain: "aicte-india.org", website: "https://internship.aicte-india.org/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "IISER Pune", organization_type: "GOV_RESEARCH", domain: "iiserpune.ac.in", website: "https://www.iiserpune.ac.in/", location: "Pune, Maharashtra", country: "India", region: "India", is_international: 0 },
  { name: "IISER Kolkata", organization_type: "GOV_RESEARCH", domain: "iiserkol.ac.in", website: "https://www.iiserkol.ac.in/", location: "Mohanpur, West Bengal", country: "India", region: "India", is_international: 0 },
  { name: "IISER Bhopal", organization_type: "GOV_RESEARCH", domain: "iiserb.ac.in", website: "https://www.iiserb.ac.in/", location: "Bhopal, Madhya Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "IISER Mohali", organization_type: "GOV_RESEARCH", domain: "iisermohali.ac.in", website: "https://www.iisermohali.ac.in/", location: "Mohali, Punjab", country: "India", region: "India", is_international: 0 },
  { name: "IISER Thiruvananthapuram", organization_type: "GOV_RESEARCH", domain: "iisertvm.ac.in", website: "https://www.iisertvm.ac.in/", location: "Thiruvananthapuram, Kerala", country: "India", region: "India", is_international: 0 },
  { name: "IISER Tirupati", organization_type: "GOV_RESEARCH", domain: "iisertirupati.ac.in", website: "https://www.iisertirupati.ac.in/", location: "Tirupati, Andhra Pradesh", country: "India", region: "India", is_international: 0 },
  { name: "ISI Kolkata", aliases: ["Indian Statistical Institute"], organization_type: "GOV_RESEARCH", domain: "isical.ac.in", website: "https://www.isical.ac.in/", location: "Kolkata, West Bengal", country: "India", region: "India", is_international: 0 },
  { name: "IMSc Chennai", aliases: ["Institute of Mathematical Sciences"], organization_type: "GOV_RESEARCH", domain: "imsc.res.in", website: "https://www.imsc.res.in/", location: "Chennai, Tamil Nadu", country: "India", region: "India", is_international: 0 },
  { name: "NISER Bhubaneswar", organization_type: "GOV_RESEARCH", domain: "niser.ac.in", website: "https://www.niser.ac.in/", location: "Jatni, Odisha", country: "India", region: "India", is_international: 0 },
  { name: "CERT-In", organization_type: "GOV_RESEARCH", domain: "cert-in.org.in", website: "https://www.cert-in.org.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "NIC", aliases: ["National Informatics Centre"], organization_type: "GOV_RESEARCH", domain: "nic.in", website: "https://www.nic.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "NITI Aayog", organization_type: "GOV_RESEARCH", domain: "niti.gov.in", website: "https://www.niti.gov.in/", location: "New Delhi, Delhi", country: "India", region: "India", is_international: 0 },
  { name: "IIEST Shibpur", organization_type: "GOV_RESEARCH", domain: "iiests.ac.in", website: "https://www.iiests.ac.in/", location: "Howrah, West Bengal", country: "India", region: "India", is_international: 0 },

  // ========================
  // Premier International Universities & Institutes
  // ========================
  { name: "CERN", organization_type: "INTL_RESEARCH", domain: "cern.ch", website: "https://home.cern/", location: "Geneva, Switzerland", country: "Switzerland", region: "Europe", is_international: 1 },
  { name: "ETH Zürich", aliases: ["ETH Zurich"], organization_type: "INTL_UNIV", domain: "ethz.ch", website: "https://ethz.ch/", location: "Zurich, Switzerland", country: "Switzerland", region: "Europe", is_international: 1 },
  { name: "EPFL", organization_type: "INTL_UNIV", domain: "epfl.ch", website: "https://www.epfl.ch/", location: "Lausanne, Switzerland", country: "Switzerland", region: "Europe", is_international: 1 },
  { name: "DAAD", organization_type: "INTL_RESEARCH", domain: "daad.de", website: "https://www.daad.de/", location: "Bonn, Germany", country: "Germany", region: "Europe", is_international: 1 },
  { name: "MIT", organization_type: "INTL_UNIV", domain: "mit.edu", website: "https://www.mit.edu/", location: "Cambridge, Massachusetts", country: "United States", region: "North America", is_international: 1 },
  { name: "Stanford University", organization_type: "INTL_UNIV", domain: "stanford.edu", website: "https://www.stanford.edu/", location: "Stanford, California", country: "United States", region: "North America", is_international: 1 },
  { name: "Carnegie Mellon University", aliases: ["CMU"], organization_type: "INTL_UNIV", domain: "cmu.edu", website: "https://www.cmu.edu/", location: "Pittsburgh, Pennsylvania", country: "United States", region: "North America", is_international: 1 },
  { name: "University of Oxford", organization_type: "INTL_UNIV", domain: "ox.ac.uk", website: "https://www.ox.ac.uk/", location: "Oxford, United Kingdom", country: "United Kingdom", region: "Europe", is_international: 1 },
  { name: "University of Cambridge", organization_type: "INTL_UNIV", domain: "cam.ac.uk", website: "https://www.cam.ac.uk/", location: "Cambridge, United Kingdom", country: "United Kingdom", region: "Europe", is_international: 1 },
  { name: "National University of Singapore", aliases: ["NUS"], organization_type: "INTL_UNIV", domain: "nus.edu.sg", website: "https://www.nus.edu.sg/", location: "Singapore", country: "Singapore", region: "Asia", is_international: 1 },
  { name: "Max Planck Institute", organization_type: "INTL_RESEARCH", domain: "mpg.de", website: "https://www.mpg.de/", location: "Munich, Germany", country: "Germany", region: "Europe", is_international: 1 },
  { name: "Microsoft Research", organization_type: "COMPANY", domain: "microsoft.com", website: "https://www.microsoft.com/research/", location: "Redmond & Bengaluru", country: "United States", region: "Worldwide", is_international: 1 },
  { name: "Google Research", organization_type: "COMPANY", domain: "research.google", website: "https://research.google/", location: "Mountain View & Bengaluru", country: "United States", region: "Worldwide", is_international: 1 }
];

function findInstitutionByUrlOrText(url = "", text = "") {
  let hostname = "";
  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {}

  if (hostname) {
    for (const inst of INSTITUTIONS_CATALOG) {
      if (inst.domain && (hostname === inst.domain || hostname.endsWith("." + inst.domain))) {
        return inst;
      }
    }
  }

  const lower = `${url} ${text}`.toLowerCase();
  for (const inst of INSTITUTIONS_CATALOG) {
    const names = [inst.name, ...(inst.aliases || [])];
    for (const n of names) {
      const escaped = n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`\\b${escaped}\\b`, "i");
      if (re.test(lower)) {
        return inst;
      }
    }
  }

  return null;
}

module.exports = {
  INSTITUTIONS_CATALOG,
  findInstitutionByUrlOrText
};
