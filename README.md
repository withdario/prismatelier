![Prismatelier with the workbench on the left and a library of pictures, clips and music on the right](docs/hero.png)

# Prismatelier

Your own studio for AI images, video, music, voice and sound effects, running on your computer with your [Kie.ai](https://kie.ai) key.

Kie.ai offers many models behind one API key and deletes the results after 14 days. Prismatelier gives you one place to use them and keeps everything you make.

![Writing a prompt, choosing a format, generating a picture and opening it](docs/demo.gif)

## What it does

- **Five kinds of results in one place.** Images, video, music, voice and sound effects, with 23 models from OpenAI, Google, ByteDance, Alibaba, xAI, Suno, ElevenLabs and others.
- **You see the price first.** The button shows the estimated cost of the run in credits and dollars. The library shows what each result cost.
- **A model picker that tells you the weak points too.** Price, speed, how well a model writes text inside a picture, strengths and weaknesses.
- **Edit with references.** Upload pictures or use an earlier result, describe the change, and compare before and after. One click turns a picture into a video.
- **Your own library.** Every result is saved with its prompt, settings and references. Search it, reuse it, or download many results as a ZIP.
- **New settings appear by themselves.** The controls come from Kie's own description of each model.

![The model picker with prices, speed, strengths and weaknesses](docs/models.png)

![An edited picture with the before and after slider](docs/edit.png)

## Install with your coding agent

Paste this into Claude Code, Codex, Cursor or any other agent on your computer:

```text
Install Prismatelier on this computer from https://github.com/withdario/prismatelier.
Clone it, read AGENTS.md and follow the install steps there. Start with the demo.
```

## Install by hand

You need [Node.js](https://nodejs.org) 22.18 or newer.

```sh
git clone https://github.com/withdario/prismatelier.git
cd prismatelier
npm install
npm run demo
```

Open http://127.0.0.1:4870. The demo needs no key and costs nothing: a small fake Kie server on your computer answers with sample results.

For real results, get a key at [kie.ai/api-key](https://kie.ai/api-key) and put it in a file called `.dev.vars`:

```sh
cp .dev.vars.example .dev.vars   # then write your key behind KIE_API_KEY=
npm start
```

Your library is in `.wrangler/library`. Back up that folder. The demo has its own folder, `.wrangler/demo`, so the two never mix.

To use another port: `PORT=5000 npm start`

To remove everything, stop the app and delete the `prismatelier` folder.

## Dark and light

![The studio in dark colours](docs/studio-dark.png)

![The studio in light colours, making music](docs/studio-light.png)

The app follows your system. The button at the top right switches. All pictures here show the demo; its samples are drawn by the code in [`demo/art`](demo/art).

## Put it on your own Cloudflare (optional)

This lets you use the studio from your phone or another computer. You need a Cloudflare account with R2 switched on.

```sh
npx wrangler login
npx wrangler d1 create prismatelier                 # paste the id into wrangler.jsonc
npx wrangler r2 bucket create prismatelier-files
npx wrangler secret put KIE_API_KEY
npx wrangler secret put APP_PASSWORD                # at least 12 characters
npm run deploy
```

If wrangler asks whether to create a new Worker, say yes. If it offers to change the configuration file for you, say no and only paste the id.

Without a password of at least 12 characters, the deploy script stops and the server refuses every request. Your local library is not copied to Cloudflare.

## How it works

| Part | What it is |
|---|---|
| `src/` | The app: React, plain CSS |
| `worker/` | One Cloudflare Worker with Hono. It holds the key, starts Kie tasks, follows them and saves the files |
| `shared/models.ts` | The list of models with prices, strengths and weaknesses. Add a model here |
| `migrations/` | The database: Cloudflare D1, which is SQLite. Files are in R2. Both also run locally |
| `demo/` | The fake Kie server and the samples |

`npm test` checks login, generating, saving and deleting against the fake server.

## Privacy and security

- On your computer the server listens on `127.0.0.1` only, so nobody else on your network can open it. Requests sent by other websites are refused.
- Your key stays in `.dev.vars` or in Cloudflare's secrets. The browser never gets it.
- Prompts and the references you attach go to Kie.ai and to the maker of the model. Kie keeps a reference you attach for about a day at a public address that is hard to guess, so do not attach anything secret. The app itself sends nothing else: no analytics, no other server.
- On Cloudflare every page of your library needs the password. Eight wrong passwords from one address lock that address for 15 minutes.

## Limits

- Prices are estimates from Kie's price list of November 2026. The final cost comes from Kie with the result.
- Kie reports no progress, so a running tile shows the time that has passed and the usual time.
- Kie keeps results for 14 days. If the app was off while something was running, open it again within that time and it fetches the result.
- One user, one password. There are no accounts or teams.
- References are pictures of up to 25 MB.
- The app has been tested with the fake server that comes with it. If a real model behaves differently, please open an issue.

## Credits

Built with [React](https://react.dev), [Hono](https://hono.dev), [Base UI](https://base-ui.com), [TanStack Query](https://tanstack.com/query), [Lucide](https://lucide.dev) and the typeface [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk). See [THIRD_PARTY.md](THIRD_PARTY.md).

Prismatelier is not affiliated with Kie.ai or with the makers of the models.

## Licence

[MIT](LICENSE)
