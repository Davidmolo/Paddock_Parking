"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { endpoints } from "@/lib/api";
import { text } from "@/constants/text";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { usePortalEmail } from "./portal-email";

type Props = { onFile: boolean };

export function PortalAchAuth({ onFile }: Props) {
  const email = usePortalEmail();
  const queryClient = useQueryClient();
  const [agreed, setAgreed] = useState(false);
  const sign = useMutation({
    mutationFn: () => endpoints.portalAchAuth({ email, agreed }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["portal-home", email] });
    },
  });

  if (onFile) {
    return (
      <Card interactive={false}>
        <CardBody>
          <p className="text-sm font-semibold text-[var(--ink)]">{text.portal.achAuthOnFile}</p>
        </CardBody>
      </Card>
    );
  }

  return (
    <Card interactive={false}>
      <CardHeader>
        <h2 className="text-base font-semibold text-[var(--ink)]">{text.portal.achAuthTitle}</h2>
        <p className="text-sm text-[var(--muted)]">{text.portal.achAuthHint}</p>
      </CardHeader>
      <CardBody className="space-y-3">
        <label className="flex items-start gap-2 text-sm text-[var(--ink)]">
          <input
            type="checkbox"
            className="mt-1 h-4 w-4"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
          />
          {text.portal.achAuthAgree}
        </label>
        <Button disabled={!agreed || sign.isPending} onClick={() => sign.mutate()}>
          {sign.isPending ? text.portal.pleaseWait : text.portal.achAuthSign}
        </Button>
      </CardBody>
    </Card>
  );
}