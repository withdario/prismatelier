# Instructions for coding agents

Prismatelier is a React app plus one Cloudflare Worker. `wrangler dev` runs both locally, with a local D1 database and local R2 storage. No Cloudflare account is needed for that.

## Install it for the user

1. Check `node --version`: it must be 22.18 or newer. If not, ask the user to update Node.js.
2. Run `npm install` in the repository.
   Check: `npx wrangler --version` prints a version.
3. Run `npm test`. It starts its own servers on free ports, uses no key and costs nothing.
   Check: the last line is `All checks passed.`
4. Start the demo in the background: `npm run demo`. It keeps running, so do not wait for it to end.
   Check: the output says `Prismatelier is ready: http://127.0.0.1:4870`, and `curl -s http://127.0.0.1:4870/api/session` prints `{"state":"open","local":true,"demo":true}`.
   If the port is in use, set another one: `PORT=4880 npm run demo`.
5. Show the user the address and let them look around. Then stop the demo (SIGTERM or Ctrl+C on the npm process).

## Switch to real results

1. Only the user can do this: create an account at https://kie.ai, buy credits, and make a key at https://kie.ai/api-key.
2. Run `cp .dev.vars.example .dev.vars && chmod 600 .dev.vars`. Ask the user to write the key behind `KIE_API_KEY=` themselves. Do not ask for it in the chat, do not print the file.
3. Start `npm start` in the background.
   Check: `curl -s http://127.0.0.1:4870/api/credits` prints a `balance` that is a number. `"balance":null` means the key is wrong or missing, or Kie cannot be reached.
4. Generating costs the user money. Never start a generation yourself without asking.

The library is in `.wrangler/library`. Never delete it without asking.

## Put it on the user's Cloudflare (only if they ask)

1. The user signs in: `npx wrangler login`. R2 must be switched on in their dashboard.
2. `npx wrangler d1 create prismatelier`, then replace `YOUR_D1_DATABASE_ID` in `wrangler.jsonc` with the id it prints. Leave the bindings `DB` and `FILES` and `preview_database_id` as they are. Do not commit the id.
3. `npx wrangler r2 bucket create prismatelier-files`
4. The user types the secrets themselves: `npx wrangler secret put KIE_API_KEY` and `npx wrangler secret put APP_PASSWORD` (at least 12 characters).
5. `npm run deploy`. It refuses to run while the id or a secret is missing.
   Check: `curl -s https://<their address>/api/session` prints `"state":"login"`, and `curl -s -o /dev/null -w '%{http_code}' https://<their address>/api/generations` prints `401`. `"state":"setup"` means the password is missing or too short.

Never set `LOCAL` on Cloudflare.

## Remove it

Stop the process and delete the repository folder. Ask first: the user's library is inside it. On Cloudflare: `npx wrangler delete`, then delete the database and the bucket.

## Work on the code

- `npm run typecheck`, `npm run build`, `npm test`.
- Hot reload: keep `npm run demo` running and start `npm run dev`; open http://127.0.0.1:4871.
- Add a model: one entry in `shared/models.ts`. Its settings come from Kie.
- Schema changes: a new file in `migrations/`, never a change to an existing one.
- `demo/fake-kie.mjs` stands in for Kie. A prompt with the word "fail" produces an error.
- `demo/art` draws the samples again. It needs Google Chrome, ffmpeg and `npm install --no-save playwright-core`.
- Never log or print keys, and never send the Kie key to the browser.
