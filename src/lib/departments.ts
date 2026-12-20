export const DEPARTMENT_NAMES: Record<string, string> = {
  AAS: "Asian American Studies",
  AFR: "Africana Studies",
  AMST: "American Studies",
  ANSO: "Anthropology & Sociology",
  ANTH: "Anthropology",
  ARAB: "Arabic Studies",
  ARTH: "Art History",
  ARTS: "Studio Art",
  ASIA: "Asian Studies",
  ASTR: "Astronomy",
  BIMO: "Biochemistry and Molecular Biology",
  BIOL: "Biology",
  CAOS: "Coastal and Ocean Studies",
  CCE: "'68 Center for Career Exploration",
  CHEM: "Chemistry",
  CHIN: "Chinese",
  CLAS: "Classics",
  CLGR: "Greek",
  CLIA: "Community Learning in Action",
  CLLA: "Latin",
  CMAJ: "Contract Major",
  COGS: "Cognitive Science",
  COMP: "Comparative Literature",
  CSCI: "Computer Science",
  DANC: "Dance",
  ECON: "Economics",
  ENGL: "English",
  ENVI: "Environmental Studies",
  GBST: "Global Studies",
  GEOS: "Geosciences",
  GERM: "German",
  HIST: "History",
  INTR: "Interdisciplinary Studies",
  JAPN: "Japanese",
  JWST: "Jewish Studies",
  LATS: "Latina/o Studies",
  LEAD: "Leadership Studies",
  MATH: "Mathematics",
  MUS: "Music",
  NSCI: "Neuroscience",
  PHIL: "Philosophy",
  PHLH: "Public Health",
  PHYS: "Physics",
  POEC: "Political Economy",
  PSCI: "Political Science",
  PSYC: "Psychology",
  REL: "Religion",
  RLFR: "French",
  RLSP: "Spanish",
  RUSS: "Russian",
  SILP: "Self-Instructional Languages",
  SOC: "Sociology",
  STAT: "Statistics",
  STS: "Science and Technology Studies",
  THEA: "Theatre",
  WGSS: "Women's, Gender and Sexuality Studies",
  WSP: "Winter Study Program",
};

export function departmentName(prefix: string): string {
  return DEPARTMENT_NAMES[prefix] ?? prefix;
}

export function departmentMatches(prefix: string, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return true;
  }
  return prefix.toLowerCase().includes(needle) || departmentName(prefix).toLowerCase().includes(needle);
}
