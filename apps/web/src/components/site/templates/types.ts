export const TEMPLATE_OPTIONS = [
  {
    id: "fleet-trust",
    reference: "goxxii.com",
    referenceUrl: "http://goxxii.com/",
  },
  {
    id: "secure-yard",
    reference: "paddockparking.com",
    referenceUrl: "http://paddockparking.com/",
  },
  {
    id: "industrial-premium",
    reference: "cttruckshop.com",
    referenceUrl: "https://cttruckshop.com/",
  },
] as const;

export type TemplateId = (typeof TEMPLATE_OPTIONS)[number]["id"];

/** TEMP: public David review — delete with `apps/web/src/app/david-templates/`. */
export const DAVID_TEMPLATES_BASE = "/david-templates";

export function templatePath(id: TemplateId) {
  return `${DAVID_TEMPLATES_BASE}/${id}`;
}

export function templateMeta(id: string) {
  return TEMPLATE_OPTIONS.find((row) => row.id === id);
}