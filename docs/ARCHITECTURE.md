# Customer architecture and contribution guide

## Audit of the staging branch

The starting commit was `ff0ddba`. Customer already had feature screens, repository contracts, Laravel adapters and tests. Business rules, device access and test fixtures shared a general library folder. State providers and hooks lived outside the features that owned them. The lint and NativeWind file lists missed parts of the mobile source. A release test incorrectly required production URLs for staging.

The migration preserves the 77 Expo Router entries, including layouts, groups and dynamic parameters. Agent and Driver register their own React Native roots. Customer uses file-based routing, so `src/app` is reserved for route exports. Startup composition lives in `src/bootstrap` to prevent providers becoming routes.

## Source boundaries

| Location | Responsibility | Local dependencies |
| --- | --- | --- |
| `src/app` | Expo Router entry files and deep links | Bootstrap and features |
| `src/bootstrap` | Splash, fonts, error handling, provider order and navigation | Bootstrap, features and lower layers |
| `src/features` | Screens, feature components, hooks, state and query coordination | Features, shared, infrastructure, domain |
| `src/domain` | Contracts, business rules, calculations and validation | Domain only |
| `src/infrastructure` | Laravel repositories, HTTP, configuration, storage, device services, telemetry and demo fixtures | Infrastructure and domain |
| `src/shared` | Mobile UI, theme, layout and runtime hooks | Shared only |
| `tests` | Contracts, regression suites, route inventory and architecture checks | Source and test helpers |
| `scripts` | Build checks, development tools and startup tests | Project tooling |

The root `shared` folder belongs to existing server contracts. Keep it separate from mobile `src/shared`. Server, database migrations, assets, Expo projects and signing configuration are outside this restructuring. The existing tRPC client imports only its server router type. Root theme configuration supplies shared color tokens.

## Tracing a change

- **Sign-in** starts in `src/features/auth/screens/auth/phone-screen.tsx`. The auth state provider selects the repository, which calls the Laravel adapter. Session persistence uses the existing storage keys. Test both restart and logout on a phone.
- **Local delivery** starts in `src/features/booking/screens/local-delivery`. Drafts belong to booking state. The submit hook calls the booking repository. Review the request contract in `src/infrastructure/laravel/laravel-booking-adapter.ts` before changing either end of the API.
- **Maps and permissions** use navigation components, the domain geometry helpers, and adapters under `src/infrastructure/maps` and `src/infrastructure/device`. Test Android API 32 and 33 or later when changing notification permissions.
- **Data access** starts with `src/infrastructure/repositories/index.ts`. Keep the live repository registry separate from demo adapters. Existing billing fallback data and some tracking and draft helpers still reference demo fixtures. Resolve those dependencies with their owning feature before enabling live operational workflows.

## Adding a screen

1. Put the implementation in the owning feature. Add a small route export and update `tests/customer-routes.json` for an intentional URL change.
2. Keep I/O in infrastructure and validate business rules in domain tests. Place platform siblings beside the default file and import without a platform suffix.
3. Use the project-root alias `@/src/` for cross-layer imports. Preserve root asset paths. NativeWind scans the full source tree.
4. Run `pnpm run check:architecture`, `pnpm run release:audit`, `pnpm run lint` and `node test-device.cjs --check`. Export Android and iOS bundles using the device QA environment. Verify deep links, keyboard layout and sessions on devices.
5. Update the [master checklist](../MASTER-CHECKLIST.md) with actual evidence. Keep synthetic backend results separate from on-device observations.

## Migration notes

Historical assessments are under `docs/audits`. Paths in them refer to the revisions they describe. The local working copy included additional booking-history and draft changes absent from both GitHub branches at audit time. They were kept separate. Port them using the new feature paths, recheck scheduled pickup semantics against Laravel, and test account switching and uncertain submissions before closing those checklist items.
