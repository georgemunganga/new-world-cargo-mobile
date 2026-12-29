# NWC Customer

The Customer app uses Expo Router and TypeScript. See the [master checklist](MASTER-CHECKLIST.md) for staging status and the [architecture guide](docs/ARCHITECTURE.md) for code ownership, dependency rules and release checks.

## Local development

Use Node 22.16 or a compatible newer version and pnpm 9.12.0. From the project root run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm run release:audit
pnpm run lint
node test-device.cjs --check
node test-device.cjs
```

The device command starts Metro for a compatible Expo Go client. Use an internal device-qa APK for native permissions and update testing. Use only synthetic staging accounts. Keep tokens, passwords and OTPs out of source code and reports.

The Customer, Agent and Driver projects remain independent. They share source boundaries and verification practices. Their packages, signing identities and Expo channels remain separate.
