const fs = require('fs');
const path = require('path');

/**
 * Find source files
 */
function findFiles(dir, extensions) {
  var results = [];
  if (!extensions) extensions = ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rs', '.rb', '.php', '.c', '.cpp', '.h'];
  
  try {
    var list = fs.readdirSync(dir);
    for (var i = 0; i < list.length; i++) {
      var file = path.join(dir, list[i]);
      var stat = fs.statSync(file);
      if (stat.isDirectory()) {
        if (!list[i].startsWith('.') && list[i] !== 'node_modules' && list[i] !== 'dist' && list[i] !== 'build') {
          results = results.concat(findFiles(file, extensions));
        }
      } else {
        var ext = path.extname(file).toLowerCase();
        if (extensions.indexOf(ext) !== -1) {
          results.push(file);
        }
      }
    }
  } catch (e) {}
  return results;
}

/**
 * Extract functions and classes from JS/TS code
 */
function extractSymbols(code, ext) {
  var symbols = [];
  var lines = code.split('\n');
  
  // Match function declarations
  var funcRegex = /(?:async\s+)?function\s+(\w+)\s*\(|(?:const|let|var)\s+(\w+)\s*=\s*(?:async\s+)?(?:function|\([^)]*\)\s*=>)|(?:class\s+(\w+))/g;
  var match;
  while ((match = funcRegex.exec(code)) !== null) {
    symbols.push({
      name: match[1] || match[2] || match[3],
      type: match[3] ? 'class' : 'function',
      line: code.substring(0, match.index).split('\n').length
    });
  }
  
  return symbols;
}

/**
 * Generate documentation with AI
 */
async function generateDoc(filePath, code, symbols, apiKey) {
  var relativePath = path.relative(process.cwd(), filePath);
  var ext = path.extname(filePath);
  
  var systemPrompt = 'You are a technical documentation writer. Generate clear, comprehensive documentation for the given code.\n'
    + 'Format as Markdown.\n'
    + 'Include: description, parameters, return values, examples.\n'
    + 'Be concise but thorough.';

  var symbolInfo = '';
  if (symbols.length > 0) {
    symbolInfo = '\nFunctions/Classes found:\n';
    for (var i = 0; i < symbols.length; i++) {
      symbolInfo += '- ' + symbols[i].type + ': ' + symbols[i].name + ' (line ' + symbols[i].line + ')\n';
    }
  }

  var userPrompt = 'Generate documentation for this file:\n\n'
    + 'File: ' + relativePath + '\n'
    + symbolInfo
    + '\n```' + (ext.substring(1) || '') + '\n'
    + code.substring(0, 8000)
    + '\n```\n\n'
    + 'Output as Markdown with the following structure:\n'
    + '# filename\n'
    + '## Description\n'
    + '## Functions/Classes\n'
    + '### functionName\n'
    + '- Purpose:\n'
    + '- Parameters:\n'
    + '- Returns:\n'
    + '- Example:\n';

  var response = await fetch('https://api.deepseek.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify({
      model: 'deepseek-chat',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.2,
      max_tokens: 3000,
      stream: false
    })
  });

  if (!response.ok) {
    return { file: relativePath, error: 'API error: ' + response.status };
  }

  var data = await response.json();
  var docContent = data.choices[0].message.content.trim();
  
  // Save documentation
  var docDir = path.join(process.cwd(), 'docs');
  if (!fs.existsSync(docDir)) {
    fs.mkdirSync(docDir, { recursive: true });
  }
  
  var docFile = path.join(docDir, relativePath.replace(/\./g, '_') + '.md');
  var docFileDir = path.dirname(docFile);
  if (!fs.existsSync(docFileDir)) {
    fs.mkdirSync(docFileDir, { recursive: true });
  }
  
  fs.writeFileSync(docFile, docContent, 'utf-8');
  return { file: relativePath, docFile: docFile, symbols: symbols.length };
}

/**
 * Main doc generation function
 */
async function generateDocs(options) {
  var targetDir = options.dir || process.cwd();
  var extensions = options.extensions;
  var apiKey = process.env.DEEPSEEK_API_KEY || process.env.XIAOJIA_API_KEY;

  if (!apiKey) {
    console.warn('Warning: No API key found. Set DEEPSEEK_API_KEY or XIAOJIA_API_KEY.');
    return;
  }

  console.log('Scanning for source files in: ' + targetDir);
  var files = findFiles(targetDir, extensions);
  console.log('Found ' + files.length + ' source files');

  if (files.length === 0) {
    console.log('No source files found.');
    return;
  }

  var maxFiles = options.maxFiles || 20;
  if (files.length > maxFiles) {
    console.log('Documenting ' + maxFiles + ' of ' + files.length + ' files');
    files = files.slice(0, maxFiles);
  }

  var documented = 0;
  var errors = 0;

  for (var i = 0; i < files.length; i++) {
    var filePath = files[i];
    var relativePath = path.relative(process.cwd(), filePath);
    console.log('[' + (i + 1) + '/' + files.length + '] ' + relativePath);
    
    try {
      var code = fs.readFileSync(filePath, 'utf-8');
      var ext = path.extname(filePath).toLowerCase();
      var symbols = [];
      
      if (['.js', '.ts', '.jsx', '.tsx'].indexOf(ext) !== -1) {
        symbols = extractSymbols(code, ext);
      }
      
      if (code.length > 10000) {
        code = code.substring(0, 10000);
      }
      
      var result = await generateDoc(filePath, code, symbols, apiKey);
      if (result.error) {
        console.log('  Error: ' + result.error);
        errors++;
      } else {
        console.log('  -> Saved: ' + result.docFile);
        documented++;
      }
    } catch (err) {
      console.log('  Error: ' + err.message);
      errors++;
    }
  }

  console.log('\n=== Documentation Complete ===');
  console.log('Files documented: ' + documented);
  console.log('Errors: ' + errors);
  console.log('Output: ' + path.join(process.cwd(), 'docs'));
}

module.exports = { generateDocs, findFiles, extractSymbols };
