import { splitPromptTemplate } from '../lib/format';

interface PromptTextProps {
  template: string | null | undefined;
  playerName: string | null | undefined;
}

export function PromptText({ template, playerName }: PromptTextProps) {
  const segments = splitPromptTemplate(template, playerName);

  return (
    <>
      {segments.map((seg, idx) =>
        seg.isPlayer ? (
          <span key={idx} className="prompt-player">
            {seg.text}
          </span>
        ) : (
          <span key={idx}>{seg.text}</span>
        )
      )}
    </>
  );
}
