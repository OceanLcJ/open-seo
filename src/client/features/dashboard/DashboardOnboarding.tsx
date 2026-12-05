import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Accordion } from "@base-ui/react/accordion";
import { Collapsible } from "@base-ui/react/collapsible";
import {
  CheckIcon,
  CaretDownIcon,
  CaretRightIcon,
  ArrowCounterClockwiseIcon,
} from "@phosphor-icons/react";
import { usesBetterAuthClient } from "@/lib/auth-mode";
import { t, translateSourceCopy, useLocale } from "@/client/i18n/locale";
import { captureClientEvent } from "@/client/lib/posthog";
import { setDashboardStepDismissed } from "@/serverFunctions/dashboard";
import type { DashboardActivation } from "@/server/features/dashboard/services/DashboardService";
import type { DashboardSetupStep } from "@/types/schemas/dashboard";
import { getStepStatus, getVisibleSteps } from "./dashboardSteps";
import { DashboardSetupAction } from "./DashboardSetupAction";

/**
 * What to do next: the setup steps still open, each with its action inline.
 * Skipped steps wait under "saved for later"; the panel leaves once nothing
 * is left to do.
 */
export function DashboardOnboarding({
  projectId,
  activation,
}: {
  projectId: string;
  activation: DashboardActivation;
}) {
  const queryClient = useQueryClient();
  useLocale();
  const [selected, setSelected] = useState<DashboardSetupStep | null>(null);
  const dismiss = useMutation({
    mutationFn: ({
      step,
      dismissed,
    }: {
      step: DashboardSetupStep;
      dismissed: boolean;
    }) => setDashboardStepDismissed({ data: { projectId, step, dismissed } }),
    onSuccess: async (_, { step, dismissed }) => {
      await queryClient.invalidateQueries({
        queryKey: ["dashboardActivation", projectId],
      });
      setSelected(dismissed ? null : step);
      captureClientEvent("dashboard:setup_step_defer", { step, dismissed });
    },
  });
  const steps = getVisibleSteps(activation, usesBetterAuthClient());
  const status = (id: DashboardSetupStep) => getStepStatus(activation, id);
  const remaining = steps.filter((step) => status(step.id) === "todo");
  const completed = steps.filter((step) => status(step.id) === "done");
  const deferred = steps.filter((step) => status(step.id) === "skipped");

  if (remaining.length === 0 && deferred.length === 0) return null;

  return (
    <section
      aria-label="Onboarding checklist"
      className="o-panel o-thick o-cast o-dash-steps"
    >
      <header className="o-dash-steps-head">
        <div>
          <h2 className="o-panel-title">Get started</h2>
          <p>
            Research competitors and keywords, audit your site, and connect your
            tools.
          </p>
        </div>
        <div className="o-dash-progress-sum">
          <span className="o-tnum">
            {t("onboarding.progress", {
              done: completed.length,
              total: steps.length,
            })}
          </span>
          <span className="o-dash-pips" aria-hidden>
            {steps.map((step, index) => (
              <i
                key={step.id}
                data-state={index < completed.length ? "done" : undefined}
              />
            ))}
          </span>
        </div>
      </header>
      <Accordion.Root
        className="o-dash-step-list"
        value={selected ? [selected] : []}
        onValueChange={(value) => {
          const next = remaining.find((step) => step.id === value[0])?.id;
          setSelected(next ?? null);
          if (next)
            captureClientEvent("dashboard:next_move_click", { step: next });
        }}
      >
        {remaining.map((item) => {
          const Icon = item.icon;
          return (
            <Accordion.Item
              key={item.id}
              value={item.id}
              className="o-dash-step"
            >
              <Accordion.Header className="o-dash-step-h">
                <Accordion.Trigger className="o-dash-step-trigger">
                  <span className="o-dash-step-ic">
                    <Icon aria-hidden />
                  </span>
                  <span className="o-dash-step-text">
                    <b>{translateSourceCopy(item.label)}</b>
                    <small>{translateSourceCopy(item.detail)}</small>
                  </span>
                  <CaretDownIcon className="o-chev" aria-hidden />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel className="o-dash-step-panel">
                <div className="o-dash-step-body">
                  <DashboardSetupAction
                    step={item.id}
                    projectId={projectId}
                    domain={activation.domain}
                    onComplete={() => setSelected(null)}
                  />
                  <div className="o-dash-step-foot">
                    <button
                      type="button"
                      className="o-btn o-btn-quiet o-sm"
                      disabled={dismiss.isPending}
                      onClick={() =>
                        dismiss.mutate({ step: item.id, dismissed: true })
                      }
                    >
                      {translateSourceCopy(item.skipLabel)}
                    </button>
                  </div>
                </div>
              </Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion.Root>
      {deferred.length > 0 || completed.length > 0 ? (
        <div className="o-dash-step-more">
          {deferred.length > 0 ? (
            <Collapsible.Root className="o-dash-disclose">
              <Collapsible.Trigger className="o-dash-disclose-t">
                <CaretRightIcon className="o-chev" aria-hidden />
                {t("onboarding.savedForLater", { count: deferred.length })}
              </Collapsible.Trigger>
              <Collapsible.Panel>
                <ul className="o-dash-later">
                  {deferred.map((item) => (
                    <li key={item.id}>
                      <span>{translateSourceCopy(item.label)}</span>
                      <button
                        type="button"
                        className="o-btn o-btn-quiet o-sm"
                        aria-label={`Restore ${translateSourceCopy(item.label)}`}
                        disabled={dismiss.isPending}
                        onClick={() =>
                          dismiss.mutate({ step: item.id, dismissed: false })
                        }
                      >
                        <ArrowCounterClockwiseIcon aria-hidden />
                        Restore
                      </button>
                    </li>
                  ))}
                </ul>
              </Collapsible.Panel>
            </Collapsible.Root>
          ) : null}
          {completed.length > 0 ? (
            <Collapsible.Root className="o-dash-disclose">
              <Collapsible.Trigger className="o-dash-disclose-t">
                <CaretRightIcon className="o-chev" aria-hidden />
                {t("onboarding.completed", { count: completed.length })}
              </Collapsible.Trigger>
              <Collapsible.Panel>
                <ul className="o-dash-done">
                  {completed.map((item) => (
                    <li key={item.id}>
                      <CheckIcon aria-hidden />
                      {translateSourceCopy(item.label)}
                    </li>
                  ))}
                </ul>
              </Collapsible.Panel>
            </Collapsible.Root>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
