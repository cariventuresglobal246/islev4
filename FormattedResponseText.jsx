import React from 'react';

export const cleanResponseText = (value = '') => String(value || '')
  .replace(/\*\*([^*]+)\*\*/g, '$1')
  .replace(/__([^_]+)__/g, '$1')
  .replace(/`([^`]+)`/g, '$1')
  .replace(/^\s*#{1,6}\s+/gm, '')
  .replace(/^\s*[-*]\s+/gm, '• ')
  .replace(/\*([^*\n]+)\*/g, '$1')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

export const responseTextForSpeech = (value = '') => cleanResponseText(value)
  .replace(/^\s*•\s*/gm, '')
  .replace(/\n+/g, '. ')
  .replace(/\.\s*\./g, '.')
  .replace(/\s+/g, ' ')
  .trim();

export default function FormattedResponseText({ text, style, className }) {
  const cleaned = cleanResponseText(text);
  if (!cleaned) return null;

  const blocks = cleaned.split(/\n\s*\n/).filter(Boolean);
  return (
    <div className={className} style={{ display: 'grid', gap: 8, lineHeight: 1.55, overflowWrap: 'anywhere', color: '#111827', ...style }}>
      {blocks.map((block, blockIndex) => {
        const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
        const bulletLines = lines.filter((line) => line.startsWith('• '));
        if (bulletLines.length === lines.length) {
          return (
            <ul key={`list-${blockIndex}`} style={{ margin: 0, paddingLeft: 22, display: 'grid', gap: 5 }}>
              {bulletLines.map((line, lineIndex) => <li key={`${blockIndex}-${lineIndex}`}>{line.slice(2).trim()}</li>)}
            </ul>
          );
        }
        return (
          <p key={`paragraph-${blockIndex}`} style={{ margin: 0 }}>
            {lines.map((line, lineIndex) => (
              <React.Fragment key={`${blockIndex}-${lineIndex}`}>
                {lineIndex > 0 ? <br /> : null}
                {line}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
}
