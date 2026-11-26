# Task Manager – Practical Assignment 1

A public, login-free **Task Manager** web application built with HTML, CSS, Vanilla JavaScript, and the Supabase REST API, designed for GitHub Pages deployment and Pull Request team collaboration.

## Student Information

- **Student ID:** `68899`

## Project Links

- **GitHub Repository:** https://github.com/MuhammadjonNegmatov68899/vistula-task-manager
- **Deployed Application (GitHub Pages):** https://MuhammadjonNegmatov68899.github.io/vistula-task-manager/

## Technologies Used

- **HTML5** – Semantic structure and accessible form/list markup
- **CSS3** – Responsive layout, light/dark color scheme support, and status/completion styling
- **Vanilla JavaScript (ES6+)** – `fetch()` integration with the Supabase PostgREST API and safe DOM rendering
- **Supabase PostgreSQL & REST API** – Persistent task storage with Row Level Security (RLS)
- **Git, GitHub & GitHub Pages** – Version control, Pull Request workflow, and static hosting

## Database Structure

The application uses a PostgreSQL table named `tasks` in Supabase:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `BIGINT` | `PRIMARY KEY`, auto-generated identity | Unique task identifier |
| `title` | `TEXT` | `NOT NULL` | Task title |
| `description` | `TEXT` | Optional (nullable) | Additional task details |
| `completed` | `BOOLEAN` | `NOT NULL`, `DEFAULT FALSE` | Completion status |

Row Level Security (RLS) is enabled on `public.tasks` with demonstration policies allowing public `SELECT`, `INSERT`, `UPDATE`, and `DELETE` operations via the `anon` and `authenticated` roles.

## How to Configure Supabase

1. Create a separate **demonstration** Supabase project (do not reuse a production database).
2. Open the **SQL Editor** in your Supabase dashboard and run the contents of [`database.sql`](./database.sql) to create the `tasks` table, enable RLS policies, and insert starter test data.
3. Open **Project Settings → API Keys** (or **API**) in Supabase and copy:
   - Your **Project URL** (`https://YOUR_PROJECT_REF.supabase.co`)
   - Your **Publishable / anon public key**
   > **Security note:** Never use or commit `service_role` keys, secret keys, or database passwords in `config.json` or any frontend file.
4. Update [`config.json`](./config.json) with your project values:

```json
{
  "supabaseUrl": "https://YOUR_PROJECT_REF.supabase.co",
  "supabasePublishableKey": "YOUR_SUPABASE_PUBLISHABLE_KEY",
  "tableName": "tasks"
}
```

## How to Run Locally

Because `app.js` loads `config.json` using `fetch('./config.json')`, opening `index.html` directly via `file://` will be blocked by browser CORS rules. Run a local static web server from the project root instead:

```bash
# Option 1: Python 3
python3 -m http.server 8000

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8000` in your browser.

## Merged Pull Requests (Team Collaboration)

- **Incoming Merged Pull Request (partner contribution to this repository):** `PENDING_INCOMING_PR_LINK`
- **Outgoing Merged Pull Request (my contribution to partner repository):** `PENDING_OUTGOING_PR_LINK`
