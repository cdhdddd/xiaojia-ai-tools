const fs = require('fs');
const path = require('path');

const REVIEW_TYPES = {
  security: 'Security vulnerabilities and unsafe practices',
  performance: 'Performance issues and optimization opportunities',
  bugs: 'Potential bugs and logic errors',
  style: 'Code style and best practices',
  design: 'Architecture and design patterns'
};

/**
 * Find all source files recursively
 */
function findSourceFiles(dir, extensions) {
  var results = [];
  if (!extensions) extensions = ['.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.go', '.rs', '.rb', '.php'];
  
  try {
    var list = fs.readdirSync(dir);
    for (var i = 0; i < list.length; i++) {
      var file = path.join(dir, list[i]);
      var stat = fs.statSync(file);
      if (stat.isDirectory()) {
        if (!list[i].startsWith('.') && list[i] !== 'node_modules' && list[i] !== 'dist' && list[i] !== 'build') {
          results = results.concat(findSourceFiles(file, extensions));
        }
      } else {
        var ext = path.extname(file).toLowerCase();
        if (extensions.indexOf(ext) !== -1) {
          results.push(file);
        }
      }
    }
  } catch (e) {
    // skip directories we can't read
  }
  return results;
}

/**
 * Review a single file
 */
async function reviewFile(filePath, content, apiKey) {
  var relativePath = path.relative(process.cwd(), filePath);
  var ext = path.extname(filePath);
  
  var systemPrompt = 'You are a senior code reviewer. Review the code and provide feedback on:\n'
    + '1. Security issues\n'
    + '2. Performance problems\n'
    + '3. Potential bugs\n'
    + '4. Code style issues\n'
    + '5. Architecture suggestions\n\n'
    + 'Format your response as a JSON array of issues. Each issue has: severity (critical|major|minor), '
    + 'type (security|performance|bugs|style|design), line (number or range), message, and suggestion.';

  var userPrompt = 'Review this ' + ext + ' file:\n\nFile: ' + relativePath + '\n\n```' + ext.substring(1) + '\n'
    + content.substring(0, 8000) + '\n```';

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
      temperature: 0.1,
      max_tokens: 2000,
      stream: false
    })
  });

  if (!response.ok) {
    return { file: relativePath, error: 'API error: ' + response.status };
  }

  var data = await response.json();
  var reviewText = data.choices[0].message.content.trim();
  
  // Try to parse as JSON
  var issues = [];
  try {
    // Find JSON array in the response
    var jsonMatch = reviewText.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      issues = JSON.parse(jsonMatch[0]);
    }
  } catch (e) {
    // Return raw text if JSON parsing fails
    return { file: relativePath, rawReview: reviewText, lines: content.split('\n').length };
  }

  return { file: relativePath, issues: issues, lines: content.split('\n').length };
}

/**
 * Main review function
 */
async function reviewCode(options) {
  var targetDir = options.dir || process.cwd();
  var extensions = options.extensions;
  var outputFormat = options.format || 'pretty';
  var apiKey = process.env.DEEPSEEK_API_KEY || process.env.XIAOJIA_API_KEY;

  if (!apiKey) {
    console.warn('Warning: No API key found. Set DEEPSEEK_API_KEY or XIAOJIA_API_KEY.');
    return;
  }

  console.log('Scanning for source files in: ' + targetDir);
  var files = findSourceFiles(targetDir, extensions);
  console.log('Found ' + files.length + ' files to review');

  if (files.length === 0) {
    console.log('No source files found.');
    return;
  }

  // Limit files to review (API cost control)
  var maxFiles = options.maxFiles || 20;
  if (files.length > maxFiles) {
    console.log('Reviewing ' + maxFiles + ' of ' + files.length + ' files (use --max-files to change)');
    files = files.slice(0, maxFiles);
  }

  var allIssues = [];
  var totalCritical = 0;
  var totalMajor = 0;
  var totalMinor = 0;

  for (var i = 0; i < files.length; i++) {
    var filePath = files[i];
    console.log('[' + (i + 1) + '/' + files.length + '] Reviewing: ' + path.relative(process.cwd(), filePath));
    
    try {
      var content = fs.readFileSync(filePath, 'utf-8');
      if (content.length > 10000) {
        console.log('  (file is large, reviewing first 10000 chars)');
        content = content.substring(0, 10000);
      }
      
      var result = await reviewFile(filePath, content, apiKey);
      allIssues.push(result);
      
      if (result.issues) {
        for (var j = 0; j < result.issues.length; j++) {
          var issue = result.issues[j];
          if (issue.severity === 'critical') totalCritical++;
          else if (issue.severity === 'major') totalMajor++;
          else totalMinor++;
        }
      }
    } catch (err) {
      allIssues.push({ file: path.relative(process.cwd(), filePath), error: err.message });
    }
  }

  // Summary
  console.log('\n=== Review Summary ===');
  console.log('Files reviewed: ' + files.length);
  console.log('Issues found: ' + (totalCritical + totalMajor + totalMinor));
  console.log('  Critical: ' + totalCritical);
  console.log('  Major: ' + totalMajor);
  console.log('  Minor: ' + totalMinor);

  // Detailed output
  if (outputFormat === 'json') {
    console.log('\n=== Detailed Results ===');
    console.log(JSON.stringify(allIssues, null, 2));
  } else {
    for (var i = 0; i < allIssues.length; i++) {
      var result = allIssues[i];
      if (result.error) {
        console.log('\nError in ' + result.file + ': ' + result.error);
        continue;
      }
      if (result.issues && result.issues.length > 0) {
        console.log('\n--- ' + result.file + ' (' + result.lines + ' lines) ---');
        for (var j = 0; j < Math.min(result.issues.length, 10); j++) {
          var issue = result.issues[j];
          var sev = issue.severity === 'critical' ? 'CRIT' : issue.severity === 'major' ? 'MAJOR' : 'minor';
          console.log('  [' + sev + '][' + issue.type + '] ' + (issue.line ? 'Line ' + issue.line + ': ' : '') + issue.message);
          if (issue.suggestion) {
            console.log('    Fix: ' + issue.suggestion);
          }
        }
        if (result.issues.length > 10) {
          console.log('  ... and ' + (result.issues.length - 10) + ' more issues');
        }
      }
    }
  }

  return allIssues;
}

module.exports = { reviewCode, findSourceFiles };
