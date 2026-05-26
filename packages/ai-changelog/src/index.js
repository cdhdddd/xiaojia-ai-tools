const simpleGit = require('simple-git');
const fs = require('fs');
const path = require('path');

/**
 * Get git log since last tag or since a specific date
 */
async function getGitLog(options) {
  var git = simpleGit();
  var logOptions = { maxCount: 200 };
  
  if (options.since) {
    logOptions.from = options.since;
  } else {
    // Try to get last tag
    try {
      var tags = await git.tags();
      if (tags.latest) {
        logOptions.from = tags.latest;
      }
    } catch (e) {
      // No tags, get last 100 commits
      logOptions.maxCount = 100;
    }
  }
  
  var log = await git.log(logOptions);
  return log.all;
}

/**
 * Categorize commits by type
 */
function categorizeCommits(commits) {
  var categories = {
    feat: [],
    fix: [],
    docs: [],
    style: [],
    refactor: [],
    perf: [],
    test: [],
    chore: [],
    ci: [],
    build: [],
    other: []
  };
  
  var typeRegex = /^(feat|fix|docs|style|refactor|perf|test|chore|ci|build)(\([^)]+\))?:\s*/;
  
  for (var i = 0; i < commits.length; i++) {
    var commit = commits[i];
    var match = commit.message.match(typeRegex);
    if (match) {
      var type = match[1];
      if (categories[type]) {
        categories[type].push(commit);
      } else {
        categories.other.push(commit);
      }
    } else {
      categories.other.push(commit);
    }
  }
  
  return categories;
}

/**
 * Generate changelog with AI enhancement
 */
async function enhanceCommitMessages(commits, apiKey) {
  if (commits.length === 0) return commits;
  
  var commitList = commits.map(function(c) {
    return '- ' + c.message.substring(0, 100) + ' (' + c.date.substring(0, 10) + ')';
  }).join('\n');
  
  var prompt = 'Given these git commits, enhance the descriptions to be more user-friendly for a changelog.\n'
    + 'Keep technical accuracy but make them understandable.\n'
    + 'Format as:\n'
    + '- Original message: Enhanced description\n\n'
    + 'Commits:\n' + commitList;
  
  try {
    var response = await fetch('https://api.deepseek.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          { role: 'system', content: 'You are a changelog writer. Convert technical git messages into user-friendly changelog entries.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: 3000
      })
    });
    
    if (response.ok) {
      var data = await response.json();
      return { enhanced: data.choices[0].message.content.trim() };
    }
  } catch (e) {
    // Fall back to original
  }
  
  return { enhanced: null };
}

/**
 * Generate changelog
 */
async function generateChangelog(options) {
  var apiKey = process.env.DEEPSEEK_API_KEY || process.env.XIAOJIA_API_KEY;
  var outputFile = options.output || 'CHANGELOG.md';
  
  console.log('Fetching git history...');
  var commits = await getGitLog(options);
  
  if (commits.length === 0) {
    console.log('No commits found.');
    return;
  }
  
  console.log('Found ' + commits.length + ' commits');
  var categorized = categorizeCommits(commits);
  
  var markdown = '# Changelog\n\n';
  markdown += '## [' + new Date().toISOString().substring(0, 10) + ']\n\n';
  
  var typeLabels = {
    feat: 'Features',
    fix: 'Bug Fixes',
    docs: 'Documentation',
    style: 'Style Changes',
    refactor: 'Refactoring',
    perf: 'Performance',
    test: 'Tests',
    chore: 'Chores',
    ci: 'CI/CD',
    build: 'Build System',
    other: 'Other'
  };
  
  var enhanceAll = !options.raw;
  
  for (var type in typeLabels) {
    if (categorized[type] && categorized[type].length > 0) {
      markdown += '### ' + typeLabels[type] + '\n\n';
      
      var typeCommits = categorized[type];
      for (var i = 0; i < typeCommits.length; i++) {
        var c = typeCommits[i];
        var msg = c.message.replace(/^(feat|fix|docs|style|refactor|perf|test|chore|ci|build)(\([^)]+\))?:\s*/, '');
        markdown += '- ' + msg + '\n';
      }
      markdown += '\n';
    }
  }
  
  // Save
  var outputPath = path.resolve(outputFile);
  fs.writeFileSync(outputPath, markdown, 'utf-8');
  
  console.log('\nChangelog generated: ' + outputPath);
  console.log('Summary:');
  for (var type in categorized) {
    if (categorized[type].length > 0) {
      console.log('  ' + typeLabels[type] + ': ' + categorized[type].length);
    }
  }
  
  return markdown;
}

module.exports = { generateChangelog, getGitLog, categorizeCommits };
