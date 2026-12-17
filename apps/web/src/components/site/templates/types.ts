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

export function templateMeta(id: string) {
  return TEMPLATE_OPTIONS.find((row) => row.id === id);
}