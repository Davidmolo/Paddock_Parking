export const TEMPLATE_OPTIONS = [
  {
    id: "fleet-trust",
    path: "/book/templates/fleet-trust",
    reference: "goxxii.com",
    referenceUrl: "http://goxxii.com/",
  },
  {
    id: "secure-yard",
    path: "/book/templates/secure-yard",
    reference: "paddockparking.com",
    referenceUrl: "http://paddockparking.com/",
  },
  {
    id: "industrial-premium",
    path: "/book/templates/industrial-premium",
    reference: "cttruckshop.com",
    referenceUrl: "https://cttruckshop.com/",
  },
] as const;

export type TemplateId = (typeof TEMPLATE_OPTIONS)[number]["id"];

/** TEMP: public David review — delete with `apps/web/src/app/david-templates/`. */
export const DAVID_TEMPLATES_BASE = "/david-templates";

export function templateRouteBase(pathname: string) {
  return pathname.startsWith(DAVID_TEMPLATES_BASE) ? DAVID_TEMPLATES_BASE : "/book/templates";
}

export function templatePath(id: TemplateId, base: string) {
  return `${base}/${id}`;
}

export function templateMeta(id: string) {
  return TEMPLATE_OPTIONS.find((row) => row.id === id);
}