/**
 * Resume templates: four single-column ATS-safe layouts and two visual ones.
 * No template shows a photo by default; the visual ones allow an optional photo.
 */
export const RESUME_TEMPLATES = [
  { id: "classic", name: "Professional", description: "Clean single column with accent headings. Safe for every ATS.", columns: 1, headshot: false, graphics: "None", font: "Arial", align: "left" },
  { id: "modern-clean", name: "Modern Clean", description: "Contemporary spacing with a fine accent rule under each heading.", columns: 1, headshot: false, graphics: "Simple", font: "Arial", align: "left" },
  { id: "classic-serif", name: "Classic Serif", description: "Formal serif typography with a centred header.", columns: 1, headshot: false, graphics: "None", font: "Georgia", align: "center" },
  { id: "compact", name: "Compact", description: "Tighter spacing to fit a full fresher resume on one page.", columns: 1, headshot: false, graphics: "None", font: "Arial", align: "left" },
  { id: "sidebar", name: "Sidebar", description: "Two columns with skills and education in a side rail. Some ATS read columns out of order.", columns: 2, headshot: false, graphics: "Simple", font: "Arial", align: "left", photoOptional: true },
  { id: "banner", name: "Colour Banner", description: "A bold colour band behind your name. Best for portfolios and email, not ATS portals.", columns: 1, headshot: false, graphics: "Decorative", font: "Arial", align: "left", photoOptional: true },
];

export const DEFAULT_TEMPLATE = "classic";

/** Old template ids (from the 23-template picker) mapped to the closest remaining one. */
const LEGACY_TEMPLATES = {
  "academic-cv": "classic-serif", elegant: "classic-serif", editorial: "classic-serif", framed: "classic-serif", stacked: "classic-serif",
  modern: "modern-clean", clean: "modern-clean", topline: "modern-clean", technical: "modern-clean", timeline: "modern-clean",
  minimal: "classic", monochrome: "classic", executive: "classic", bold: "classic", infographic: "classic",
  split: "sidebar", portfolio: "sidebar",
};

export function resolveTemplateId(id) {
  if (RESUME_TEMPLATES.some((template) => template.id === id)) return id;
  return LEGACY_TEMPLATES[id] || DEFAULT_TEMPLATE;
}

export function getTemplate(id) {
  const resolved = resolveTemplateId(id);
  return RESUME_TEMPLATES.find((template) => template.id === resolved);
}

export const TEMPLATE_COLORS = [
  { name: "Rust", hex: "#A8401A" },
  { name: "Charcoal", hex: "#323940" },
  { name: "Navy", hex: "#164A8A" },
  { name: "Teal", hex: "#00788A" },
  { name: "Green", hex: "#25816E" },
  { name: "Maroon", hex: "#8E2C3A" },
];

export function normalizeHexColor(color, fallback = TEMPLATE_COLORS[0].hex) {
  return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color.trim()) ? color.trim().toUpperCase() : fallback;
}

/** Sections that go in the side rail of the Sidebar template. */
export const RAIL_SECTIONS = new Set(["skills", "education", "certifications", "languages", "training"]);
