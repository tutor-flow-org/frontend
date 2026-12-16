import type { OwnLesson } from "../api/participant-schedule";

export const MAX_MEETING_URL_LENGTH = 2048;

export function lessonJoinUrl(lesson: OwnLesson, now: number) {
  return !lesson.cancelled &&
    !lesson.participation_cancelled &&
    lesson.outcome === "unrecorded" &&
    lesson.confirmation.state !== "declined" &&
    now < Date.parse(lesson.starts_at) + lesson.duration_minutes * 60_000
    ? lesson.meeting_url
    : null;
}

export function validMeetingUrl(value: string) {
  const authority = /^https?:\/\/([^/?#]+)/i.exec(value)?.[1];
  if (
    value.length > MAX_MEETING_URL_LENGTH ||
    !authority ||
    authority.includes("@") ||
    /[\s\p{C}\\]/u.test(value)
  )
    return false;

  try {
    const url = new URL(value);
    return Boolean(url.hostname);
  } catch {
    return false;
  }
}
