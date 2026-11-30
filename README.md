# Welcome to your Lovable project

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Open your project in the [Lovable editor](https://lovable.dev) and keep building.

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: connect the project to GitHub and every change made in Lovable is committed straight to your repository.
- **Full ownership**: this code is yours. Push to your repository and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Built with

- TanStack Start
- TypeScript
- React
- Tailwind CSS

## Deploy to Vercel

Import the repository with its root as the project directory. The root
`vercel.json` selects the build command and static output directory; Nitro's
Vercel preset also generates `.vercel/output/config.json` and server functions
so direct links and refreshes reach TanStack Start with their original path.

Remove any previous dashboard overrides for the framework, build command, or
output directory, and remove catch-all rewrites to `/index.html`. This is a
TanStack Start app, not a React Router SPA; serving an index file for every URL
bypasses the server router. There is no `App.tsx`, custom base path, or basename.

Set the app's existing `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and
`VITE_SUPABASE_PROJECT_ID` environment variables in Vercel using the values
from your local configuration. Do not commit private credentials. For Google
sign-in, allow your Vercel domain as an authentication redirect URL in Lovable
Cloud. Redeploy after changing build settings or environment variables.

Lovable deployments continue to use the platform's own deployment preset.
