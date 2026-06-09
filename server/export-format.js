export function toMarkdown(meeting, captions) {
  const title = meeting.title || meeting.meet_code || `Reunião #${meeting.id}`;
  const lines = [
    `# ${title}`,
    '',
    `- **Código**: ${meeting.meet_code || '—'}`,
    `- **URL**: ${meeting.url}`,
    `- **Início**: ${meeting.started_at}`,
    `- **Fim**: ${meeting.ended_at || '—'}`,
    '',
    '---',
    '',
  ];

  for (const cap of captions) {
    const speaker = cap.speaker || 'Desconhecido';
    lines.push(`## ${speaker}`, '', cap.text, '');
  }

  return lines.join('\n');
}
