import { env } from "../../config/env";
import { ProfileSettings } from "../../features/identity/settings/ui/profile-settings";
import { TeachingSettingsSection } from "../../features/identity/settings/ui/teaching-settings-section";

export function SettingsPage() {
  return <ProfileSettings>{!env.demo && <TeachingSettingsSection />}</ProfileSettings>;
}
