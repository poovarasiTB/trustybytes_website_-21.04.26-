# TrustyBytes Website - Web App

## Project Overview

This is the **web frontend application** for the TrustyBytes corporate website, built with **Astro 5.x**. It serves as a marketing and informational site for an enterprise digital solutions company, featuring:

- **Dynamic content** fetched from a headless CMS (Payload CMS at `PAYLOAD_URL`)
- **92 static pages** generated at build time including services, insights, case studies, careers, and corporate information
- **Block-based page composition** allowing flexible content layouts
- **Dark/Light theme** toggle with localStorage persistence
- **API endpoints** for contact form submissions
- **Mega navigation menus** with comprehensive site structure

### Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Astro App     │────▶│  Payload CMS     │────▶│   Database      │
│   (This App)    │     │  (localhost:3000)│     │   (MongoDB/PG)  │
└─────────────────┘     └──────────────────┘     └─────────────────┘
        │
        ▼
┌─────────────────┐
│   Static HTML   │
│   /dist/        │
└─────────────────┘
```

## Tech Stack

| Category | Technology |
|----------|------------|
| **Framework** | Astro 5.x |
| **Language** | TypeScript (strict mode) |
| **Styling** | Custom CSS with CSS Variables |
| **CMS Integration** | Payload CMS (REST API) |
| **Node Version** | >=22.12.0 |

## Project Structure

```
apps/web/
├── src/
│   ├── components/       # Astro components
│   │   ├── blocks/       # Page building blocks (Hero, CTA, FAQ, etc.)
│   │   └── *.astro       # Shared components (Header, Footer, Chatbot)
│   ├── layouts/          # Layout templates
│   ├── lib/              # Utility modules
│   │   ├── payload.ts    # CMS API client
│   │   └── serializeLexical.ts
│   ├── pages/            # Page routes
│   │   ├── api/          # API endpoints
│   │   ├── [...slug].astro  # Dynamic page router
│   │   └── 404.astro
│   ├── styles/           # Global CSS
│   └── utils/            # Helper functions
├── public/               # Static assets
├── dist/                 # Build output
├── astro.config.mjs      # Astro configuration
├── package.json          # Dependencies & scripts
├── tsconfig.json         # TypeScript configuration
└── .env                  # Environment variables
```

## Building and Running

### Prerequisites

- Node.js >= 22.12.0
- Payload CMS running (for dynamic content)

### Commands

```bash
# Install dependencies
npm install

# Start development server (localhost:4321)
npm run dev

# Build for production (generates static files to ./dist/)
npm run build

# Preview production build locally
npm run preview

# Astro CLI commands
npm run astro -- <command>
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PAYLOAD_URL` | URL of the Payload CMS backend | `http://localhost:3000` |

## Key Features

### Dynamic Page Generation

The `[...slug].astro` page fetches content from Payload CMS and generates static pages at build time:

- **Home page**: Mapped from `slug = "home"` to root path `/`
- **Content types**: Services, Insights, Case Studies, Team, Testimonials, Pages
- **Block rendering**: Pages composed of reusable content blocks

### Content Blocks

Available block components in `src/components/blocks/`:

- `Hero.astro` - Hero sections
- `FeatureGrid.astro` - Feature listings
- `ExpertsGrid.astro` - Team/expert grids
- `CTA.astro` - Call-to-action sections
- `FAQ.astro` - FAQ sections
- `ProcessSteps.astro` - Step-by-step processes
- `Quote.astro` - Testimonial quotes
- `LinkCardGrid.astro` - Link card grids
- `RichText.astro` - Rich text content
- `Careers.astro` - Career listings
- `RenderBlocks.astro` - Block router component

### API Endpoints

- `POST /api/contact` - Handles contact form submissions, stores in Payload CMS

### Theme System

Dual theme support (light/dark) using CSS custom properties:

- Toggle button in header
- Preference stored in `localStorage`
- Applied via `data-theme` attribute on `<html>`

## Development Conventions

### Code Style

- **TypeScript**: Strict mode enabled (`astro/tsconfigs/strict`)
- **Module system**: ES Modules (`"type": "module"`)
- **File naming**: PascalCase for components, kebab-case for pages

### Component Patterns

- Astro components use `.astro` extension
- Frontmatter imports at top, followed by template
- Props typed via TypeScript interfaces

### CSS Conventions

- CSS custom properties for theming
- BEM-like naming for complex components
- Global styles in `src/styles/global.css`
- Theme variables defined in `:root` and `[data-theme="dark"]`

### VS Code Extensions

Recommended extension (configured in `.vscode/extensions.json`):

- `astro-build.astro-vscode` - Astro language support

## CMS Integration

The `src/lib/payload.ts` module provides typed access to Payload CMS collections:

```typescript
// Available fetch functions
getServices()      // Service offerings
getInsights()      // Blog/insight articles
getCaseStudies()   // Client case studies
getTeam()          // Team members
getTestimonials()  // Client testimonials
getPages()         // All pages
getPageBySlug()    // Page by slug
```

## Build Output

Production builds generate **static HTML files** in `./dist/`:

- Output mode: `static`
- Format: `directory` (clean URLs without `.html`)
- 92 pages generated (~1.4s build time)

## Troubleshooting

### Build Errors

Check the following log files for recent build attempts:
- `build_success.log` - Last successful build
- `build_error.log` - Last failed build
- `build_error_v5.log` - Astro v5 specific errors

### Common Issues

1. **CMS Connection**: Ensure Payload CMS is running at `PAYLOAD_URL`
2. **Missing Content**: Verify CMS collections have published content
3. **Theme Issues**: Check localStorage and `data-theme` attribute
