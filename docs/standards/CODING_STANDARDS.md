# Coding Standards

[Tiếng Việt](CODING_STANDARDS.vi.md)

These standards cover only general practices supported by the confirmed stack. They do not define an application architecture.

## General Rules

- Use meaningful names and keep formatting consistent with nearby code.
- Keep each method, function, or component focused on one responsibility.
- Avoid duplicated code and unnecessary comments; remove obsolete commented-out code.
- Use environment configuration where appropriate; keep `.env` ignored and `.env.example` placeholder-only.
- Self-check and run relevant tests before opening a PR.
- Comments should explain why a decision exists, not restate what the code does.
- Never hard-code credentials, tokens, or other secrets.
- Maintain a clear separation of responsibilities without assuming an unapproved architectural pattern.

## Backend: Java 21, Spring Boot, and Maven

- Classes, interfaces, and enums use `PascalCase`.
- Methods and variables use `camelCase`.
- Constants use `UPPER_SNAKE_CASE`.
- Package names use lowercase; the base package is `com.sims`.
- Validate inputs appropriately, handle errors explicitly, and do not expose secrets or sensitive technical details.
- Keep methods concise and use names that describe their intent.
- Add Maven dependencies only when they are justified by an approved work item.

## Frontend: React and Vite

- React component names use `PascalCase`.
- JavaScript variables and functions use `camelCase`.
- Custom hook names begin with `use`.
- Match component filenames to component names where practical.
- Extract reusable logic when appropriate.
- Use meaningful component and function names.
- Keep components reasonably focused and avoid duplicated logic.
- Do not place secrets in frontend source or Vite-exposed variables.
- Follow the existing file's formatting until the team adopts a formatter.

## Optional Tools

Automated formatters, linters, or static-analysis tools may be proposed later. They are optional until the team approves and configures them in the repository.
