import type { TeacherWork } from "../../../assignments/api/works";
type Evidence = {
  workId: string;
  itemId: string;
  questionId: string;
  title: string;
  number: number;
  points: number;
  maximum: number;
};
type Topic = {
  name: string;
  points: number;
  maximum: number;
  misses: number;
  answers: Evidence[];
  works: Set<string>;
};

export function learningProgress(works: TeacherWork[]) {
  const topics = new Map<string, Topic>();
  const published = new Set<string>();
  let points = 0,
    maximum = 0;
  for (const work of works)
    for (const test of work.progress ?? []) {
      if (!test.published_at) continue;
      published.add(work.id);
      for (const q of test.questions) {
        const key = q.topic.trim().toLocaleLowerCase("ru");
        const row: Topic = topics.get(key) ?? {
          name: q.topic,
          points: 0,
          maximum: 0,
          misses: 0,
          answers: [],
          works: new Set<string>(),
        };
        row.points += q.points;
        row.maximum += q.maximum;
        points += q.points;
        maximum += q.maximum;
        if (q.points < q.maximum) row.misses++;
        row.works.add(work.id);
        row.answers.push({
          workId: work.id,
          itemId: test.item_id,
          questionId: q.id,
          title: test.title,
          number: q.number,
          points: q.points,
          maximum: q.maximum,
        });
        topics.set(key, row);
      }
    }
  return {
    points,
    maximum,
    count: published.size,
    topics: [...topics.values()].sort(
      (a, b) => b.misses / b.answers.length - a.misses / a.answers.length,
    ),
  };
}
