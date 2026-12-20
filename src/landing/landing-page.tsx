import { LandingBackground } from "./landing-background";
import backgroundStyles from "./landing-background.module.css";
import "@fontsource/nunito/900.css";
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/cyrillic-800.css";
import { Menu, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogTrigger } from "@/shared/ui/kit/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/kit/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/kit/tabs";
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
import { PlanDetails, pricingAssets } from "./plan-details";
import { track, type CtaPlace } from "../shared/analytics/track";
import styles from "./landing-page.module.css";
import pricingStyles from "./pricing-block.module.css";
import featureStyles from "./feature-scroll.module.css";
import { AiAssistantSection } from "./ai-assistant-section";
import heroStyles from "./hero-about.module.css";
import registrationStyles from "./registration-block.module.css";
import faqStyles from "./faq-footer-block.module.css";
import pricing from "./pricing-refined.module.css";
import demoStyles from "./demo-refined.module.css";
type Props = {
  signup: SignupWizardModel;
  onLogin: () => void;
  onSignup: () => void;
};
type SignupAction = Pick<Props, "onSignup">;
const hasDemo = env.demo || env.apiPreview || Boolean(env.demoUrl);
const demoHref = (path = routes.teacherCabinet as string) =>
  env.apiPreview ? path : (env.demoUrl ?? path);
const introAsset = (name: string) => `/landing/assets/hero-fennec/${name}`;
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
        <img
          src="/landing/assets/brand/tutor-logo.svg"
          width="1724"
          height="390"
          alt="Тьютор"
          decoding="async"
        />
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
          className={`${heroStyles.action} ${heroStyles.outline}`}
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
            </nav>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
function HeroIllustration() {
  return (
    <div className={heroStyles.visual} data-motion="float" aria-hidden="true">
      <img className={heroStyles.orbit} src={introAsset("orbit.svg")} alt="" />
      <picture>
        <source srcSet={introAsset("fox.webp")} type="image/webp" />
        <img
          className={heroStyles.illustration}
          src={introAsset("fox.png")}
          width="1484"
          height="1060"
          alt=""
          fetchPriority="high"
          decoding="async"
        />
      </picture>
      <img className={heroStyles.rays} src={introAsset("rays.svg")} alt="" />
      {(["lesson", "work", "payment"] as const).map((card) => (
        <div key={card} className={`${heroStyles.notification} ${heroStyles[card]}`}>
          <img src={introAsset(`${card}.svg`)} alt="" />
        </div>
      ))}
    </div>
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
        <HeroIllustration />
      </section>
      <section className={heroStyles.about} aria-labelledby="about-title">
        <h2 id="about-title" className={heroStyles.aboutTitle}>
          {text.about.lines.map((line, index) => (
            <span key={line} className={index === 1 ? heroStyles.gradient : undefined}>
              {line}
            </span>
          ))}
        </h2>
        <p>
          {text.about.description.map(([verb, rest], index) => (
            <Fragment key={verb}>
              {index > 0 && " "}
              <strong>{verb}</strong> {rest}
            </Fragment>
          ))}
        </p>
      </section>
    </div>
  );
}

const featureAssets = "/landing/assets/features-v2";

function Features() {
  return (
    <section id="features" className={featureStyles.section} aria-label={text.featureLabel}>
      <div className={featureStyles.layout}>
        {text.features.map((feature) => (
          <article
            key={feature.id}
            className={featureStyles.block}
            data-feature={feature.id}
            aria-labelledby={`feature-${feature.id}-title`}
          >
            <div className={featureStyles.copy}>
              <h2 id={`feature-${feature.id}-title`}>
                <span>{feature.lines[0]}</span> <span>{feature.lines[1]}</span>
              </h2>
              <p>
                {feature.description.map((line, index) => (
                  <span key={line}>
                    {index > 0 && " "}
                    {line}
                  </span>
                ))}
              </p>
              <ul>
                {feature.points.map(({ icon, title, detail }) => (
                  <li key={icon}>
                    <img
                      width="64"
                      height="64"
                      alt=""
                      src={`${featureAssets}/icons/${icon}.svg`}
                      loading="lazy"
                    />
                    <div>
                      <strong>{title}</strong> <span>{detail}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div className={featureStyles.artwork} aria-hidden="true">
              <div className={featureStyles.product} data-motion="enter">
                <img
                  width="900"
                  height="550"
                  alt=""
                  data-screen={`${featureAssets}/${feature.screen}.svg`}
                  decoding="async"
                />
              </div>
              <div className={featureStyles.glass}>
                <img
                  width="705"
                  height="724"
                  alt=""
                  src={`${featureAssets}/glass/${feature.glass}.png`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Pricing({ onSignup }: SignupAction) {
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [create, cabinet, free] = text.final.title;
  return (
    <section id="pricing" className={pricing.section} aria-labelledby="pricing-title">
      <div className={pricing.layout}>
        <header className={pricing.intro}>
          <h2 id="pricing-title" className={pricing.tag}>
            {text.pricing.title}
          </h2>
          <p className={pricing.headline} data-motion="enter">
            {create} <span>{cabinet}</span> <em>{free}</em>
          </p>
          <SignupButton
            id={FINAL_CTA_ID}
            place="final"
            onSignup={onSignup}
            className={`${pricing.button} ${pricing.register}`}
          >
            {text.final.cta}
          </SignupButton>
        </header>
        <div className={pricing.offers}>
          <div className={pricing.period} role="radiogroup" aria-label={text.pricing.billingLabel}>
            {(["monthly", "yearly"] as const).map((value) => (
              <label key={value}>
                <input
                  type="radio"
                  name="pricing-period"
                  value={value}
                  checked={period === value}
                  onChange={() => setPeriod(value)}
                />
                <span>
                  {text.pricing[value]}
                  {value === "yearly" && <b>{text.pricing.annualDiscount}</b>}
                </span>
              </label>
            ))}
          </div>
          <div className={pricing.cards}>
            {text.pricing.plans.map((plan) => {
              const price = plan.prices[period];
              return (
                <article
                  key={plan.id}
                  data-plan={plan.id}
                  className={plan.id === "pro" ? `${pricing.card} ${pricing.pro}` : pricing.card}
                >
                  <div className={pricing.heading}>
                    <h3>{plan.name}</h3>
                    {plan.badge && <span className={pricing.trial}>{plan.badge}</span>}
                    <img
                      className={pricing.glass}
                      src={`${pricingAssets}/glass/${plan.art}.svg`}
                      width="320"
                      height="320"
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className={pricing.rate} aria-live="polite" aria-atomic="true">
                    <div className={pricing.price}>
                      <strong key={period}>{price.amount}</strong>
                      <span>{plan.period}</span>
                    </div>
                    <p>{price.caption}</p>
                  </div>
                  <ul>
                    {plan.previewPoints.map(({ icon, label }) => (
                      <li key={icon}>
                        <img
                          src={`${pricingAssets}/icons/${icon}.svg`}
                          width="76"
                          height="62"
                          alt=""
                          loading="lazy"
                        />
                        {label}
                      </li>
                    ))}
                  </ul>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button
                        type="button"
                        className={
                          plan.id === "start"
                            ? `${pricing.button} ${pricing.outline}`
                            : pricing.button
                        }
                        aria-label={text.pricing.label(plan.name)}
                      >
                        {text.pricing.details}
                      </button>
                    </DialogTrigger>
                    <PlanDetails plan={plan} onSignup={onSignup} />
                  </Dialog>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

const demoAssets = "/landing/assets/demo";

function Demo({ onSignup }: SignupAction) {
  const { demo } = text;
  return (
    <section id="demo" className={demoStyles.section} aria-labelledby="demo-title">
      <div className={demoStyles.layout}>
        <div className={demoStyles.copy}>
          <p className={demoStyles.label}>{hasDemo ? demo.eyebrow : demo.unavailableEyebrow}</p>
          <h2 id="demo-title" data-motion="enter">
            <span>{demo.titleLines[0]}</span> <strong>{demo.titleLines[1]}</strong>
          </h2>
          <p className={demoStyles.intro}>{hasDemo ? demo.text : demo.unavailableText}</p>
          {hasDemo ? (
            <>
              <a href={demoHref()} className={demoStyles.cta}>
                {demo.cta}
              </a>
              <p className={demoStyles.notice}>
                <img
                  src={`${demoAssets}/shield.svg`}
                  width="36"
                  height="40"
                  alt=""
                  loading="lazy"
                />
                {demo.notice}
              </p>
            </>
          ) : (
            <SignupButton onSignup={onSignup} className={demoStyles.cta} />
          )}
        </div>
        <div className={demoStyles.scene} data-motion="float">
          <div className={demoStyles.frame}>
            <img
              className={demoStyles.shot}
              src={`${demoAssets}/dashboard.webp`}
              width="2048"
              height="1106"
              alt={demo.imageAlt}
              loading="lazy"
              decoding="async"
            />
            <img
              className={demoStyles.cursor}
              src={`${demoAssets}/cursor.svg`}
              alt=""
              loading="lazy"
            />
          </div>
          <div className={demoStyles.reminder} aria-hidden="true">
            <img src={`${demoAssets}/calendar.svg`} alt="" loading="lazy" />
            <div>
              {demo.reminder.subject}
              <span>{demo.reminder.time}</span>
            </div>
          </div>
          <img
            className={demoStyles.play}
            src={`${demoAssets}/glass-play.svg`}
            alt=""
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}

const signupAssets = "/landing/assets/signup";

function Signup({ signup }: Pick<Props, "signup">) {
  const section = useRef<HTMLElement>(null);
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
      <div className={registrationStyles.inner}>
        <div className={registrationStyles.copy}>
          <p className={registrationStyles.eyebrow}>{text.signup.eyebrow}</p>
          <h2 id="signup-title" data-motion="enter">
            <span>{text.signup.titleLines[0]}</span> <strong>{text.signup.titleLines[1]}</strong>
          </h2>
          <p className={registrationStyles.description}>{text.signup.text}</p>
          <p className={registrationStyles.note}>
            <img src={`${signupAssets}/check.svg`} width="38" height="38" alt="" loading="lazy" />
            {text.signup.trial}
          </p>
        </div>
        <div className={registrationStyles.art} aria-hidden="true" data-motion="float">
          <img
            className={registrationStyles.trail}
            src={`${signupAssets}/trail.svg`}
            alt=""
            loading="lazy"
          />
          <img
            className={registrationStyles.folder}
            src={`${signupAssets}/student-folder.webp`}
            width="1312"
            height="1199"
            alt=""
            loading="lazy"
            decoding="async"
          />
          <img
            className={registrationStyles.plane}
            src={`${signupAssets}/plane.svg`}
            alt=""
            loading="lazy"
          />
          <img
            className={registrationStyles.firstStar}
            src={`${signupAssets}/spark.svg`}
            alt=""
            loading="lazy"
          />
          <img
            className={registrationStyles.lastStar}
            src={`${signupAssets}/spark.svg`}
            alt=""
            loading="lazy"
          />
        </div>
        <div className={`${registrationStyles.panel} ${wizardStyles.landing}`}>
          <SignupWizard {...signup} />
        </div>
      </div>
    </section>
  );
}
const faqAssets = "/landing/assets/faq/books";

function Faq() {
  const { groups, titleLines, label } = text.faq;
  const [activeGroup, setActiveGroup] = useState<string>("teachers");
  const [expanded, setExpanded] = useState<Record<string, string | null>>({
    teachers: "faq-add-student",
  });

  useEffect(() => {
    function openLinkedQuestion() {
      const id = window.location.hash.slice(1);
      const group = groups.find((group) => group.items.some((item) => item.id === id));
      if (!group) return;
      setActiveGroup(group.id);
      setExpanded((current) => ({ ...current, [group.id]: id }));
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
    }
    openLinkedQuestion();
    window.addEventListener("hashchange", openLinkedQuestion);
    return () => window.removeEventListener("hashchange", openLinkedQuestion);
  }, [groups]);

  return (
    <section id="faq" className={faqStyles.section} aria-labelledby="faq-title">
      <div className={faqStyles.area}>
        <div className={faqStyles.art}>
          <h2 id="faq-title" data-motion="enter">
            <span>{titleLines[0]}</span> <strong>{titleLines[1]}</strong>
          </h2>
          <div className={faqStyles.scene} aria-hidden="true" data-motion="float">
            <img className={faqStyles.orbit} src={`${faqAssets}/orbit.svg`} alt="" loading="lazy" />
            <img
              className={faqStyles.fox}
              src={`${faqAssets}/fox.webp`}
              width="1254"
              height="1254"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <img
              className={faqStyles.bubble}
              src={`${faqAssets}/question.svg`}
              alt=""
              loading="lazy"
            />
            <img className={faqStyles.reply} src={`${faqAssets}/reply.svg`} alt="" loading="lazy" />
            <img className={faqStyles.star} src={`${faqAssets}/spark.svg`} alt="" loading="lazy" />
            <img
              className={faqStyles.smallStar}
              src={`${faqAssets}/spark.svg`}
              alt=""
              loading="lazy"
            />
          </div>
        </div>
        <Tabs value={activeGroup} onValueChange={setActiveGroup} className={faqStyles.card}>
          <TabsList aria-label={label} className={faqStyles.tabList}>
            {groups.map((group) => (
              <TabsTrigger key={group.id} value={group.id} className={faqStyles.tab}>
                {group.title}
              </TabsTrigger>
            ))}
          </TabsList>
          {groups.map((group) => (
            <TabsContent key={group.id} value={group.id} className={faqStyles.panel}>
              {group.items.map((item) => (
                <FaqQuestion
                  key={item.id}
                  id={item.id}
                  question={item.q}
                  answer={item.a}
                  open={expanded[group.id] === item.id}
                  onToggle={() =>
                    setExpanded((current) => ({
                      ...current,
                      [group.id]: current[group.id] === item.id ? null : item.id,
                    }))
                  }
                />
              ))}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </section>
  );
}

function Footer() {
  const { publicCopyright, navLabel, links, faq, backToTop, support } = landing.footer;
  return (
    <footer className={faqStyles.footer}>
      <div className={faqStyles.footerRow}>
        <div className={faqStyles.footerBrand}>
          <Brand />
          <span>{publicCopyright}</span>
        </div>
        <nav aria-label={navLabel}>
          {links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
          {env.supportUrl && (
            <a href={env.supportUrl} target="_blank" rel="noreferrer">
              {support}
            </a>
          )}
          <a href={faq.href}>{faq.label}</a>
        </nav>
        <a className={faqStyles.up} href="#top" aria-label={backToTop}>
          <img src={`${faqAssets}/arrow-up.svg`} width="24" height="24" alt="" loading="lazy" />
        </a>
      </div>
    </footer>
  );
}

export function LandingPage({ signup, onLogin, onSignup }: Props) {
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!main.current) return;
    const elements = main.current.querySelectorAll("[data-motion]");
    // Анимация внутри SVG начинается при загрузке. Стартуем её вместе с появлением экрана.
    function show(element: Element) {
      const screen = element.querySelector<HTMLImageElement>("img[data-screen]");
      if (screen?.dataset.screen && !screen.hasAttribute("src")) screen.src = screen.dataset.screen;
      element.setAttribute("data-in-view", "");
    }

    if (typeof IntersectionObserver === "undefined") {
      elements.forEach(show);
      return;
    }
    const visibleRatio = 0.12;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          if (intersectionRatio < visibleRatio) {
            target.removeAttribute("data-in-view");
            continue;
          }
          show(target);
          if (target.getAttribute("data-motion") === "enter") observer.unobserve(target);
        }
      },
      { threshold: visibleRatio },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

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
    <div
      className={`${styles.root} ${backgroundStyles.palette}`}
      id="top"
      data-landing-theme="true"
    >
      <LandingBackground variant="page" />
      <a className={styles.skipLink} href="#landing-main">
        {text.skip}
      </a>
      <div className={styles.container}>
        <Header onLogin={onLogin} onSignup={onSignup} />
        <main ref={main} id="landing-main">
          <div className={styles.heroStage}>
            <Hero onSignup={onSignup} />
            <Features />
            {hasDemo && <AiAssistantSection />}
          </div>
          <div className={pricingStyles.block}>
            <Pricing onSignup={onSignup} />
            <Demo onSignup={onSignup} />
          </div>
          <Signup signup={signup} />
          <Faq />
        </main>
        <Footer />
      </div>
      <RoleChooser />
    </div>
  );
}
