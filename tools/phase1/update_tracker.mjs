import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const file = path.join(root, 'outputs/roadrescue-project-tracker/RoadRescue_Project_Tracker.xlsx');
const scratch = path.join(root, 'tmp/phase1');
await fs.mkdir(scratch, { recursive: true });
const input = process.argv.includes('--from-backup') ? path.join(scratch, 'tracker-before.xlsx') : file;
const wb = await SpreadsheetFile.importXlsx(await FileBlob.load(input));
const preview = async (sheetName, range, name) => {
  const blob = await wb.render({ sheetName, range, scale: 1.5, format: 'png' });
  await fs.writeFile(path.join(scratch, name), new Uint8Array(await blob.arrayBuffer()));
};
if (process.argv.includes('--preview')) {
  await fs.copyFile(file, path.join(scratch, 'tracker-before.xlsx'));
  await preview('Overview', 'A1:J24', 'tracker-before.png');
  await preview('Task checklist', 'H5:L17', 'tasks-before.png');
  console.log('Original tracker backed up and rendered for scope/format comparison.');
} else {
  const validation = JSON.parse(await fs.readFile(path.join(root, 'outputs/phase-1-review/validation-results.json'), 'utf8'));
  if (validation.failed || validation.passed < 20) throw new Error('Technical validation must pass before updating tracker.');
  const tasks = wb.worksheets.getItem('Task checklist');
  if (tasks.getRange('A13').values[0][0] !== 'P1-08' || tasks.getRange('A14').values[0][0] !== 'P1-09') throw new Error('Tracker task layout changed.');
  const evidence = {
    I9: 'Five Mermaid diagrams rendered and visually checked. See Phase 1 review pack.',
    I10: 'OpenAPI 0.3.0-draft formally validated; contract examples checked.',
    I11: 'Survey branching corrected. Collection templates and analysis guide prepared.',
    I12: 'Review docs/phase-1/supervisor-review.md and record actual decisions.',
    I13: 'Five diagrams visually checked; formal API validation and contract checks passed.',
    I14: 'Submission pack prepared; institutional details, submission and approval pending.',
    I15: 'Invitation and survey templates ready. Recruit only after required approval.',
    I16: 'Interview guide and coding template ready. Actual interviews remain pending.',
    I17: 'Analysis and evidence-mapping plan ready. Actual responses are still needed.'
  };
  for (const [cell, value] of Object.entries(evidence)) tasks.getRange(cell).values = [[value]];
  tasks.getRange('H13').values = [['Done']];
  tasks.getRange('K13').values = [[new Date('2026-11-23T00:00:00Z')]];
  tasks.getRange('K13').setNumberFormat('dd mmm yyyy');
  tasks.getRange('H14').values = [['In progress']];
  tasks.getRange('L14').values = [['Preparation only; approval pending.']];
  wb.worksheets.getItem('Overview').getRange('A24').values = [['23 Nov 2026: Phase 1 technical checks finished. Supervisor review, ethics approval and participant research remain open.']];
  const log = wb.worksheets.getItem('Progress log');
  if (log.getRange('D13').values[0][0]) throw new Error('Progress log row 13 already contains an entry.');
  const day = new Date('2026-11-23T00:00:00Z');
  log.getRange('A13:H16').values = [
    [day, 'Achievement', 1, 'All five design diagrams parsed, rendered and visually reviewed.', 'outputs/phase-1-review/diagrams/index.html', 'Supervisor review of design decisions remains.', 'Team', 'Recorded'],
    [day, 'Achievement', 1, `${validation.passed} Phase 1 document and contract checks passed.`, 'outputs/phase-1-review/validation-results.json', 'Implementation tests remain in later phases.', 'Team', 'Recorded'],
    [day, 'Update', 1, 'Supervisor, ethics, recruitment and analysis materials prepared.', 'docs/phase-1/README.md', 'Fill institutional details and obtain actual review/approval.', 'Team', 'Open'],
    [day, 'Decision', 1, 'Phase 1 remains open: approvals and participant evidence are not recorded.', 'P1-07 and P1-09 to P1-12', 'Collect approved real responses, then analyze requirements.', 'Student', 'Open']
  ];
  log.getRange('A13:A16').setNumberFormat('dd mmm yyyy');
  wb.recalculate();
  const overview = wb.worksheets.getItem('Overview');
  const counts = { completed: overview.getRange('B5').values[0][0], total: overview.getRange('B6').values[0][0], phase1Done: overview.getRange('E12').values[0][0], phase1Total: overview.getRange('F12').values[0][0] };
  if (counts.completed !== 13 || counts.total !== 72 || counts.phase1Done !== 7 || counts.phase1Total !== 12) throw new Error(`Unexpected totals: ${JSON.stringify(counts)}`);
  const errors = await wb.inspect({ kind: 'match', searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#NUM!|#SPILL!|#CALC!', options: { useRegex: true, maxResults: 30 }, maxChars: 3000 });
  await fs.writeFile(path.join(scratch, 'tracker-error-scan.json'), errors.ndjson);
  await preview('Overview', 'A1:J24', 'tracker-after.png');
  await preview('Task checklist', 'H5:L17', 'tasks-after.png');
  await preview('Progress log', 'A13:H16', 'log-after.png');
  const exported = await SpreadsheetFile.exportXlsx(wb);
  await exported.save(file);
  console.log(JSON.stringify(counts));
}
