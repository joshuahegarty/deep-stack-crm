# Deep CRM - Frontend Documentation

## Overview

This document describes all the frontend pages and components created for the Deep CRM B2B CRM platform. The frontend is built with Next.js 14 App Router, TypeScript, and Tailwind CSS.

## Design System

- **Primary Colour**: Indigo (#4f46e5 / Tailwind indigo-600)
- **Background**: Slate-50 with white cards
- **Status Colours**:
  - Green (#22c55e) = Complete/Good/Active
  - Amber (#f59e0b) = In-Progress/Warning
  - Red (#ef4444) = Bad/Error/Churned
- **Typography**: Inter font family
- **Language**: UK English (colour, organisation, etc.)
- **Currency**: GBP (£)

## Project Structure

```
src/
├── app/
│   ├── layout.tsx                 # Root layout with sidebar
│   ├── globals.css                # Global styles
│   ├── page.tsx                   # Dashboard
│   ├── login/page.tsx             # Login page
│   ├── register/page.tsx          # Registration page
│   ├── contacts/
│   │   ├── page.tsx               # Contacts list
│   │   ├── new/page.tsx           # Create contact
│   │   └── [id]/page.tsx          # Contact detail
│   ├── companies/
│   │   ├── page.tsx               # Companies list
│   │   ├── new/page.tsx           # Create company
│   │   └── [id]/page.tsx          # Company detail
│   ├── deals/
│   │   ├── page.tsx               # Deals (kanban + list view)
│   │   ├── new/page.tsx           # Create deal
│   │   └── [id]/page.tsx          # Deal detail
│   ├── activities/
│   │   ├── page.tsx               # Activities list
│   │   └── new/page.tsx           # Log activity
│   └── settings/page.tsx          # Settings
├── components/
│   ├── sidebar.tsx                # Main navigation sidebar
│   ├── page-header.tsx            # Reusable page header
│   ├── stat-card.tsx              # Dashboard stat card
│   ├── badge.tsx                  # Status badge
│   ├── empty-state.tsx            # Empty state placeholder
│   ├── modal.tsx                  # Modal dialog
│   └── data-table.tsx             # Reusable data table
└── types/
    └── index.ts                   # TypeScript type definitions
```

## Core Components

### Sidebar (`src/components/sidebar.tsx`)

Fixed left sidebar with navigation. Features:
- Logo with "Deep CRM" branding
- Navigation links: Dashboard, Contacts, Companies, Deals, Activities, Settings
- Active link highlighting in indigo
- User section at bottom
- Dark slate-900 background

### Page Header (`src/components/page-header.tsx`)

Reusable header component for all pages:
- Page title
- Optional subtitle
- Optional action button slot
- Bottom border separator

### Stat Card (`src/components/stat-card.tsx`)

Dashboard statistics card:
- Icon on right
- Label and value
- Optional change indicator (up/down with %)
- White background with subtle shadow

### Badge (`src/components/badge.tsx`)

Status indicator badges:
- Variants: success (green), warning (amber), error (red), info (indigo), neutral (grey)
- Sizes: small and medium

### Empty State (`src/components/empty-state.tsx`)

Placeholder for empty data:
- Icon, title, and description
- Optional action button

### Modal (`src/components/modal.tsx`)

Reusable dialog component:
- Overlay with transparency
- Header with close button
- Configurable sizes (sm, md, lg)
- Click outside to close

### Data Table (`src/components/data-table.tsx`)

Reusable table component:
- Column configuration with custom renderers
- Hover effects on rows
- Optional click handler
- Loading skeleton state
- Sortable columns (prepared)

## Pages

### Dashboard (`src/app/page.tsx`)

Main dashboard page showing:
- **Stat Cards Row**: Total Contacts, Total Companies, Active Deals, Pipeline Value (£)
- **Deals by Stage**: Breakdown of deals across pipeline stages
- **Upcoming Tasks**: Next 7 days of activities with overdue highlighting
- **Recent Activity**: Latest 5 activities with icons
- Loading and error states

### Contacts

#### List Page (`src/app/contacts/page.tsx`)
- Search bar for filtering
- Table with Name, Email, Company, Status (colour-coded badges), Created date
- Status colours: ACTIVE=green, LEAD=amber, CUSTOMER=green, CHURNED=red, INACTIVE=grey
- "Add Contact" button
- Click row to view detail

#### Create Page (`src/app/contacts/new/page.tsx`)
- Form fields: firstName, lastName, email, phone, jobTitle, source dropdown
- Save and Cancel buttons
- POST to `/api/contacts`

#### Detail Page (`src/app/contacts/[id]/page.tsx`)
- Contact info card with email, phone, job title
- Status badge
- Company link (clickable)
- Source information
- Created date
- Activities section (placeholder)

### Companies

#### List Page (`src/app/companies/page.tsx`)
- Search bar
- Table with Name, Industry, Size (badge), City, Created date
- Size variants: SOLE_TRADER, SMALL, MEDIUM, LARGE, ENTERPRISE
- "Add Company" button

#### Create Page (`src/app/companies/new/page.tsx`)
- Form fields: name, website, industry, size dropdown, address, city, postcode, country, phone, description
- Country dropdown with default "United Kingdom"

#### Detail Page (`src/app/companies/[id]/page.tsx`)
- Company info with website link, phone, address
- Industry and company size details
- Description (if present)
- Contacts section (placeholder)
- Deals section (placeholder)
- Activities section (placeholder)

### Deals

#### List Page (`src/app/deals/page.tsx`)
- **Kanban View** (default):
  - Columns for each pipeline stage
  - Draggable deal cards
  - Card styling: left border colour-coded by stage
  - Won deals = green border, Lost deals = red border
  - Shows title, company, value (£), probability (%)
  - Drop to change stage
- **List View**:
  - Toggle button between Kanban/List
  - Table with Title, Company, Value (£), Stage, Probability (%)
- "Add Deal" button

#### Create Page (`src/app/deals/new/page.tsx`)
- Form fields: title, value with £ prefix, probability (%), expectedCloseDate, stageId dropdown, description
- Currency fixed to GBP

#### Detail Page (`src/app/deals/[id]/page.tsx`)
- Deal value with currency
- Probability percentage
- Company link
- Current stage dropdown (editable)
- Expected close date
- Owner name
- Description
- Activities section (placeholder)

### Activities

#### List Page (`src/app/activities/page.tsx`)
- Filter dropdown by type (Call, Email, Meeting, Task, Note, Follow Up)
- Table with:
  - Type (with icon and badge)
  - Subject
  - Related To (contact name or company)
  - Due Date (with "Overdue" label in red if past due)
  - Status badge (green=Completed, amber=Pending)
- "Log Activity" button

#### Create Page (`src/app/activities/new/page.tsx`)
- Form fields: type (dropdown), subject, description, dueDate, contactId, companyId, dealId
- All relation fields are optional

### Settings (`src/app/settings/page.tsx`)

- **Pipeline Stages Section**: Lists all pipeline stages in order with type (Standard/Won/Lost)
- **General Settings**: Placeholder sections for Organisation Details, User Management, Integrations (all marked "Coming soon")

### Authentication Pages

#### Login Page (`src/app/login/page.tsx`)
- Centred card layout with gradient background
- Email and password fields
- Demo credentials info box
- Link to registration

#### Register Page (`src/app/register/page.tsx`)
- Full name, email, password, confirm password fields
- Password validation (minimum 8 characters)
- Link to login

## Data Types

All TypeScript interfaces are defined in `src/types/index.ts`:

- `Contact`: firstName, lastName, email, phone, jobTitle, status, source, companyId, ownerId
- `Company`: name, website, industry, size, address, city, postcode, country, phone, description, ownerId
- `Deal`: title, value, currency, probability, expectedCloseDate, stageId, ownerId, companyId
- `Activity`: type, subject, description, dueDate, contactId, companyId, dealId, ownerId
- `PipelineStage`: name, order, colour, isWon, isLost
- `User`: email, name, role, avatar, isActive

## Styling Features

- **Responsive Design**: Mobile-first approach with grid and flexbox
- **Colour Coding**: Status indicators use UK colour preferences (red=bad, amber=warning, green=good)
- **Loading States**: Skeleton animations during data fetches
- **Error Handling**: Error messages in red boxes
- **Transitions**: Smooth hover effects and colour transitions
- **Dark Sidebar**: Slate-900 background with light text and indigo highlights
- **Light Content**: Slate-50 background with white cards

## Navigation

All navigation uses Next.js Link component and router.push() for proper SPA behavior.

### Sidebar Navigation (visible on all pages except auth)
- Dashboard (/)
- Contacts (/contacts)
- Companies (/companies)
- Deals (/deals)
- Activities (/activities)
- Settings (/settings)

### Internal Navigation
- List pages → Detail pages: onClick row
- Create buttons → New pages: /contacts/new, /companies/new, etc.
- Related entities: Links to associated companies, contacts, etc.

## API Integration

The frontend consumes the following API endpoints:

```
GET  /api/dashboard
GET  /api/contacts?search=...
POST /api/contacts
GET  /api/contacts/[id]
GET  /api/companies?search=...
POST /api/companies
GET  /api/companies/[id]
GET  /api/deals?grouped=true
POST /api/deals
GET  /api/deals/[id]
PATCH /api/deals/[id]
GET  /api/activities
POST /api/activities
GET  /api/pipeline-stages
POST /api/users
```

## Dependencies

- `next`: 16.2.2
- `react`: 19.2.4
- `typescript`: ^5
- `tailwindcss`: ^4
- `lucide-react`: ^1.7.0 (icons)
- `date-fns`: ^4.1.0 (date formatting)

## Installation & Setup

1. Install dependencies:
```bash
npm install
```

2. Generate Prisma client:
```bash
npx prisma generate
```

3. Set up environment variables in `.env`

4. Run development server:
```bash
npm run dev
```

5. Open http://localhost:3000

## Future Enhancements

- Authentication integration with NextAuth
- Advanced filtering and search
- Batch actions for contacts/companies/deals
- Custom field management
- Activity attachments
- Notes/comments system
- Email templates
- Reporting and analytics
- User permissions system
- API documentation
