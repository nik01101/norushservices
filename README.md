# No Rush Services

Website and booking system for **No Rush**, a New York City company that offers furniture assembly, mounting, trash removal and local moving.

Customers pick a service and book an open time. The business confirms, reschedules or cancels each booking from an admin dashboard.

**Live site:** [norushservices.com](https://norushservices.com)

![No Rush home page](docs/images/homepage.jpg)

## Contents

- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Project structure](#project-structure)
- [How it works](#how-it-works)
- [Deployment](#deployment)

## Features

**For customers**

- Three-step booking: date and time, details, review.
- Live availability: hours that are taken or switched off can't be picked.
- A dedicated moving form with pickup and drop-off addresses, floors, elevators and home size.
- Address suggestions from Google Maps.
- Emails when a booking is received, confirmed, moved or cancelled.
- Photo gallery, customer reviews and a contact form.

**For the business (`/admin/login`)**

- A panel made for the phone: today's jobs, bookings, calendar and inbox.
- Call, text or open the map for a customer in one tap.
- Confirm, cancel, reschedule or complete bookings, and search all of them.
- Add a booking by hand for customers who call, with private notes.
- Ready-made texts such as "On my way".
- Write the agreed price of each job and mark it as paid.
- See totals by week, month and service, and what is still to collect.
- See a customer's earlier bookings.
- Edit the name, price and description of each service.
- Add the panel to the phone's home screen and open it like an app.
- Set the usual hours, block one or several days, or switch single hours on and off.
- Read the messages sent from the contact form.
- An email alert for every new booking.

## Tech stack

| Area | Tools |
| --- | --- |
| App | [Next.js 15](https://nextjs.org/) (App Router), React 18, TypeScript |
| Interface | [Tailwind CSS](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), custom animated components |
| Database and login | [Cloud Firestore](https://firebase.google.com/docs/firestore), [Firebase Authentication](https://firebase.google.com/docs/auth) |
| Email | [Resend](https://resend.com/) |
| Addresses | [Google Maps Platform](https://developers.google.com/maps) |
| Hosting | [Firebase App Hosting](https://firebase.google.com/docs/app-hosting) |

## Getting started

You need [Node.js](https://nodejs.org/) 20 or later.

```bash
git clone https://github.com/nik01101/norushservices.git
cd norushservices
npm ci
npm run dev
```

Open [http://localhost:9002](http://localhost:9002).

> [!WARNING]
> `src/firebaseConfig.js` points to the live Firebase project, also when you run the site on your computer. A booking or message you send locally is real and takes a real time slot. To experiment, use your own Firebase project: change `src/firebaseConfig.js` and the project ID in `src/lib/firebase-admin.ts`.

### Environment variables

The site starts without any of these. To use address suggestions and emails locally, create a `.env.local` file in the root folder. Git ignores it; never commit keys.

| Variable | Needed for | If missing |
| --- | --- | --- |
| `GOOGLE_MAPS_API_KEY` | Address suggestions, which the booking form requires | Read from Secret Manager if you have access; otherwise bookings can't be completed |
| `RESEND_API_KEY` | Sending emails | No emails are sent |
| `RESEND_FROM_EMAIL` | Sender of the emails | Uses the No Rush bookings address |
| `ADMIN_NOTIFICATION_EMAIL` | Inbox for new booking alerts | Uses the No Rush inbox |

Emails also need server access to Firebase. App Hosting provides it; locally, sign in with an account that has access to the project:

```bash
gcloud auth application-default login
```

### Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server on port 9002 |
| `npm run build` | Creates the production build. It does not check types |
| `npm start` | Serves the production build |
| `npm run typecheck` | Checks types. It currently reports one known error, in `src/components/ui/sidebar.tsx` |

## Project structure

```text
src/
├── app/                  Pages
│   ├── book/[serviceId]/ Booking page for each service
│   ├── admin/            Login and dashboard
│   └── ...               Services, gallery, about, contact, confirmation
├── components/           Booking form, header, footer and other site components
│   ├── admin/            Screens of the admin panel
│   ├── tuls/             Custom animated components
│   └── ui/               shadcn/ui components and home page sections
├── lib/                  Bookings, emails, moving details and helpers
├── img/, fonts/, styles/ Images, fonts and extra styles
└── firebaseConfig.js     Firebase connection used by the browser
firestore.rules           Who can read and write each part of the database
apphosting.yaml           Hosting settings and environment variables
```

## How it works

### Database

| Firestore collection | Contents |
| --- | --- |
| `services` | Name, price and description of each service, for the website and emails |
| `availability/settings` | Default hours and days without service. Booking pages need this document |
| `daily_availability` | Changes for a specific day |
| `bookings` | Customer bookings |
| `booked_slots` | Hours already taken, without customer details |
| `contact_messages` | Messages from the contact form |
| `admins` | Users who can open the dashboard |

Services are edited in the admin panel, under Business. The home and services pages refresh with the change (`src/lib/service-cards.ts`). A service nobody has edited yet shows the original texts in `src/lib/pricing.ts`, which are also used if the catalog can't be read. To add a new service, also give it a photo in `src/components/ui/servicescards.tsx`.

### One booking per hour

Each active booking owns one document in `booked_slots`, named after its date and time. The booking and its slot are saved together, and `firestore.rules` refuses a second booking for the same hour. Cancelling a booking frees its hour. All times are New York time. The logic is in `src/lib/booking-slots.ts`.

### Bookings added by hand

The admin panel saves these on the server, in `src/lib/admin-actions.ts`, because `firestore.rules` only accepts requests with an email and with status `pending`. Every function there must first check that the caller is an administrator. `adminNotes` on a booking is the private note: never put it in an email. The same goes for `agreedPrice` and `isPaid`.

### Emails

The browser only sends a booking's ID. The server reads the saved booking and decides the recipient and contents. See `src/lib/booking-emails.ts` and `src/lib/email.ts`.

### Adding an administrator

1. In the Firebase console, create the user under **Authentication** and copy the user ID (UID).
2. In **Firestore**, add a document to `admins` whose ID is that UID. It can be empty.
3. Sign in at `/admin/login`.

## Deployment

**The site:** every change to `main` is published automatically by Firebase App Hosting. Work on a branch and open a pull request, and run `npm run build` before merging.

**The database rules:** these are not published with the site. After changing `firestore.rules`, publish them with:

```bash
npx firebase-tools deploy --only firestore:rules
```

If a change touches both the site and the rules, publish them close together: bookings can fail while the two don't match.

**Keys:** production keys live in Cloud Secret Manager. `apphosting.yaml` holds only their names. To set one and give the site access to it:

```bash
npx firebase-tools apphosting:secrets:set RESEND_API_KEY
npx firebase-tools apphosting:secrets:grantaccess RESEND_API_KEY --backend norushservices
```
