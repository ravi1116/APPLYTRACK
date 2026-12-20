# Code0 development record

Code0 was used in VS Code with OpenRouter for one approved architecture plan. The following three decisions came from that same planning session. The checks describe verification of the final implementation in the build environment. They do not establish that Code0 executed its plan or that a separate manual review took place.

| Development activity | How Code0 helped | Verification and outcome |
| --- | --- | --- |
| Separate the browser and API | Proposed a React/Vite client with an Express server and separate entry points. | Vite built the React source in src/. Express served the output and the browser loaded the dashboard. The final version uses one package and one origin to simplify setup. |
| Plan database configuration | Identified the environment variables, Mongoose startup and files to ignore in Git. | Reviewed server/index.js and .env.example. Supertest exercised real MongoDB writes, reads and deletion in an isolated database. Persistent mode requires a URI and a signing secret. Atlas was not used for the tests. |
| Define the health route and error cases | Proposed GET /api/health, a controller and shared handling for unknown routes and errors. | Connected and offline tests returned 200 and 503 respectively. Tests also checked a malformed JSON request and a missing API route. The health handler lives in server/health.js. |

The final implementation was prepared with OpenAI Codex. A later request to Code0 for database implementation ran into provider errors. No successful generation is attributed to that request.

## Reproduce the checks

1. Run npm test, then npm run demo. Open the dashboard with the demo login.
2. In a second terminal run `curl -i http://127.0.0.1:3000/api/health`. Look for 200 and a connected database. Compare the response keys with server/health.js.
3. Add a role, refresh, change its stage and remove it. Compare the browser Network panel with the handlers in server/api.js.
4. To review data isolation, inspect the query in the ID middleware and the cross-account test. The query matches both the application ID and the account ID from the verified session.
