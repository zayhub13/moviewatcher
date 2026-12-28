# Jayi

A movie, series and anime library with guest access, optional profiles, recommendations, movie comments and a release calendar. Anyone with the site URL can browse it.

## Run locally

Use Node.js 24 to match the Vercel runtime. The local server runs without installing packages.

```sh
npm start
```

Open [Jayi on this computer](http://127.0.0.1:4392/). On Windows you can also double-click **Start jayi.cmd**. For a trusted private network, **Start for Wi-Fi.cmd** displays the address to open on other devices.

The welcome page rotates movie, series and anime posters from the library’s popular charts behind the introduction. It skips missing posters and keeps a dark background if the poster services are unavailable. The covers stay still when your device requests reduced motion. Select **Start browsing** to enter the library, or bookmark [Home](http://127.0.0.1:4392/#home) to skip the entrance. The Jayi logo on Home returns to the welcome page.

## Browsing the library

**Recent popular** shows releases from the current and previous calendar years. The home rows link to the filtered Movies, Series and Anime views. Jayi uses Cinemeta and AniList rankings and includes a starter selection when live results are sparse. **Popular** keeps the all-time lists.

Anime seasons appear in the title details and beside the player. Selecting a season changes the episode list while the current video keeps playing. The last episode offers **Next season** when a sequel is available. Some titles have separate entries for each part of a season.

The built-in season index is supplemented by [AniList prequel and sequel links](https://docs.anilist.co/reference/enum/mediarelation) and [Jikan](https://docs.api.jikan.moe/). Season availability depends on the catalog. Each listing retains its own ID, episode numbers and saved progress.

## Personal library

- Open **Advanced filters** or **Surprise me** on Home. Filtering uses available rating, runtime, release, country and language metadata. A title with missing data is excluded when that filter is active. For you uses your profile's viewing history, saved titles and genres.
- Use the status menu in a title's details to organize My List. Check the release calendar for upcoming episodes. A release date does not guarantee playback.
- Open **Watch order** on an anime to see known seasons and related movies, OVAs and specials in release order. Extra entries depend on AniList. The guide does not change player episode numbering.
- Use the profile icon and choose **Manage profiles** to add a profile or switch viewers. The profile page also has account access, spoiler protection and title requests.
- **My List** groups saved titles, watch history and statistics. Use the **All saved** menu to filter by watch status. Watch time is an estimate based on player events since this update.
- Sign in on two devices connected to the same database to sync a profile. **Sync now** checks for changes immediately. Guest libraries stay on their own devices. Profiles under one account are shared with everyone signed in to that account.
- Reviews and movie comments are public under your username. Open **Comments** in a movie’s details or scroll below the player. Guests can read comments. Sign in to post.
- Each account gets one comment per movie across all profiles, even after removal. Comments can contain up to 500 characters. The server filters links and blocks repeated text across movies for ten minutes. It allows five posting attempts per account and 40 per known network address per ten minutes.

## Playback tools

Luna and Direct use the built-in video element. Picture-in-picture requires browser support. **Skip times** lets you enter opening and closing intervals in seconds per episode. For supported anime, Jayi also requests community timings from [AniSkip](https://api.aniskip.com/). External frames use their own video controls.

## Server and site owner

The Windows launchers and `npm start` watch server files and reload them when they change. After upgrading from an older launcher, stop the old server and start it again once. On first use of the community service the local server creates `~/.jayi/library.sqlite` and `~/.jayi/owner-key.txt` under the server user's home folder. Keep that directory private and back it up with the server stopped. Set `JAYI_DATA_DIR` to change the location. No public signup receives administrator privileges automatically.

Open **Profile → Administration** to sign in or create an account and enter the owner key. Already signed-in users only need the key. Once unlocked, use the following sections.

- **Overview** shows seven days of visits, plays and player activity alongside the total account count. A player with no events has unknown availability.
- **Catalog** lets you find titles by name or ID, feature them on Home, hide or restore them. Select **Save catalog** to publish the changes.
- **Inbox** separates open and resolved title requests and playback reports. **Reviews** lets you remove a review and its rating. Select **Reviews → Comments** to moderate recent movie comments. Owners can also remove comments directly under a movie.
- **Settings** controls the announcement and maintenance screen. Choose **Save site settings** to apply them. Maintenance is a user-interface notice. Use hosting access controls to restrict network access.

Account passwords are salted and hashed with scrypt. Sessions use HTTP-only cookies. There is no email or password reset flow. Keep a copy of your login in a password manager. Use HTTPS for remote access. The plain HTTP Wi-Fi launcher is for trusted networks. Do not enter a password or owner key over an untrusted connection.

## Deploy from GitHub to Vercel

1. Push the source files to [zayhub13/moviewatcher](https://github.com/zayhub13/moviewatcher). Keep local media, credentials and environment files out of Git.
2. In Vercel, connect the repository to the project. For a new project, choose **Add New → Project** and import the repository. Use the repository root (the folder containing `vercel.json`) and **Other** for the framework preset.
3. Keep the build settings from `vercel.json`. The build runs `npm run build` and copies the browser assets to `dist`. Vercel serves functions in `api/` separately. For persistent account, comment and admin features, configure `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and a long random `JAYI_ADMIN_KEY` as private server environment variables and redeploy. The database adapter uses [Turso SQL over HTTP](https://docs.turso.tech/sdk/http/reference) and creates the tables on first use. Use a separate database for preview deployments. Without hosted storage, browsing and local guest profiles remain available.
4. Test the preview URL, including **Calendar**, **Movies → Genres → Horror** and **Anime**. The deployed site is open to visitors unless you enable access controls at the host.

The browser uses hash-based routes, so opening a link such as `#movies/genre/Horror` does not require a catch-all rewrite. A static-only host can serve the contents of `dist`, but the optional server lookup requires a Node server or Vercel Functions.

## Checks

Run `npm ci` first to include Vercel Analytics in a local build. Without the dependency, the local build skips analytics. Vercel builds require it.

```sh
npm test
npm run build
```

## Storage and providers

Guest data is stored in this browser. Signed-in profile data, account records, reviews, reports and movie comments use the server database. A new deployment has a separate library unless configured with the same database. The dashboard aggregates app loads, title plays and player events in daily totals, with a seven-day trending window. Expired sessions, old rate limits and totals older than 90 days are periodically purged on startup requests. Removing a comment clears its text. The database retains the title, author, timestamp and a fingerprint of the text to enforce posting limits.

Jayi hosts no media files. Anime opens in Luna. Jayi plays compatible MP4 and HLS video in its built-in player and skips external Luna player pages. If no compatible video plays, Jayi switches to Nova for that episode. Select **Luna** to retry.

Ads within a stream may still appear. Third-party services can be unavailable or restrict playback on certain domains. Only use and publish content you have permission to distribute.

See [the local guide](Read%20me.txt) for controls, catalog sources and credits, including [TVmaze](https://www.tvmaze.com/api) data under CC BY-SA.
