import { Button } from "@/shared/ui/kit/button";
import { validMeetingUrl } from "../model/meeting-url";

export function LessonJoinLink({ url, className }: { url?: string | null; className?: string }) {
  if (!url || !validMeetingUrl(url)) return null;
  return (
    <Button asChild className={className}>
      <a href={url} target="_blank" rel="noopener noreferrer">
        Войти в урок
      </a>
    </Button>
  );
}
