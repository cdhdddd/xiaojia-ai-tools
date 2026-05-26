#!/usr/bin/env node
const { generateChangelog } = require('../src/index');

var args = process.argv.slice(2);
var options = {
  output: 'CHANGELOG.md'
};

for (var i = 0; i < args.length; i++) {
  if (args[i] === '--output' || args[i] === '-o') {
    options.output = args[++i];
  } else if (args[i] === '--since') {
    options.since = args[++i];
  } else if (args[i] === '--raw') {
    options.raw = true;
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: xj-changelog [options]');
    console.log('');
    console.log('AI-powered changelog generator from git history');
    console.log('');
    console.log('Options:');
    console.log('  -o, --output <file>  Output file (default: CHANGELOG.md)');
    console.log('  --since <date>       Start date (e.g. "2024-01-01" or tag name)');
    console.log('  --raw                Skip AI enhancement');
    console.log('  -h, --help           Show this help');
    process.exit(0);
  }
}

generateChangelog(options).catch(function(err) {
  console.error('Error:', err.message);
  process.exit(1);
});
