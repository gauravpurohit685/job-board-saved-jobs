# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Your task

See the work sample brief on insiderOne: add saved jobs (save, list, remove),
with tests, and add a short section to this README about what you built.

<!-- new addition - Document the feature, API, design, tests and tool usage. -->
## Saved jobs feature

Each job has a Save button. Saved jobs appear on the same page with a Remove
button, and are loaded again when the page reloads. Search remains available.
The page displays request errors and disables controls while saving or removing.

Run with Node 20 or newer: `npm start`, then open http://localhost:3000.
Run all tests with `npm test`. No dependency installation is needed.

API:
- `POST /api/saved` with JSON `{ "jobId": "j1" }` saves a known job (200).
  Repeated saves keep one copy. Invalid JSON or jobId returns 400; unknown
  jobs return 404; request bodies over 4096 bytes return 413.
- `GET /api/saved` returns the saved job objects (200).
- `DELETE /api/saved/j1` removes a job (204), including when already removed.
  Unknown job IDs return 404.

Decision: store only job IDs in `saved.json`, keeping job details in the existing
catalog. Mutations run sequentially and replace the file via a temporary file,
so overlapping requests do not lose saves or expose partially written JSON.
This is a small, single-server implementation with one shared saved list;
multiple server processes and individual user accounts are outside its scope.
The runtime data file is ignored by Git and created automatically on first change.

Tests use isolated temporary files and real HTTP requests. They cover empty lists,
saving, duplicates, removal, malformed input, unknown IDs, size limits,
concurrent saves, and persistence after restarting the server. The three original
tests passed before changes; all six tests pass after the feature was added.

Next: add automated browser tests for the save/remove flow and, if needed,
individual user lists backed by a database.

Tool disclosure: OpenAI Codex (Astra) wrote the saved jobs storage and API,
page controls, integration tests, and this README update, and ran the tests.
The implementation extends the supplied starter; no external packages or real
personal data were added. Review the code and update this disclosure if you
make further changes before submission.
