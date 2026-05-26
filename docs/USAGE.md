# XiaoJia AI Tools - Documentation

## Available Tools

### xj-commit
Automatically generates meaningful git commit messages using AI.

\\\ash
# Stage your changes
git add .

# Generate and commit
xj-commit

# Dry run (preview only)
xj-commit --dry-run

# Specify commit type
xj-commit --type feat

# Add extra context
xj-commit --message "Fixes login timeout issue"

# Chinese output
xj-commit --lang zh
\\\

### xj-review
AI-powered code review tool.

\\\ash
# Review current directory
xj-review

# Review specific directory
xj-review ./src

# JSON output for CI integration
xj-review --format json

# Limit reviewed files
xj-review --max-files 10
\\\

### xj-doc
Generate comprehensive documentation from your code.

\\\ash
# Generate docs for current project
xj-doc

# Specify source directory
xj-doc ./src

# Generate Chinese docs
xj-doc --lang zh

# Limit files
xj-doc --max-files 15
\\\

## Configuration

Set your API key:

\\\ash
# Linux/macOS
export DEEPSEEK_API_KEY=your_key_here

# Windows PowerShell
="your_key_here"

# Windows CMD
set DEEPSEEK_API_KEY=your_key_here
\\\

Get a free API key at: https://platform.deepseek.com
