"use client";

import { FlaskConical, RefreshCw } from "lucide-react";
import { useState, useTransition } from "react";
import { refreshOrderTracking, simulateTrackingStep, type ActionState } from "@/app/admin/commandes/[id]/actions";
import FormFeedback from "@/components/admin/FormFeedback";
import { Button } from "@/components/admin/ui/button";

/** Boutons du suivi transporteur : actualiser chez EasyPost, et en mode test, faire avancer le colis. */
export default function TrackingActions({
  orderId,
  canRefresh,
  testMode,
  delivered,
  started,
}: {
  orderId: string;
  canRefresh: boolean;
  testMode: boolean;
  delivered: boolean;
  started: boolean;
}) {
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {canRefresh && (
          <Button variant="outline" size="sm" disabled={pending} onClick={() => start(async () => setState(await refreshOrderTracking(orderId)))}>
            <RefreshCw className={pending ? "animate-spin" : undefined} /> Actualiser
          </Button>
        )}
        {testMode && (
          <Button size="sm" disabled={pending || delivered} onClick={() => start(async () => setState(await simulateTrackingStep(orderId)))}>
            <FlaskConical /> {started ? "Étape suivante (test)" : "Simuler l'envoi (test)"}
          </Button>
        )}
      </div>
      <FormFeedback state={state} />
    </div>
  );
}
