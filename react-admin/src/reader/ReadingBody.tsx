import { Fragment } from "react";

interface ReadingBodyProps {
  readonly body: string;
  readonly duration: number;
  readonly onSeek: (seconds: number) => void;
}
const chapterHeading = /^### \[(\d+):(\d{2})\] (.*)$/;

function isParagraph(block: string) {
  return block !== "---" && !block.startsWith("## ") && !chapterHeading.test(block);
}

export function InlineText({ text }: { readonly text: string }) {
  return (
    <>
      {text
        .split(/(`[^`]+`)/g)
        .map((part, index) =>
          part.startsWith("`") && part.endsWith("`") ? (
            <code key={index}>{part.slice(1, -1)}</code>
          ) : (
            <Fragment key={index}>{part}</Fragment>
          ),
        )}
    </>
  );
}
export default function ReadingBody({
  body,
  duration,
  onSeek,
}: ReadingBodyProps) {
  const blocks = body.split("\n\n");
  return (
    <div className="reader-body">
      {blocks.map((block, index) => {
        if (block === "---") return <hr key={index} />;
        if (block.startsWith("## "))
          return <h2 key={index}>{block.slice(3)}</h2>;
        const chapter = block.match(chapterHeading);
        if (chapter) {
          const seconds = Number(chapter[1]) * 60 + Number(chapter[2]);
          const next = blocks[index + 1];
          const text = next !== undefined && isParagraph(next) ? next : "";
          return (
            <div key={index} className="reader-summary-point">
              {seconds <= duration ? (
                <button
                  type="button"
                  className="reader-timestamp"
                  onClick={() => onSeek(seconds)}
                  aria-label={`定位到 ${chapter[1]}分${chapter[2]}秒`}
                >
                  {chapter[1]}:{chapter[2]}
                </button>
              ) : (
                <span className="reader-time">
                  {chapter[1]}:{chapter[2]}
                </span>
              )}
              <div>
                <h3>{chapter[3]}</h3>
                {text && (
                  <p>
                    {"："}<InlineText text={text} />
                  </p>
                )}
              </div>
            </div>
          );
        }
        if (index > 0 && chapterHeading.test(blocks[index - 1])) return null;
        return (
          <p key={index}>
            <InlineText text={block} />
          </p>
        );
      })}
    </div>
  );
}
export function Highlight({
  text,
  query,
}: {
  readonly text: string;
  readonly query: string;
}) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return <>{text}</>;
  const lower = text.toLocaleLowerCase();
  const fragments = [];
  let cursor = 0;
  let match = lower.indexOf(term);
  while (match !== -1) {
    fragments.push(
      <Fragment key={`text-${cursor}`}>{text.slice(cursor, match)}</Fragment>,
    );
    fragments.push(
      <mark key={`mark-${match}`}>
        {text.slice(match, match + term.length)}
      </mark>,
    );
    cursor = match + term.length;
    match = lower.indexOf(term, cursor);
  }
  fragments.push(
    <Fragment key={`text-${cursor}`}>{text.slice(cursor)}</Fragment>,
  );
  return <>{fragments}</>;
}
