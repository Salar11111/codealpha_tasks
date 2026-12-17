# CodeAlpha Project Management

Keel is a small project board for the CodeAlpha full-stack internship. Members share a project, move task cards across To do, In progress, and Done, assign work, and comment on a card. Socket.io pushes board changes and in-app notifications to the people involved.

Activity for moves, new cards, comments, and archive changes opens from the Activity button, so the columns stay at the top of the page. Each card can hold a checklist and named labels. The owner can archive a finished project. Search stays on the board; person, priority, due-date, and label filters open from Filters.

The UI is a warm amber board: a brown sidebar, gold actions, and a tinted column for To do, In progress, and Done. Type is Source Serif 4 for the name and IBM Plex Sans for the interface. The sidebar becomes a drawer on a phone.

## Screenshots

![Keel Website launch board with filters and columns](docs/board.png)

## Task checklist

| Brief requirement | Where it lives |
| --- | --- |
| Create group projects | Home page, `POST /api/projects` |
| Invite members | Board invite box, `POST /api/projects/:id/members` |
| Assign tasks | Card dialog checkboxes, `PATCH /api/projects/:id/tasks/:taskId` |
| Comment within tasks | Card dialog, `POST /api/projects/:id/tasks/:taskId/comments` |
| Auth | `/login`, `/register`, session cookie |
| Project boards and task cards | `/projects/:id`, drag a card between lists |
| Users, projects, tasks, comments | MongoDB database `codealpha_projects` |
| Notifications | Bell menu, written when you are invited, assigned, or mentioned by a comment |
| Real-time updates | Socket.io rooms `project:<id>` and `user:<id>` |

## Stack

React (Vite), React Router, dnd-kit, Socket.io client, Node.js, Express, Socket.io, Mongoose, MongoDB, JWT, bcrypt.

## Setup

Requirements: Node.js 18+ and MongoDB (local or Atlas).

```bash
npm run install:all
```

Environment lives in `server/.env`:

```bash
copy .env.example server\.env
```

| Variable | Purpose |
| --- | --- |
| `MONGO_URI` | Mongo connection string. Default database name: `codealpha_projects` |
| `JWT_SECRET` | Secret used to sign login tokens |
| `CLIENT_URL` | Frontend origin(s) allowed by CORS (`http://localhost:5175`; comma-separated for more) |
| `COOKIE_SAMESITE` | Session cookie policy: `lax` (default) or `none` for split-domain HTTPS |
| `PORT` | API port (`5003`) |

```bash
npm run seed
npm run dev
```

Open http://localhost:5175

## Demo accounts

Password for both is `password123`.

- `demo@codealpha.dev` owns the seeded “Website launch” board
- `avery@codealpha.dev` is already a member

Open the same board in a second browser (or a private window) as Avery to see a dragged card and a new comment arrive without refreshing. Assigning Avery, inviting someone, or commenting also creates a bell notification.

## API

- `POST /api/auth/register` `{ name, email, password }`
- `POST /api/auth/login` `{ email, password }`
- `PUT /api/auth/password` `{ currentPassword, newPassword }`
- `GET /api/auth/me`
- `GET /api/projects`
- `POST /api/projects` `{ name, description }`
- `GET /api/projects/:id`
- `PATCH /api/projects/:id` `{ name, description, archived }`
- `POST /api/projects/:id/members` `{ email }`
- `POST /api/projects/:id/tasks` `{ title }`
- `PATCH /api/projects/:id/tasks/:taskId` `{ title, description, assigneeIds, column, position, priority, dueDate, labels, checklist }`
- `GET /api/tasks/mine`
- `DELETE /api/projects/:id/tasks/:taskId`
- `GET /api/projects/:id/tasks/:taskId/comments`
- `POST /api/projects/:id/tasks/:taskId/comments` `{ text }`
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `POST /api/notifications/read-all`

A card also has `priority` (`none`, `low`, `medium`, `high`, `urgent`), an optional `dueDate`, and up to four `labels`. Project lists include column counts. `GET /api/tasks/mine` returns open cards assigned to you, overdue first. Assignment and comment notifications include the task id so the bell can open that card.

Socket events: client emits `join-project`. Server emits `tasks:sync`, `comment:created`, `activity:created`, and `notification:new`. `GET /api/projects/:id` includes the latest activity. `GET /api/projects?archived=1` lists archived projects.

Suggested GitHub repository name: `CodeAlpha_ProjectManagement`.
