import "@fontsource-variable/nunito-sans/wght.css";
import {
  ArrowRight,
  CalendarDays,
  Check,
  GraduationCap,
  Heart,
  Info,
  Menu,
  ShieldCheck,
  Sparkles,
  UserRoundPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/kit/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/kit/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/kit/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/shared/ui/kit/toggle-group";
import { env } from "../config/env";
import { routes } from "../config/routes";
import { landing } from "../content/landing.ru";
import { landingRedesign as text } from "../content/landing-redesign.ru";
import {
  FINAL_CTA_ID,
  HERO_CTA_ID,
  SIGNUP_SECTION_ID,
} from "../features/identity/signup/ui/signup-start";
import { SignupWizard } from "../features/identity/signup/ui/signup-wizard";
import wizardStyles from "../features/identity/signup/ui/wizard.module.css";
import type { SignupWizardModel } from "../features/identity/signup/ui/use-signup-wizard";
import { RoleChooser } from "../sections/role-chooser";
import { FaqQuestion } from "./faq-question";
import { HeroIllustration } from "./hero-illustration";
import { StartPlanDetails } from "./start-plan-details";
import { ProPlanDetails } from "./pro-plan-details";
import { track, type CtaPlace } from "../shared/analytics/track";
import styles from "./landing-page.module.css";
import pricingStyles from "./pricing-block.module.css";
import featureStyles from "./feature-scroll.module.css";
import aiSectionStyles from "./ai-assistant-section.module.css";
import heroStyles from "./hero-about.module.css";
import reviewStyles from "./reviews-final.module.css";
import registrationStyles from "./registration-block.module.css";
import faqStyles from "./faq-footer-block.module.css";
import scheduleStyles from "./schedule-modal.module.css";
import tasksStyles from "./tasks-modal.module.css";
import financeStyles from "./finance-modal.module.css";
import aiStyles from "./ai-modal.module.css";
import refinedPricingStyles from "./pricing-refined.module.css";
import demoStyles from "./demo-refined.module.css";
import startModalStyles from "./start-plan-modal.module.css";
import proModalStyles from "./pro-plan-modal.module.css";
type Props = {
  signup: SignupWizardModel;
  onLogin: () => void;
  onSignup: () => void;
};
type SignupAction = Pick<Props, "onSignup">;
const REVIEW_SCROLL_PX_PER_SECOND = 18;
const REVIEW_GROUP_COPIES = 4;
const hasDemo = env.demo || env.apiPreview || Boolean(env.demoUrl);
const demoHref = (path = routes.teacherCabinet as string) =>
  env.apiPreview ? path : (env.demoUrl ?? path);
const introAsset = (name: string) => `/landing/assets/hero-about/${name}`;
const refinedHeroAsset = (name: string) => `/landing/assets/hero-refined/${name}.webp`;
const featureArt = {
  schedule: { file: "calendar", object: "calendar", width: 384, height: 352 },
  tasks: { file: "assignments", object: "checklist", width: 384, height: 351 },
  finance: { file: "finance", object: "wallet", width: 384, height: 304 },
} as const;
const featureModalStyles = {
  schedule: scheduleStyles.modal,
  tasks: tasksStyles.modal,
  finance: financeStyles.modal,
} as const;
function SignupButton({
  onSignup,
  children = text.create,
  place = "hero",
  className = "",
  id,
}: SignupAction & {
  children?: ReactNode;
  place?: CtaPlace;
  className?: string;
  id?: string;
}) {
  return (
    <button
      type="button"
      id={id}
      className={`${styles.button} ${styles.primary} ${className}`}
      onClick={() => {
        track("cta_click", {
          place,
        });
        onSignup();
      }}
    >
      {children}
    </button>
  );
}
function Brand() {
  return (
    <a className={faqStyles.logo} href={routes.home} aria-label={landing.header.publicHomeLabel}>
      <img
        src="/landing/assets/brand/tutor-logo.svg"
        width="1724"
        height="390"
        alt="ТЬЮТОР"
        loading="lazy"
        decoding="async"
      />
    </a>
  );
}
function Header({ onLogin, onSignup }: Omit<Props, "signup">) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className={heroStyles.header}>
      <a href={routes.home} className={heroStyles.logo} aria-label={landing.header.publicHomeLabel}>
        <img src={introAsset("logo.webp")} width="324" height="87" alt="Тьютор" decoding="async" />
      </a>
      <nav className={heroStyles.nav} aria-label={text.navLabel}>
        {text.nav.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>
      <div className={heroStyles.headerActions}>
        <button
          className={`${heroStyles.action} ${heroStyles.outline} ${heroStyles.login}`}
          type="button"
          onClick={onLogin}
        >
          {text.login}
        </button>
        <SignupButton
          onSignup={onSignup}
          className={`${heroStyles.action} ${heroStyles.filled} ${heroStyles.headerSignup}`}
        />
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={heroStyles.menuTrigger}
              aria-label={menuOpen ? text.closeMenu : text.menu}
            >
              {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            sideOffset={12}
            className={styles.mobileMenu}
            data-landing-theme="true"
          >
            <nav aria-label={text.navLabel}>
              {text.nav.map((item) => (
                <a key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
                  {item.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onLogin();
                }}
              >
                {text.login}
              </button>
            </nav>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
function Rays({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 90 75"
      className={`${styles.rays} ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m13 54 23 5M34 25l16 17M67 10l4 25"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
      />
    </svg>
  );
}
function Hero({ onSignup }: SignupAction) {
  return (
    <div className={heroStyles.intro}>
      <section className={heroStyles.hero} aria-labelledby="hero-title">
        <div className={heroStyles.copy}>
          <h1 id="hero-title" className={heroStyles.title}>
            {text.hero.lines.map((line, index) => (
              <span key={line} className={index === 2 ? heroStyles.gradient : undefined}>
                {line}
                {index === 0 && (
                  <img
                    className={heroStyles.titleRays}
                    src={introAsset("accent-rays.svg")}
                    width="76"
                    height="74"
                    alt=""
                    aria-hidden="true"
                  />
                )}
                {index === 2 && (
                  <img
                    className={heroStyles.underline}
                    src={introAsset("accent-underline.svg")}
                    width="460"
                    height="34"
                    alt=""
                    aria-hidden="true"
                  />
                )}
              </span>
            ))}
          </h1>
          <div className={heroStyles.actions} id={HERO_CTA_ID}>
            <SignupButton
              onSignup={onSignup}
              className={`${heroStyles.action} ${heroStyles.filled}`}
            >
              {text.hero.cta}
            </SignupButton>
            <a
              className={`${heroStyles.action} ${heroStyles.outline}`}
              href={hasDemo ? demoHref() : "#demo"}
            >
              {text.hero.demo}
            </a>
          </div>
        </div>
        <div className={heroStyles.visual}>
          <HeroIllustration />
        </div>
        <img
          className={heroStyles.frontWave}
          src={introAsset("front-wave.svg")}
          width="1538"
          height="450"
          alt=""
          aria-hidden="true"
        />
      </section>
      <section className={heroStyles.about} aria-labelledby="about-title">
        <img
          className={heroStyles.aboutRays}
          src={introAsset("accent-rays.svg")}
          width="76"
          height="74"
          alt=""
          aria-hidden="true"
        />
        <h2 id="about-title" className={heroStyles.aboutTitle}>
          {text.about.lines.map((line, index) => (
            <span key={line} className={index === 1 ? heroStyles.gradient : undefined}>
              {line}
            </span>
          ))}
        </h2>
        <p>{text.about.description}</p>
      </section>
    </div>
  );
}

function Features({ onSignup }: SignupAction) {
  return (
    <section id="features" className={featureStyles.section} aria-label={text.featureLabel}>
      {text.features.map((feature) => (
        <Dialog key={feature.id}>
          <article
            className={featureStyles.block}
            data-feature={feature.id}
            aria-labelledby={`feature-${feature.id}-title`}
          >
            <div className={featureStyles.copy}>
              <span className={featureStyles.accent} aria-hidden="true" />
              <h2 id={`feature-${feature.id}-title`} className={featureStyles.title}>
                {feature.lines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </h2>
              <p className={featureStyles.description}>{feature.description}</p>
              <ul className={featureStyles.points}>
                {feature.points.map((point) => (
                  <li key={point}>
                    <span className={featureStyles.check}>
                      <Check aria-hidden="true" />
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className={featureStyles.details}
                  aria-label={`${text.openDetails}: ${feature.title}`}
                >
                  {text.openDetails}
                  <ArrowRight aria-hidden="true" />
                </button>
              </DialogTrigger>
            </div>
            <div className={featureStyles.visual}>
              <svg
                className={featureStyles.orbit}
                viewBox="0 0 760 470"
                fill="none"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M-85 407C100 557 204 281 398 237S666 298 851 48" />
              </svg>
              <div className={featureStyles.glass} aria-hidden="true" />
              <figure className={featureStyles.screen}>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className={featureStyles.preview}
                    aria-label={`Рассмотреть: ${feature.title}`}
                  >
                    <img
                      src={feature.image}
                      width="1658"
                      height="949"
                      alt={feature.imageAlt}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                </DialogTrigger>
              </figure>
              <img
                className={featureStyles.object}
                src={`/landing/assets/feature-scroll/${featureArt[feature.id].object}.webp`}
                width="640"
                height="640"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
              />
              <Rays className={featureStyles.rays} />
            </div>
          </article>
          <DialogContent
            data-landing-theme="true"
            className={`${styles.detail} ${featureModalStyles[feature.id]}`}
            showCloseButton={false}
          >
            {feature.id === "schedule" && (
              <>
                <div className={scheduleStyles.decor} aria-hidden="true">
                  <img
                    className={scheduleStyles.topWave}
                    src="/landing/assets/schedule-modal/decor-top.svg"
                    width="360"
                    height="200"
                    alt=""
                  />
                  <img
                    className={scheduleStyles.bottomWave}
                    src="/landing/assets/schedule-modal/decor-bottom.svg"
                    width="400"
                    height="160"
                    alt=""
                  />
                  <img
                    className={scheduleStyles.diamond}
                    src="/landing/assets/schedule-modal/diamond.svg"
                    width="80"
                    height="80"
                    alt=""
                  />
                  <img
                    className={scheduleStyles.rays}
                    src="/landing/assets/schedule-modal/rays.svg"
                    width="64"
                    height="58"
                    alt=""
                  />
                  <img
                    className={scheduleStyles.stars}
                    src={refinedHeroAsset("ai-stars")}
                    width="384"
                    height="351"
                    alt=""
                    decoding="async"
                  />
                </div>
                <div className={scheduleStyles.closeRow}>
                  <DialogClose className={scheduleStyles.close} aria-label={text.close}>
                    <X aria-hidden="true" />
                  </DialogClose>
                </div>
              </>
            )}
            {feature.id === "tasks" && (
              <>
                <div className={tasksStyles.decor} aria-hidden="true">
                  <svg
                    className={tasksStyles.wave}
                    viewBox="0 0 800 200"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M0 0H800V175C643 50 539 29 397 99S143 195 0 149Z"
                      fill="currentColor"
                    />
                  </svg>
                  <img
                    className={tasksStyles.diamond}
                    src="/landing/assets/tasks-modal/diamond.svg"
                    width="80"
                    height="80"
                    alt=""
                  />
                  <img
                    className={tasksStyles.swoosh}
                    src="/landing/assets/tasks-modal/swoosh.svg"
                    width="180"
                    height="80"
                    alt=""
                  />
                  <img
                    className={tasksStyles.rays}
                    src="/landing/assets/tasks-modal/rays.svg"
                    width="88"
                    height="56"
                    alt=""
                  />
                </div>
                <div className={tasksStyles.closeRow}>
                  <DialogClose className={tasksStyles.close} aria-label={text.close}>
                    <X aria-hidden="true" />
                  </DialogClose>
                </div>
              </>
            )}
            {feature.id === "finance" && (
              <>
                <div className={financeStyles.decor} aria-hidden="true">
                  <img
                    className={financeStyles.topWave}
                    src="/landing/assets/finance-modal/decor-top.svg"
                    width="300"
                    height="180"
                    alt=""
                  />
                  <img
                    className={financeStyles.bottomWave}
                    src="/landing/assets/finance-modal/decor-bottom.svg"
                    width="420"
                    height="150"
                    alt=""
                  />
                  <img
                    className={financeStyles.diamond}
                    src="/landing/assets/finance-modal/diamond.svg"
                    width="80"
                    height="80"
                    alt=""
                  />
                  <img
                    className={financeStyles.rays}
                    src="/landing/assets/finance-modal/rays.svg"
                    width="42"
                    height="46"
                    alt=""
                  />
                  <img
                    className={financeStyles.stars}
                    src={refinedHeroAsset("ai-stars")}
                    width="384"
                    height="351"
                    alt=""
                    decoding="async"
                  />
                </div>
                <div className={financeStyles.closeRow}>
                  <DialogClose className={financeStyles.close} aria-label={text.close}>
                    <X aria-hidden="true" />
                  </DialogClose>
                </div>
              </>
            )}
            <div className={styles.detailIcon}>
              <img
                src={refinedHeroAsset(featureArt[feature.id].file)}
                alt=""
                width={featureArt[feature.id].width}
                height={featureArt[feature.id].height}
              />
            </div>
            <DialogTitle className={styles.dialogTitle}>{feature.title}</DialogTitle>
            <DialogDescription className={styles.dialogDescription}>
              {feature.description}
            </DialogDescription>
            <Points items={feature.points} />
            <figure className={styles.productShot}>
              <img
                src={feature.image}
                width="1658"
                height="949"
                alt={feature.imageAlt}
                loading="lazy"
                decoding="async"
              />
            </figure>
            <p className={styles.notice}>
              {feature.id === "tasks" && <Info aria-hidden="true" />}
              {feature.note}
            </p>
            <DemoAction href={feature.href} onSignup={onSignup}>
              {text.demoAction}
              <ArrowRight aria-hidden="true" />
            </DemoAction>
          </DialogContent>
        </Dialog>
      ))}
    </section>
  );
}

/** Без публичного демо предлагаем существующую регистрацию, не обещая гостевой вход. */
function DemoAction({
  href,
  onSignup,
  children,
}: SignupAction & {
  href: string;
  children: ReactNode;
}) {
  return hasDemo ? (
    <a className={`${styles.button} ${styles.primary}`} href={demoHref(href)}>
      {children}
    </a>
  ) : (
    <DialogClose asChild>
      <button
        type="button"
        className={`${styles.button} ${styles.primary}`}
        onClick={() => requestAnimationFrame(onSignup)}
      >
        {text.create}
      </button>
    </DialogClose>
  );
}
function Points({ items }: { items: readonly string[] }) {
  return (
    <ul className={styles.points}>
      {items.map((point) => (
        <li key={point}>
          <Check aria-hidden="true" />
          {point}
        </li>
      ))}
    </ul>
  );
}
function AiAssistant({ onSignup }: SignupAction) {
  const detailTrigger = useRef<HTMLButtonElement | null>(null);
  return (
    <section id="ai" className={aiSectionStyles.section} aria-labelledby="ai-title">
      <Dialog>
        <div className={aiSectionStyles.hero}>
          <div className={aiSectionStyles.copy}>
            <img
              className={aiSectionStyles.headingObject}
              src="/landing/assets/ai-section/stars.webp"
              width="800"
              height="800"
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
            />
            <h2 id="ai-title" className={aiSectionStyles.title}>
              {text.ai.titleLines.map((line, index) => (
                <span key={line} className={index === 1 ? aiSectionStyles.brandLine : undefined}>
                  {line}
                </span>
              ))}
            </h2>
            <p className={aiSectionStyles.description}>{text.ai.description}</p>
          </div>
          <div className={aiSectionStyles.scene} aria-hidden="true">
            <div className={aiSectionStyles.tileBack} />
            <img
              className={aiSectionStyles.starObject}
              src="/landing/assets/ai-section/stars.webp"
              width="800"
              height="800"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <svg className={aiSectionStyles.orbit} viewBox="0 0 540 380" fill="none">
              <ellipse cx="270" cy="190" rx="264" ry="65" transform="rotate(-23 270 190)" />
            </svg>
            <span className={`${aiSectionStyles.floatingTag} ${aiSectionStyles.generateTag}`}>
              <Sparkles />
              {text.ai.highlights[0]}
            </span>
            <span className={`${aiSectionStyles.floatingTag} ${aiSectionStyles.reviewTag}`}>
              <ShieldCheck />
              {text.ai.highlights[1]}
            </span>
            <span className={`${aiSectionStyles.floatingTag} ${aiSectionStyles.draftTag}`}>
              <Check />
              {text.ai.highlights[2]}
            </span>
            <Rays className={aiSectionStyles.sceneRays} />
          </div>
        </div>
        <ul className={aiSectionStyles.benefits}>
          {[...text.ai.points, text.ai.trust].map((point) => (
            <li key={point}>
              <span className={aiSectionStyles.check}>
                <Check aria-hidden="true" />
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
        <div className={aiSectionStyles.showcase}>
          <div className={aiSectionStyles.screenBack} aria-hidden="true" />
          <figure className={aiSectionStyles.screen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className={aiSectionStyles.preview}
                aria-label={`Рассмотреть: ${text.ai.title}`}
                onClick={(event) => (detailTrigger.current = event.currentTarget)}
              >
                <img
                  src="/landing/previews/tasks.png"
                  width="1658"
                  height="949"
                  alt="ИИ-помощник TutorFlow и черновик учебной работы на тестовых данных"
                  loading="lazy"
                  decoding="async"
                />
              </button>
            </DialogTrigger>
          </figure>
          <img
            className={aiSectionStyles.checklist}
            src="/landing/assets/ai-section/checklist.webp"
            width="480"
            height="480"
            alt=""
            aria-hidden="true"
            loading="lazy"
            decoding="async"
          />
          <Rays className={aiSectionStyles.screenRays} />
        </div>
        <DialogContent
          data-landing-theme="true"
          className={`${styles.detail} ${aiStyles.modal}`}
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            if (detailTrigger.current?.isConnected) {
              event.preventDefault();
              detailTrigger.current.focus();
            }
          }}
        >
          <div className={aiStyles.body}>
            <div className={aiStyles.decor} aria-hidden="true">
              <img
                className={aiStyles.topWave}
                src="/landing/assets/ai-modal/decor-top.svg"
                width="300"
                height="180"
                alt=""
              />
              <img
                className={aiStyles.bottomWave}
                src="/landing/assets/ai-modal/decor-bottom.svg"
                width="420"
                height="150"
                alt=""
              />
              <img
                className={aiStyles.diamond}
                src="/landing/assets/ai-modal/diamond.svg"
                width="80"
                height="80"
                alt=""
              />
              <img
                className={aiStyles.rays}
                src="/landing/assets/ai-modal/rays.svg"
                width="42"
                height="46"
                alt=""
              />
            </div>
            <div className={aiStyles.closeRow}>
              <DialogClose className={aiStyles.close} aria-label={text.close}>
                <X aria-hidden="true" />
              </DialogClose>
            </div>
            <div className={aiStyles.artwork} aria-hidden="true">
              <img
                src={refinedHeroAsset("ai-stars")}
                width="384"
                height="351"
                alt=""
                decoding="async"
              />
            </div>
            <DialogTitle className={styles.dialogTitle}>{text.ai.title}</DialogTitle>
            <DialogDescription className={styles.dialogDescription}>
              {text.ai.description}
            </DialogDescription>
            <Points items={[...text.ai.points, text.ai.trust]} />
            <figure className={`${styles.productShot} ${aiStyles.preview}`}>
              <img
                src="/landing/previews/tasks.png"
                width="1658"
                height="949"
                alt="ИИ-помощник TutorFlow и черновик учебной работы на тестовых данных"
                loading="lazy"
                decoding="async"
              />
            </figure>
            <p className={`${styles.notice} ${aiStyles.note}`}>
              <Info aria-hidden="true" />
              {text.ai.note}
            </p>
            <DemoAction href={text.ai.href} onSignup={onSignup}>
              {text.ai.action}
              <ArrowRight aria-hidden="true" />
            </DemoAction>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
function Pricing({ onSignup }: SignupAction) {
  const [period, setPeriod] = useState("monthly");
  return (
    <section
      id="pricing"
      className={`${styles.pricing} ${refinedPricingStyles.section}`}
      aria-labelledby="pricing-title"
    >
      <div className={refinedPricingStyles.heading}>
        <h2 id="pricing-title" className={styles.sectionTitle}>
          {text.pricing.title}
        </h2>
        <Rays className={refinedPricingStyles.titleRays} />
      </div>
      <ToggleGroup
        type="single"
        spacing={1}
        value={period}
        aria-label={text.pricing.billingLabel}
        className={refinedPricingStyles.billingToggle}
        onValueChange={(value) => value && setPeriod(value)}
      >
        <ToggleGroupItem value="monthly" className={refinedPricingStyles.billingOption}>
          {text.pricing.monthly}
        </ToggleGroupItem>
        <ToggleGroupItem value="yearly" className={refinedPricingStyles.billingOption}>
          {text.pricing.yearly}
          <span className={refinedPricingStyles.discount}>{text.pricing.annualDiscount}</span>
        </ToggleGroupItem>
      </ToggleGroup>
      <svg
        className={refinedPricingStyles.pricingWave}
        viewBox="0 0 1300 300"
        fill="none"
        aria-hidden="true"
        preserveAspectRatio="none"
      >
        <path d="M-30 255C180 5 350 70 645 176S1135 254 1330 30" />
      </svg>
      <div className={`${styles.pricingGrid} ${refinedPricingStyles.grid}`}>
        {text.pricing.plans.map((plan) => {
          const price = period === "yearly" ? plan.annualPrice : plan.price;
          return (
            <article
              key={plan.id}
              className={`${styles.plan} ${refinedPricingStyles.card} ${plan.id === "pro" ? `${styles.pro} ${refinedPricingStyles.pro}` : ""}`}
            >
              <div className={refinedPricingStyles.summary}>
                <div className={styles.planTop}>
                  <h3>{plan.name}</h3>
                  {plan.badge && <span className={styles.trialBadge}>{plan.badge}</span>}
                </div>
                <p className={styles.price} aria-live="polite" aria-atomic="true">
                  <b>{price}</b>
                  {plan.period && <span>{plan.period}</span>}
                </p>
                {plan.note && <span className={styles.priceNote}>{plan.note}</span>}
                <span className={refinedPricingStyles.annualNote}>
                  <CalendarDays size={14} aria-hidden="true" />
                  {plan.annualNote}
                </span>
              </div>
              <img
                className={`${refinedPricingStyles.planArt} ${plan.id === "pro" ? refinedPricingStyles.proArt : ""}`}
                src={`/landing/assets/pricing-refined/${plan.id === "pro" ? "pro-robot" : "start-folder"}.webp`}
                width={plan.id === "pro" ? 640 : 512}
                height={plan.id === "pro" ? 605 : 445}
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
              />
              <Rays
                className={`${refinedPricingStyles.cardRays} ${plan.id === "pro" ? refinedPricingStyles.proRays : ""}`}
              />
              <ul className={refinedPricingStyles.benefits}>
                {plan.previewPoints.map((point) => (
                  <li key={point}>
                    <Check size={14} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className={styles.planDetails}
                    aria-label={text.pricing.label(plan.name)}
                  >
                    <span>{text.pricing.details}</span>
                    <span className={styles.circle}>
                      <ArrowRight aria-hidden="true" />
                    </span>
                  </button>
                </DialogTrigger>
                <DialogContent
                  data-landing-theme="true"
                  className={`${styles.detail} ${plan.id === "start" ? startModalStyles.modal : proModalStyles.modal}`}
                  showCloseButton={false}
                >
                  {plan.id === "start" ? (
                    <StartPlanDetails plan={plan} price={price} onSignup={onSignup} />
                  ) : (
                    <ProPlanDetails
                      plan={plan}
                      price={price}
                      showAnnualNote={period === "yearly"}
                      onSignup={onSignup}
                    />
                  )}
                </DialogContent>
              </Dialog>
            </article>
          );
        })}
        <div id={FINAL_CTA_ID} className={`${styles.finalCard} ${refinedPricingStyles.cta}`}>
          <h2>
            {text.final.title.map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h2>
          <div className={refinedPricingStyles.ctaArt} aria-hidden="true">
            <img
              src={refinedHeroAsset("ai-stars")}
              width="384"
              height="351"
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
          <Rays className={refinedPricingStyles.ctaRays} />
          <SignupButton onSignup={onSignup} place="final">
            {text.final.cta}
            <ArrowRight aria-hidden="true" />
          </SignupButton>
        </div>
      </div>
    </section>
  );
}
function Demo({ onSignup }: SignupAction) {
  return (
    <section
      id="demo"
      className={`${styles.demo} ${demoStyles.section}`}
      aria-labelledby="demo-title"
    >
      <div className={`${styles.demoCopy} ${demoStyles.copy}`}>
        <span className={`${styles.kicker} ${demoStyles.badge}`}>
          {hasDemo ? text.demo.eyebrow : text.demo.unavailableEyebrow}
        </span>
        <h2 id="demo-title" className={styles.sectionTitle}>
          {text.demo.title}
        </h2>
        <img
          className={demoStyles.underline}
          src="/landing/assets/demo-refined/underline.svg"
          width="260"
          height="16"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <p>{hasDemo ? text.demo.text : text.demo.unavailableText}</p>
        {hasDemo ? (
          <a href={demoHref()} className={`${styles.button} ${demoStyles.cta}`}>
            {text.demo.cta}
            <ArrowRight aria-hidden="true" />
          </a>
        ) : (
          <SignupButton onSignup={onSignup} className={demoStyles.cta} />
        )}
      </div>
      <div className={demoStyles.scene}>
        <img
          className={demoStyles.orbit}
          src="/landing/assets/demo-refined/orbit.svg"
          width="1100"
          height="390"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <figure className={`${styles.demoPreview} ${demoStyles.screen}`}>
          <img
            src="/landing/previews/overview.png"
            width="1658"
            height="949"
            alt={text.demo.imageAlt}
            loading="lazy"
            decoding="async"
          />
        </figure>
        <img
          className={demoStyles.tile}
          src="/landing/assets/demo-refined/tf-tile.webp"
          width="512"
          height="355"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <img
          className={demoStyles.books}
          src="/landing/assets/demo-refined/books-and-pens.webp"
          width="512"
          height="380"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
        <img
          className={demoStyles.rays}
          src="/landing/assets/demo-refined/rays.svg"
          width="80"
          height="80"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>
  );
}
function Reviews() {
  const [visible, setVisible] = useState(false);
  const [loopDuration, setLoopDuration] = useState<number | null>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const groupRef = useRef<HTMLDivElement>(null);
  const showSamples = landing.testimonials.sample && import.meta.env.DEV;
  const reviews = showSamples
    ? landing.testimonials.items.filter((_, index) => [0, 3, 5].includes(index))
    : landing.testimonials.sample
      ? []
      : landing.testimonials.items.slice(0, 3);

  useEffect(() => {
    const group = groupRef.current;
    const section = sectionRef.current;
    if (!group || !section || reviews.length < 2) return;

    const measure = () => {
      const width = group.getBoundingClientRect().width;
      if (width > 0) setLoopDuration(width / REVIEW_SCROLL_PX_PER_SECOND);
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(group);
    measure();
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      setVisible(Boolean(entry?.isIntersecting));
    });
    visibilityObserver.observe(section);
    return () => {
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
    };
  }, [reviews.length]);

  return (
    <section
      ref={sectionRef}
      id="reviews"
      className={reviewStyles.section}
      aria-labelledby="reviews-title"
      data-paused={!visible}
    >
      <div className={reviewStyles.header}>
        <div className={reviewStyles.copy}>
          <div className={reviewStyles.title}>
            <h2 id="reviews-title">{text.reviews.title}</h2>
            <Rays className={reviewStyles.titleRays} />
          </div>
        </div>
        <img
          className={reviewStyles.topArt}
          src="/landing/assets/reviews-final/review-bubbles.webp"
          width="640"
          height="374"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
        />
      </div>
      {reviews.length ? (
        <>
          <div
            className={reviewStyles.viewport}
            role="region"
            aria-roledescription="карусель"
            aria-label={landing.testimonials.carouselLabel}
            tabIndex={reviews.length > 1 ? 0 : undefined}
          >
            <div
              id="reviews-track"
              className={reviewStyles.track}
              data-ready={loopDuration !== null}
              data-single={reviews.length === 1}
              style={{ animationDuration: loopDuration ? `${loopDuration}s` : undefined }}
            >
              {Array.from(
                { length: reviews.length > 1 ? REVIEW_GROUP_COPIES : 1 },
                (_, groupIndex) => (
                  <div
                    key={groupIndex}
                    ref={groupIndex === 0 ? groupRef : undefined}
                    className={reviewStyles.group}
                    aria-hidden={groupIndex > 0 ? true : undefined}
                    inert={groupIndex > 0 ? true : undefined}
                  >
                    {reviews.map((review, index) => (
                      <figure
                        key={review.name}
                        className={`${reviewStyles.card} ${index === 1 ? reviewStyles.accent : ""}`}
                      >
                        <div className={reviewStyles.cardHead}>
                          <span className={reviewStyles.quoteMark} aria-hidden="true">
                            “
                          </span>
                          {index === 1 && (
                            <span className={reviewStyles.favorite}>
                              <Heart size={14} aria-hidden="true" />
                              {text.reviews.favorite}
                            </span>
                          )}
                        </div>
                        <blockquote>«{review.quote}»</blockquote>
                        <figcaption>
                          <img
                            className={reviewStyles.avatar}
                            src={
                              showSamples && index < 2
                                ? `/landing/assets/reviews-final/avatar-${index === 0 ? "olga" : "artem"}.png`
                                : "/landing/assets/reviews-final/avatar-neutral.svg"
                            }
                            width="48"
                            height="48"
                            alt=""
                            aria-hidden="true"
                            loading="lazy"
                            decoding="async"
                          />
                          <span>
                            <b>{review.name}</b>
                            <span>{review.role}</span>
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ),
              )}
            </div>
          </div>
          <div className={reviewStyles.foot}>
            <img
              className={reviewStyles.stack}
              src="/landing/assets/reviews-final/review-stack-heart.webp"
              width="512"
              height="302"
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
            />
            <img
              className={reviewStyles.quoteArt}
              src="/landing/assets/reviews-final/quote-bubble.webp"
              width="320"
              height="273"
              alt=""
              aria-hidden="true"
              loading="lazy"
              decoding="async"
            />
          </div>
        </>
      ) : (
        <div className={styles.emptyReviews}>
          <h3>{text.reviews.emptyTitle}</h3>
          <p>{text.reviews.emptyText}</p>
        </div>
      )}
    </section>
  );
}
function Signup({ signup }: Pick<Props, "signup">) {
  const section = useRef<HTMLElement>(null);
  const [trialTitle, trialNote] = text.signup.trial.split(" · ");
  const titleWords = text.signup.title.split(" ");
  const titleEnd = titleWords.pop();
  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        track("signup_view");
        observer.disconnect();
      },
      {
        threshold: 0.4,
      },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <section
      ref={section}
      id={SIGNUP_SECTION_ID}
      className={registrationStyles.section}
      aria-labelledby="signup-title"
    >
      <div className={registrationStyles.copy}>
        <span className={registrationStyles.eyebrow}>{text.signup.eyebrow}</span>
        <div className={registrationStyles.title}>
          <h2 id="signup-title">
            <span>{titleWords.join(" ")}</span>{" "}
            <span className={registrationStyles.underlined}>{titleEnd}</span>
          </h2>
          <img
            className={registrationStyles.titleRays}
            src="/landing/assets/registration-final/rays.svg"
            width="86"
            height="76"
            alt=""
            aria-hidden="true"
            loading="lazy"
          />
        </div>
        <p className={registrationStyles.description}>{text.signup.text}</p>
        <ul className={registrationStyles.perks}>
          {text.signup.perks.map((perk) => (
            <li key={perk}>
              <img
                src="/landing/assets/registration-final/checkmark.svg"
                width="30"
                height="30"
                alt=""
                aria-hidden="true"
                loading="lazy"
                decoding="async"
              />
              <span>{perk}</span>
            </li>
          ))}
        </ul>
        <div className={registrationStyles.offer}>
          <span className={registrationStyles.gift}>
            <img
              src="/landing/assets/registration/gift.svg"
              width="32"
              height="32"
              alt=""
              aria-hidden="true"
              loading="lazy"
            />
          </span>
          <span>
            <b>{trialTitle}</b>
            <span>{trialNote}</span>
          </span>
        </div>
      </div>
      <div className={`${registrationStyles.form} ${wizardStyles.landing}`}>
        <SignupWizard {...signup} />
      </div>
    </section>
  );
}
function Faq() {
  const icons = {
    teachers: [GraduationCap, UserRoundPlus, CalendarDays, Sparkles],
    students: [UserRoundPlus, UserRoundPlus, GraduationCap],
    payments: [ShieldCheck, CalendarDays, ShieldCheck],
  };
  return (
    <section id="faq" className={faqStyles.section} aria-labelledby="faq-title">
      <div className={faqStyles.heading}>
        <span className={faqStyles.eyebrow}>FAQ</span>
        <div className={faqStyles.title}>
          <h2 id="faq-title">{text.faq.title}</h2>
          <img
            src="/landing/assets/faq-no-books/rays.svg"
            width="64"
            height="64"
            alt=""
            aria-hidden="true"
            loading="lazy"
          />
        </div>
      </div>
      <Tabs defaultValue="teachers" className={faqStyles.tabs}>
        <TabsList aria-label={text.faq.label} className={faqStyles.tabList}>
          {text.faq.groups.map((group) => (
            <TabsTrigger key={group.id} value={group.id} className={faqStyles.tab}>
              {group.title}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className={faqStyles.content}>
          <div className={faqStyles.panels}>
            {text.faq.groups.map((group) => (
              <TabsContent key={group.id} value={group.id} className={faqStyles.panel}>
                {group.items.map((item, index) => (
                  <FaqQuestion
                    key={item.q}
                    question={item.q}
                    answer={item.a}
                    icon={icons[group.id][index] ?? Sparkles}
                    defaultOpen={group.id === "teachers" && index === 0}
                  />
                ))}
              </TabsContent>
            ))}
          </div>
          <div className={faqStyles.art} aria-hidden="true">
            <img
              className={faqStyles.bubbles}
              src="/landing/assets/faq-no-books/faq-bubbles.webp"
              width="445"
              height="234"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <img
              className={faqStyles.fennec}
              src="/landing/assets/faq-no-books/faq-fennec.webp"
              width="400"
              height="389"
              alt=""
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </Tabs>
    </section>
  );
}
function Footer() {
  return (
    <footer className={faqStyles.footer}>
      <div className={faqStyles.footerBrand}>
        <Brand />
        <span>{landing.footer.publicCopyright}</span>
      </div>
      <nav aria-label={landing.footer.navLabel}>
        {landing.footer.links.map((link) => (
          <a key={link.href} href={link.href}>
            {link.label}
          </a>
        ))}
        {env.supportUrl ? (
          <a href={env.supportUrl} target="_blank" rel="noreferrer">
            {landing.footer.support}
          </a>
        ) : (
          <a href="#faq">{landing.footer.faq.label}</a>
        )}
      </nav>
    </footer>
  );
}
export function LandingPage({ signup, onLogin, onSignup }: Props) {
  useEffect(() => {
    const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeColor) return;
    const previousColor = themeColor.content;
    themeColor.content = getComputedStyle(document.documentElement)
      .getPropertyValue("--landing-canvas")
      .trim();
    return () => {
      themeColor.content = previousColor;
    };
  }, []);

  return (
    <div className={styles.root} id="top" data-landing-theme="true">
      <a className={styles.skipLink} href="#landing-main">
        {text.skip}
      </a>
      <div className={styles.container}>
        <Header onLogin={onLogin} onSignup={onSignup} />
        <main id="landing-main">
          <div className={styles.heroStage}>
            <Hero onSignup={onSignup} />
            <Features onSignup={onSignup} />
            <AiAssistant onSignup={onSignup} />
          </div>
          <div className={pricingStyles.block}>
            <Pricing onSignup={onSignup} />
            <Demo onSignup={onSignup} />
          </div>
          <Reviews />
          <Signup signup={signup} />
          <Faq />
        </main>
        <Footer />
      </div>
      <RoleChooser />
    </div>
  );
}
