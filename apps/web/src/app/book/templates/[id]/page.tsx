/** TEMP: David design preview — remove this route tree after `/book` is rebuilt. */
import type { ReactElement } from "react";
import { notFound } from "next/navigation";
import { FleetTrustTemplate } from "@/components/site/templates/fleet-trust-template";
import { SecureYardTemplate } from "@/components/site/templates/secure-yard-template";
import { IndustrialPremiumTemplate } from "@/components/site/templates/industrial-premium-template";
import { templateMeta, type TemplateId } from "@/components/site/templates/types";

type Props = { params: Promise<{ id: string }> };

const VIEWS: Record<TemplateId, () => ReactElement> = {
  "fleet-trust": () => <FleetTrustTemplate />,
  "secure-yard": () => <SecureYardTemplate />,
  "industrial-premium": () => <IndustrialPremiumTemplate />,
};

export default async function TemplatePreviewPage({ params }: Props) {
  const { id } = await params;
  if (!templateMeta(id)) notFound();
  const View = VIEWS[id as TemplateId];
  return <View />;
}