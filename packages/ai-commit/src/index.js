const simpleGit = require('simple-git');
const path = require('path');
const fs = require('fs');

/**
 * Get staged git diff
 */
async function getStagedDiff() {
  try {
    const git = simpleGit();
    const status = await git.status();
    
    if (status.staged.length === 0 && status.created.length === 0) {
      return { files: [], diff: null, isEmpty: true };
    }

    const diff = await git.diff(['--cached']);
    const files = [...status.staged, ...status.created];
    const branch = (await git.branch()).current;
    
    return { files, diff, branch, isEmpty: false };
  } catch (err) {
    throw new Error('Failed to get git diff: ' + err.message);
  }
}

/**
 * Get repository context
 */
async function getRepoContext() {
  try {
    const git = simpleGit();
    const log = await git.log({ maxCount: 5 });
    const remotes = await git.getRemotes(true);
    return {
      recentCommits: log.all.map(function(c) { return c.message; }),
      remote: remotes.length > 0 ? remotes[0].name : null,
    };
  } catch (e) {
    return { recentCommits: [], remote: null };
  }
}

/**
 * Generate commit message using AI
 */
async function generateCommitMessage(diff, context, options) {
  const type = options.type || null;
  const scope = options.scope || null;
  const message = options.message || null;
  const emoji = options.emoji !== false;
  const lang = options.lang || 'en';
  
  // Build prompt
  var recentContext = '';
  if (context.recentCommits.length > 0) {
    recentContext = '\nRecent commits for style reference:\n';
    for (var i = 0; i < context.recentCommits.length; i++) {
      recentContext += '- ' + context.recentCommits[i] + '\n';
    }
  }

  var userContext = message ? '\nUser context: ' + message : '';
  var typeHint = type ? '\nPreferred type: ' + type : '';
  var scopeHint = scope ? '\nPreferred scope: ' + scope : '';
  var emojiHint = emoji ? '\nInclude an emoji prefix in the commit message.' : '';
  var langHint = lang === 'zh' ? '\nRespond in Chinese (Simplified).' : '\nRespond in English.';

  var systemPrompt = 'You are a git commit message generator. Generate conventional commit messages.\n'
    + 'Rules:\n'
    + '- Format: type(scope): description\n'
    + '- Types: feat, fix, docs, style, refactor, test, chore, perf, ci, build\n'
    + '- First line max 72 characters\n'
    + '- Body wraps at 72 characters\n'
    + '- Use imperative mood\n'
    + '- No period at end of subject line'
    + emojiHint + langHint;

  var userPrompt = 'Generate a commit message for the following changes:'
    + typeHint + scopeHint + userContext + recentContext
    + '\n\n```diff\n'
    + diff.substring(0, 6000)
    + '\n```';

  // Call DeepSeek API
  var apiKey = process.env.DEEPSEEK_API_KEY || process.env.XIAOJIA_API_KEY || '';

  if (!apiKey) {
    throw new Error('No API key configured. Set DEEPSEEK_API_KEY or XIAOJIA_API_KEY env variable.');
  }

  var apiUrl = 'https://api.deepseek.com/v1/chat/completions';

  const response = await fetch(apiUrl, {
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
      temperature: 0.3,
      max_tokens: 500,
      stream: false
    })
  });

  if (!response.ok) {
    var err = await response.text();
    throw new Error('API error: ' + response.status + ' ' + err);
  }

  var data = await response.json();
  return data.choices[0].message.content.trim();
}

/**
 * Main function
 */
async function generateCommit(options) {
  if (!options) options = {};
  
  var opts = {
    dryRun: options.dryRun || false,
    type: options.type || null,
    scope: options.scope || null,
    message: options.message || null,
    emoji: options.emoji !== false,
    lang: options.lang || 'en'
  };

  // Check API key
  if (!process.env.DEEPSEEK_API_KEY && !process.env.XIAOJIA_API_KEY) {
    console.warn('Warning: No API key found. Set DEEPSEEK_API_KEY or XIAOJIA_API_KEY environment variable.');
    console.warn('Get a key at: https://platform.deepseek.com');
    return null;
  }

  console.log('Analyzing staged changes...');
  
  var staged = await getStagedDiff();
  if (staged.isEmpty) {
    console.log('No staged changes found. Stage your changes first:');
    console.log('  git add <files>');
    return null;
  }

  console.log('Files: ' + staged.files.length + ' files changed');
  console.log('Branch: ' + staged.branch);

  var context = await getRepoContext();
  
  console.log('Generating commit message with AI...');
  var commitMessage = await generateCommitMessage(staged.diff, context, opts);

  if (opts.dryRun) {
    return { message: commitMessage, dryRun: true, files: staged.files };
  }

  try {
    var git = simpleGit();
    await git.commit(commitMessage);
    return { message: commitMessage, committed: true, files: staged.files };
  } catch (err) {
    throw new Error('Failed to commit: ' + err.message);
  }
}

module.exports = { generateCommit, getStagedDiff };
