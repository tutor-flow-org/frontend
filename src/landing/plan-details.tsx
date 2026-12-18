import { X } from "lucide-react";
import { useRef } from "react";
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/shared/ui/kit/dialog";
import { landingRedesign as text } from "../content/landing-redesign.ru";
import styles from "./plan-modal.module.css";

export const pricingAssets = "/landing/assets/pricing";
const { pricing } = text;

type Props = {
  plan: (typeof pricing.plans)[number];
  onSignup: () => void;
};

export function PlanDetails({ plan, onSignup }: Props) {
  const signupRequested = useRef(false);
  const orbit = plan.id === "pro" ? "orbit-pro" : "orbit";

  return (
    <DialogContent
      data-landing-theme="true"
      data-plan-variant={plan.id}
      className={styles.modal}
      showCloseButton={false}
      onCloseAutoFocus={(event) => {
        if (!signupRequested.current) return;
        event.preventDefault();
        signupRequested.current = false;
        onSignup();
      }}
    >
      <div className={styles.scroll} role="region" aria-label="Условия тарифа">
        <DialogClose className={styles.close} aria-label={text.close}>
          <X size={20} aria-hidden="true" />
        </DialogClose>
        <header className={styles.head}>
          <DialogTitle>
            Тариф <span>«{plan.name}»</span>
          </DialogTitle>
          <DialogDescription>{plan.description}</DialogDescription>
          <div className={styles.art} aria-hidden="true">
            <img className={styles.tile} src={`${pricingAssets}/glass/${plan.art}.svg`} alt="" />
            <img className={styles.orbit} src={`${pricingAssets}/decor/${orbit}.svg`} alt="" />
            <img className={styles.rays} src={`${pricingAssets}/decor/rays.svg`} alt="" />
          </div>
        </header>
        <dl className={styles.compare}>
          <div>
            <dt>{pricing.monthly}</dt>
            <dd>
              {plan.prices.monthly.amount} <small>{plan.period}</small>
            </dd>
          </div>
          <div>
            <dt>
              {pricing.annualLabel} <b>{pricing.annualDiscount}</b>
            </dt>
            <dd>
              {plan.prices.yearly.amount} <small>{plan.period}</small>
            </dd>
          </div>
        </dl>
        <div className={styles.features}>
          <h3>{pricing.included}</h3>
          <span>{pricing.availability}</span>
        </div>
        <ul>
          {plan.points.map(({ icon, label }) => (
            <li key={icon}>
              <img src={`${pricingAssets}/icons/${icon}.svg`} width="76" height="62" alt="" />
              {label}
            </li>
          ))}
        </ul>
        <DialogClose
          className={styles.action}
          onClick={() => {
            signupRequested.current = true;
          }}
        >
          {pricing.create}
        </DialogClose>
        <p className={styles.note}>
          {plan.badge ? (
            <>
              <strong>{plan.badge}</strong> {pricing.noCard}
            </>
          ) : (
            pricing.noPayment
          )}
        </p>
      </div>
    </DialogContent>
  );
}
