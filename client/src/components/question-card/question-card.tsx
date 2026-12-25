import { useImperativeHandle, useState } from "react";
import type { QuestionOption } from "../../domain/question/question-option.ts";
import type { MenuOption } from "../menu/menu-option.ts";
import { MenuKeyScope } from "../menu/menu-key-scope.ts";
import { Menu } from "../menu/menu.tsx";
import { useMenuKeys } from "../menu/use-menu-keys.ts";
import { describeChoice } from "./describe-choice.ts";
import type { QuestionCardProps } from "./question-card-props.ts";
import type { QuestionChoice } from "./question-choice.ts";

const RECOMMENDED = / \(recommended\)$/i;
const NOTHING_CHOSEN: QuestionChoice = { selected: [] };

export function QuestionCard({ ref, request, isFirst, hasKeys, onType, onAnswer }: QuestionCardProps) {
  const { requestId, questions } = request;
  const [place, setPlace] = useState(0);
  const [marked, setMarked] = useState(0);
  const [choices, setChoices] = useState<QuestionChoice[]>([]);
  const question = questions[place];
  const { options, allowsSeveral } = question;
  const { selected } = choices[place] ?? NOTHING_CHOSEN;
  const ownAnswer = options.length;

  function goTo(nextPlace: number): void {
    setPlace(nextPlace);
    setMarked(0);
  }

  function answer(choice: QuestionChoice): void {
    const given = [...choices.slice(0, place), choice, ...choices.slice(place + 1)];
    setChoices(given);
    if (place + 1 < questions.length) {
      goTo(place + 1);
    } else {
      onAnswer(requestId, questions.map((each, index) => describeChoice(each, given[index])));
    }
  }

  function choose(index: number): void {
    setMarked(index);
    if (index === ownAnswer) {
      onType();
    } else if (allowsSeveral) {
      const isSelected = selected.includes(index);
      const next = isSelected ? selected.filter((each) => each !== index) : [...selected, index];
      setChoices([...choices.slice(0, place), { selected: next }, ...choices.slice(place + 1)]);
    } else {
      answer({ selected: [index] });
    }
  }

  function confirm(): void {
    if (selected.length > 0) {
      answer({ selected });
    }
  }

  useImperativeHandle(ref, () => ({
    answer: (text) => answer({ selected: allowsSeveral ? selected : [], ownText: text }),
  }));

  useMenuKeys({
    isActive: hasKeys,
    scope: MenuKeyScope.Page,
    count: options.length + 1,
    marked,
    hasNumbers: true,
    onMark: setMarked,
    onEnter: () => (allowsSeveral && marked !== ownAnswer ? confirm() : choose(marked)),
    onNumber: choose,
    onSpace: () => choose(marked),
    onEscape: () => onAnswer(requestId, undefined),
  });

  return (
    <section className="request-card" aria-label="Question from Claude">
      <h2 className="request-heading">
        Claude has a question{questions.length > 1 && ` · ${place + 1} of ${questions.length}`}
      </h2>
      <div className="question-text">{question.text}</div>
      <Menu
        label={question.text}
        options={[...options.map(toMenuOption), ownAnswerOption(isFirst)]}
        marked={isFirst ? marked : undefined}
        selected={allowsSeveral ? selected : undefined}
        hasNumbers={isFirst}
        onChoose={choose}
      />
      <div className="request-buttons" onMouseDown={(event) => event.preventDefault()}>
        {allowsSeveral && (
          <button className="request-button approve" type="button" disabled={selected.length === 0} onClick={confirm}>
            Confirm {hasKeys && <kbd>↵</kbd>}
          </button>
        )}
        {place > 0 && (
          <button className="request-button" type="button" onClick={() => goTo(place - 1)}>
            Back
          </button>
        )}
        <button className="request-button" type="button" onClick={() => onAnswer(requestId, undefined)}>
          Dismiss {hasKeys && <kbd>Esc</kbd>}
        </button>
      </div>
    </section>
  );
}

function toMenuOption({ label, description }: QuestionOption): MenuOption {
  return { label: label.replace(RECOMMENDED, ""), description, isRecommended: RECOMMENDED.test(label) };
}

function ownAnswerOption(isFirst: boolean): MenuOption {
  const description = isFirst ? "Type your answer in the box above." : "Answer the card above first.";
  return { label: "Something else", description, isDisabled: !isFirst };
}
