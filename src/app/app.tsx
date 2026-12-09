import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import {
  focusSignupStart,
  LOGIN_HASH,
  scrollToSignup,
} from "../features/identity/signup/ui/signup-start";
import { useSignupWizard } from "../features/identity/signup/ui/use-signup-wizard";
import { LandingPage } from "../landing/landing-page";

export function App() {
  const signup = useSignupWizard();
  const { hash } = useLocation();

  const openLogin = () => {
    signup.wizard.restart("login");
    scrollToSignup();
    requestAnimationFrame(focusSignupStart);
  };

  // Кабинет без сессии отправляет на /#login — сохраняем существующий переход к форме.
  useEffect(() => {
    if (hash === LOGIN_HASH) openLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash]);

  const openSignup = () => {
    signup.wizard.setMode("register");
    scrollToSignup();
    requestAnimationFrame(focusSignupStart);
  };

  return <LandingPage signup={signup} onLogin={openLogin} onSignup={openSignup} />;
}
