#!/usr/bin/env node
const { reviewCode } = require('../src/index');
const path = require('path');

var args = process.argv.slice(2);
var options = {
  dir: process.cwd(),
  format: 'pretty',
  maxFiles: 20
};

for (var i = 0; i < args.length; i++) {
  if (args[i] === '--dir' || args[i] === '-d') {
    options.dir = path.resolve(args[++i]);
  } else if (args[i] === '--format' || args[i] === '-f') {
    options.format = args[++i];
  } else if (args[i] === '--max-files' || args[i] === '-m') {
    options.maxFiles = parseInt(args[++i]);
  } else if (args[i] === '--extensions' || args[i] === '-e') {
    options.extensions = args[++i].split(',');
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: xj-review [options]');
    console.log('');
    console.log('AI-powered code review tool');
    console.log('');
    console.log('Options:');
    console.log('  -d, --dir <path>        Directory to review (default: current)');
    console.log('  -f, --format <format>   Output format: pretty|json (default: pretty)');
    console.log('  -m, --max-files <n>     Max files to review (default: 20)');
    console.log('  -e, --extensions <exts> File extensions to scan (comma-separated)');
    console.log('  -h, --help              Show this help');
    process.exit(0);
  } else if (!options.target) {
    options.dir = path.resolve(args[i]);
  }
}

reviewCode(options).catch(function(err) {
  console.error('Error:', err.message);
  process.exit(1);
});
