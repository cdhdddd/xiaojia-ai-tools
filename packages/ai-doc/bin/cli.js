#!/usr/bin/env node
const { generateDocs } = require('../src/index');
const path = require('path');

var args = process.argv.slice(2);
var options = {
  dir: process.cwd(),
  maxFiles: 20,
  lang: 'en'
};

for (var i = 0; i < args.length; i++) {
  if (args[i] === '--dir' || args[i] === '-d') {
    options.dir = path.resolve(args[++i]);
  } else if (args[i] === '--max-files' || args[i] === '-m') {
    options.maxFiles = parseInt(args[++i]);
  } else if (args[i] === '--extensions' || args[i] === '-e') {
    options.extensions = args[++i].split(',');
  } else if (args[i] === '--lang' || args[i] === '-l') {
    options.lang = args[++i];
  } else if (args[i] === '--help' || args[i] === '-h') {
    console.log('Usage: xj-doc [options] [target-dir]');
    console.log('');
    console.log('AI-powered documentation generator');
    console.log('');
    console.log('Options:');
    console.log('  -d, --dir <path>        Directory to document (default: current)');
    console.log('  -m, --max-files <n>     Max files to process (default: 20)');
    console.log('  -e, --extensions <exts> File extensions (comma-separated)');
    console.log('  -l, --lang <lang>       Documentation language (en|zh)');
    console.log('  -h, --help              Show this help');
    process.exit(0);
  } else if (!options.target) {
    options.dir = path.resolve(args[i]);
  }
}

generateDocs(options).catch(function(err) {
  console.error('Error:', err.message);
  process.exit(1);
});
