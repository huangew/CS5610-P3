// OpenAlex field names: https://api.openalex.org/fields?per-page=100&select=id,display_name
// Verified 2026-12-09. These are fields, not individual topic or subfield IDs.
export const researchFields = [
  ["11", "Agricultural and Biological Sciences"],
  ["12", "Arts and Humanities"],
  ["13", "Biochemistry, Genetics and Molecular Biology"],
  ["14", "Business, Management and Accounting"],
  ["15", "Chemical Engineering"],
  ["16", "Chemistry"],
  ["17", "Computer Science"],
  ["18", "Decision Sciences"],
  ["19", "Earth and Planetary Sciences"],
  ["20", "Economics, Econometrics and Finance"],
  ["21", "Energy"],
  ["22", "Engineering"],
  ["23", "Environmental Science"],
  ["24", "Immunology and Microbiology"],
  ["25", "Materials Science"],
  ["26", "Mathematics"],
  ["27", "Medicine"],
  ["28", "Neuroscience"],
  ["29", "Nursing"],
  ["30", "Pharmacology, Toxicology and Pharmaceutics"],
  ["31", "Physics and Astronomy"],
  ["32", "Psychology"],
  ["33", "Social Sciences"],
  ["34", "Veterinary"],
  ["35", "Dentistry"],
  ["36", "Health Professions"],
]
  .map(([id, name]) => ({ id, name }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));
