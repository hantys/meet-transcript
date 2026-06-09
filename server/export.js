import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDbPath, getMeeting, listCaptions, listMeetings } from './db.js';
import { toMarkdown } from './export-format.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseCliArgs(argv) {
  const args = argv.slice(2);
  const meetingArgIndex = args.indexOf('--meeting');
  const formatArgIndex = args.indexOf('--format');
  const outputArgIndex = args.indexOf('--output');

  return {
    meetingId: meetingArgIndex >= 0 ? Number(args[meetingArgIndex + 1]) : null,
    format: formatArgIndex >= 0 ? args[formatArgIndex + 1] : 'markdown',
    outputPath: outputArgIndex >= 0 ? args[outputArgIndex + 1] : null,
  };
}

export function runExportCli(argv = process.argv) {
  const { meetingId, format, outputPath } = parseCliArgs(argv);

  if (!meetingId) {
    const meetings = listMeetings();
    if (!meetings.length) {
      console.log('Nenhuma reunião encontrada.');
      console.log(`Banco: ${getDbPath()}`);
      return 0;
    }

    console.log('Reuniões disponíveis:\n');
    for (const m of meetings) {
      console.log(`  #${m.id}  ${m.meet_code || '—'}  ${m.title || '(sem título)'}  [${m.caption_count} linhas]`);
    }
    console.log('\nUso: npm run export -- --meeting <id> [--format markdown|json] [--output arquivo]');
    return 0;
  }

  const meeting = getMeeting(meetingId);
  if (!meeting) {
    console.error(`Reunião #${meetingId} não encontrada.`);
    return 1;
  }

  const captions = listCaptions(meetingId);
  const data = { meeting, captions };
  const content = format === 'json'
    ? JSON.stringify(data, null, 2)
    : toMarkdown(meeting, captions);

  const defaultName = `meeting-${meetingId}.${format === 'json' ? 'json' : 'md'}`;
  const out = outputPath || path.join(process.cwd(), defaultName);

  fs.writeFileSync(out, content, 'utf8');
  console.log(`Exportado: ${out}`);
  return 0;
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  process.exit(runExportCli());
}
