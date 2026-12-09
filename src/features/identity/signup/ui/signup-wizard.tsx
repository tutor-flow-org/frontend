import { useEffect, useRef, type ComponentType } from "react";
import { progressOf, type Step } from "../model/wizard";
import type { SignupWizardModel } from "./use-signup-wizard";
import { CodeStep } from "./code-step";
import { ContactStep } from "./contact-step";
import { DoneStep } from "./done-step";
import { LoginStep } from "./login-step";
import { ProfileStep } from "./profile-step";
import { ResetCodeStep, ResetContactStep } from "./reset-steps";
import { ProgressBar } from "./progress-bar";
import styles from "./wizard.module.css";

const steps: Record<Step, ComponentType<SignupWizardModel>> = {
  contact: ContactStep,
  code: CodeStep,
  profile: ProfileStep,
  done: DoneStep,
  login: LoginStep,
  resetContact: ResetContactStep,
  resetCode: ResetCodeStep,
};

const focusable = "button:not(:disabled), input, a[href]";

export function SignupWizard(model: SignupWizardModel) {
  const { step, busy } = model.state;
  const stepRef = useRef<HTMLDivElement>(null);
  const shownStep = useRef(step);

  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const container = stepRef.current;
    const target =
      container?.querySelector<HTMLElement>("[data-autofocus]") ??
      container?.querySelector<HTMLElement>(focusable);
    target?.focus();
  }, [step]);

  const StepView = steps[step];
  const progress = progressOf(step);
  return (
    <div className={styles.card} aria-live="polite" aria-busy={busy}>
      {progress !== null && <ProgressBar value={progress} />}
      <div ref={stepRef} className={styles.step}>
        <StepView {...model} />
      </div>
    </div>
  );
}
