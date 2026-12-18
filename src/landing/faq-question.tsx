import styles from "./faq-footer-block.module.css";

type Props = {
  id: string;
  question: string;
  answer: string;
  open: boolean;
  onToggle: () => void;
};

export function FaqQuestion({ id, question, answer, open, onToggle }: Props) {
  const answerId = `${id}-answer`;
  return (
    <article className={styles.item}>
      <h3>
        <button
          id={id}
          type="button"
          className={styles.question}
          aria-expanded={open}
          aria-controls={answerId}
          onClick={onToggle}
        >
          {question}
          <span className={styles.toggleIcon} aria-hidden="true" />
        </button>
      </h3>
      <p className={styles.answer} id={answerId} hidden={!open}>
        {answer}
      </p>
    </article>
  );
}
