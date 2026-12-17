# Jayi

A browser-based movie, series and anime library with genre and collection filters, a release calendar, My List and viewing history. Jayi opens directly without accounts. Anyone with the site URL can use it.

## Run locally

Use Node.js 24 to match the Vercel runtime. The app has no npm dependencies.

```sh
npm start
```

Open [Jayi on this computer](http://127.0.0.1:4392/). On Windows you can also double-click **Start jayi.cmd**. For a trusted private network, **Start for Wi-Fi.cmd** displays the address to open on other devices.

## Deploy from GitHub to Vercel

1. Push the source files to [zayhub13/moviewatcher](https://github.com/zayhub13/moviewatcher). Keep local media, credentials and environment files out of Git.
2. In Vercel, connect the repository to the project. For a new project, choose **Add New → Project** and import the repository. Use the repository root (the folder containing `vercel.json`) and **Other** for the framework preset.
3. Keep the build settings from `vercel.json`. The build runs `npm run build` and outputs the five browser assets to `dist`. Vercel serves the Node function from `api/sources.js` separately. No environment variables are required.
4. Test the preview URL, including **Calendar**, **Movies → Genres → Horror** and **Anime**. The deployed site is open to visitors unless you enable access controls at the host.

The browser uses hash-based routes, so opening a link such as `#movies/genre/Horror` does not require a catch-all rewrite. A static-only host can serve the contents of `dist`, but the optional server lookup requires a Node server or Vercel Functions.

## Checks

```sh
npm test
npm run build
```

## Storage and providers

Saved titles, preferences and watch history stay in local storage for the current browser profile and site address. They do not transfer automatically from localhost to a deployed domain. Anyone sharing that browser profile can see its library.

Jayi hosts no media files. Aniweeb opens first for anime. Jayi skips detected third-party fallback players and restricts pop-ups. Some episodes may be unavailable, and ads within the stream can still appear. Its embedded player does not report position or support Jayi's autoplay feature. BingeAPI and Direct are available as alternatives. Third-party services can be unavailable or restrict playback on certain domains. Only use and publish content you have permission to distribute.

See [the local guide](Read%20me.txt) for controls, catalog sources and credits, including [TVmaze](https://www.tvmaze.com/api) data under CC BY-SA.
