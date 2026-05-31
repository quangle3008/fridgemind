# Claude Code Instructions

Read `AGENTS.md` for full project context (tech stack, architecture, conventions, commands).

## Behaviors
- Always run `npm run lint` and `npm run build` before committing.
- Use MCP tools (`create_merge_request`) for Git workflow automation.
- Fix pipeline failures by analyzing logs and pushing fixes to the same branch.
- When modifying secrets, use `npm run ci:env:encrypt` to update `deploy.yml`.
