# Diamond Mods — Private Download Portal

## What's included
- `index.html` — portal page
- `style.css` — custom dark purple/black theme
- `app.js` — sign-in, member archive, admin upload/delete, signed downloads
- `config.js` — your Supabase project URL and anon key
- `assets/diamond-mods-background.jpg` — the artwork you supplied
- `supabase-setup.sql` — database tables and security policies

## 1) Create the Supabase project
1. Visit https://supabase.com/ and create a project.
2. In Project Settings → API, copy the Project URL and `anon` / publishable key.
3. Paste them into `config.js`. Never put a `service_role` key in this website.
4. In Storage, create a bucket named `diamond-downloads` and make sure **Public bucket is OFF**.
5. Open SQL Editor and run `supabase-setup.sql`.

## 2) Create member accounts
1. In Supabase → Authentication → Users, create/invite member accounts.
2. Public sign-ups are not enabled by this portal; only accounts you create/invite can sign in.
3. After creating your own account, run the final UPDATE statement at the bottom of `supabase-setup.sql`, replacing the email with your login email. This promotes your account to admin.
4. Members stay as `member`; only your admin account sees upload/remove controls.

## 3) Publish with GitHub Pages
1. Create a GitHub repository, e.g. `diamond-mods-portal`.
2. Upload all files and the `assets` folder, keeping the folder structure intact.
3. In the repository, open Settings → Pages.
4. Under Build and deployment, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish. The address will look like:
   `https://YOUR-GITHUB-USERNAME.github.io/diamond-mods-portal/`

## Important security notes
- GitHub Pages hosts the public frontend. It does not make the source code or URL private.
- The actual file bucket is private. Authentication and Supabase Row Level Security protect the file index and storage.
- Anyone who knows the website URL can see the sign-in screen, but cannot download files without an authorized account.
- Signed download links expire after 60 seconds.
- The Supabase anon/publishable key is designed for browser use only when the security policies are configured correctly. Never publish a service-role key or passwords.
- This starter is a working frontend template, but it will not authenticate or store files until you complete the Supabase setup and enter your project values in `config.js`.
