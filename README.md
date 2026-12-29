# UGCMarket

Marketplace connecting brands with content creators in Azerbaijan. Next.js 16 + Supabase.
Rules for humans and AI agents: [AGENTS.md](./AGENTS.md). Product docs: the UgcMarket Obsidian wiki.

## Setup

```bash
corepack enable                              # once per machine: uses the pnpm version pinned in package.json
pnpm install
cp .env.example .env.local                   # fill in keys (see Database below)
pnpm dev                                  # http://localhost:3000 → /az
```

Admins work in the separate admin app (`ugcmarket-admin`, admin.ugcmarket.az): create one there with `pnpm admin:create <email>`.

**Package manager: pnpm only.** `npm install` is blocked (`devEngines`). Add packages with `pnpm add <pkg>`.
Dependency install scripts must be approved in `pnpm-workspace.yaml` → `allowBuilds`.

## Database (Supabase)

**The live database** runs on our own server (self-hosted Supabase). Needs SSH access: put `DB_SSH=user@host` in
`.env.local` (ask a founder for the address, it is never committed), then:

```bash
pnpm db:status                            # which migrations are not applied yet, changes nothing
pnpm db:push                              # backup, list, typed "yes", then applies them to the LIVE database
pnpm db:types:remote                      # regenerate src/types/database.ts
```

**A local database (needs Docker Desktop):** runs the same Supabase stack on your machine, free and offline.

```bash
pnpm db:start                             # prints local URL + keys for .env.local
pnpm db:reset                             # applies migrations
pnpm db:types
```

## Structure

See AGENTS.md → Folder map. API: `src/app/api/*` → `src/server/services/*`. UI: `src/app/[locale]/*` + `src/features/*`.
