# Contributing

## Git workflow

- `main` holds milestone releases only; `develop` is the integration branch.
- Work on a branch from `develop`: `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, `test/<topic>`.
- Open a pull request into `develop`. Another member reviews it and runs it before it is merged.
- Commit messages follow Conventional Commits: `feat(order): checkout paid by wallet`,
  `fix(product): lock product row for seller changes`, `docs: deployment guide`.
- Never commit secrets (`backend/.env`) or the product images of the sample data.

## Backend structure

`controller → service → dao`, one class per resource:

- **Controller**: maps URLs, reads the session (`AuthHelper.requireRole`), validates the body with `@Valid`,
  returns `ResponseEntity`. No SQL and no business rules here.
- **Service**: business rules, ownership checks, status workflows, `@Transactional` for multi-step changes.
- **DAO**: SQL with `JdbcTemplate` and a `RowMapper`. Every value is a `?` parameter; user text is never
  concatenated into SQL. Sort columns come from a whitelist map.
- **DTO**: request bodies with Bean Validation annotations; responses never expose password hashes.

## Coding standards

- Java: 4 spaces, lines up to 120 characters, `camelCase` methods and fields, `PascalCase` classes,
  `UPPER_SNAKE_CASE` constants, meaningful names (`findByOwnerId`, not `get1`).
- Comments explain *why* (a lock, a business rule); short Javadoc on public classes and non-obvious methods.
- No commented-out code and no TODO comments in merged code.
- Errors: throw `AppException(status, message)` with a clear English message; `GlobalExceptionHandler` turns
  it into `{ "error": …, "details": [ … ] }`.
- Another user's resource answers 404 (not 403), so ids of other users' data are not confirmed.
- Money and stock change only through guarded SQL (`balance >= ?`, `stock >= ?`, `where status = ?`) inside a
  transaction; lock rows in the same order everywhere (user, then variants).

## Tests

- Unit tests: `cd backend && ./mvnw test`.
- Each feature adds or updates an end-to-end script in `docs/planning/api-test-<feature>.py` that runs against a
  local backend with the seed data, prints `PASS`/`FAIL` per check and puts changed data back at the end.
- A pull request lists the tests that were run and their results.
