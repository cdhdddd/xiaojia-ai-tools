#!/usr/bin/env node
const { program } = require('commander');
const { generateCommit } = require('../src/index');

program
  .name('xj-commit')
  .description('AI-powered git commit message generator')
  .version('0.1.0')
  .option('-t, --type <type>', 'Commit type (feat|fix|docs|style|refactor|test|chore)')
  .option('-s, --scope <scope>', 'Commit scope')
  .option('-m, --message <message>', 'Additional context about the changes')
  .option('-d, --dry-run', 'Preview commit message without committing')
  .option('--no-emoji', 'Disable emoji in commit messages')
  .option('--lang <lang>', 'Output language (en|zh)', 'en')
  .action(async (options) => {
    try {
      const result = await generateCommit(options);
      if (result) {
        console.log('\n' + result.message);
      }
    } catch (err) {
      console.error('Error:', err.message);
      process.exit(1);
    }
  });

program.parse();