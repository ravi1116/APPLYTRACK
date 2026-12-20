# Reproducing the ApplyTrack checks

The [README](../README.md#ai-development-experience) records the Code0 plans, Graph result and provider errors. These checks exercise the resulting application. They do not require access to a paid AI provider.

## Build and test

Run these commands in the project root after installing Node.js 24.

```sh
npm ci
npm run build
npm test
npm run demo
```

The build should create the Vite output in dist. The test suite contains eight checks covering authentication, account isolation, CRUD, validation, reminders, error handling and health responses. The demo starts a separate temporary database.

## Check the running server

Leave the demo running. In another terminal, run the following command.

```sh
curl -i http://127.0.0.1:3000/api/health
```

Expect HTTP 200 with status, database, uptime and timestamp fields. The [offline test](../server/offline.test.js) covers HTTP 503 without requiring a live Atlas outage.

## Check a real workflow

1. Use the demo login in the README. Add a role and schedule an interview.
2. Refresh the browser and reopen the row. Check the saved preparation notes and local interview time.
3. Change the stage to Offer. Confirm that the count changes and the scheduled appointment disappears.
4. Compare the browser Network panel with the handlers in [server/api.js](../server/api.js). Creation uses POST and updates use PUT.
5. Inspect the ownership query and [cross-account test](../server/api.test.js). Both the record ID and authenticated owner must match for an update or deletion.

## Check the Git index

```sh
git check-ignore .env
git ls-files src server
git ls-files .env
```

The first command should print .env. The second should list the tracked source files. The last should print nothing. These checks confirm local tracking and exclusion rules. They cannot confirm that Code0 has indexed the remote default branch.
