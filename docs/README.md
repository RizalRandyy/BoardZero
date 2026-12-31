# BoardZero documentation

Technical documentation of BoardZero 1.0.0. New to the project? Read the [Project overview](01-project-overview.md), the [Installation guide](04-installation-setup.md) and the [System architecture](02-system-architecture.md), in this order.

## Getting started

| Document | Contents |
| --- | --- |
| [01 Project overview](01-project-overview.md) | Purpose, users, scope, what is excluded |
| [03 Technology stack](03-technology-stack.md) | Dependencies, versions, where they are used |
| [04 Installation and setup](04-installation-setup.md) | Requirements, commands, environment variables |

## Architecture

| Document | Contents |
| --- | --- |
| [02 System architecture](02-system-architecture.md) | Layers, stores, data flow, external services |
| [05 Application structure](05-application-structure.md) | Folders and important files |
| [06 Design system](06-design-system.md) | Colors, typography, components, layouts |

## Core features

| Document | Contents |
| --- | --- |
| [07 Chessboard system](07-chessboard-system.md) | Board, rules, moving, navigation, undo |
| [08 Stockfish engine](08-stockfish-engine.md) | Worker, UCI, lifecycle, caching, upgrades |
| [09 Analysis workspace](09-analysis-workspace.md) | Engine panel, variations, graph |
| [10 Game Review](10-game-review.md) | Process, results, export |
| [11 Move classification](11-move-classification.md) | Every category with its exact rule |
| [12 Accuracy methodology](12-accuracy-methodology.md) | Formula, example, interpretation |
| [13 Opening Explorer](13-opening-explorer.md) | Data source, names, search |
| [16 Settings and preferences](16-settings-preferences.md) | All settings with defaults |

## Storage and data

| Document | Contents |
| --- | --- |
| [14 Local history and storage](14-local-history-storage.md) | IndexedDB schema, saving, searching |
| [15 PGN and FEN management](15-pgn-fen-management.md) | Import, export, validation, errors |
| [17 Backup and restore](17-backup-restore.md) | Instructions and file format |

## Analytics and privacy

| Document | Contents |
| --- | --- |
| [18 Owner analytics](18-owner-analytics.md) | PostHog setup, events, dashboard |
| [19 Privacy and security](19-privacy-security.md) | Data, consent, keys, external services |

## Development and testing

| Document | Contents |
| --- | --- |
| [20 Testing guide](20-testing-guide.md) | Unit, browser and manual tests |
| [22 Troubleshooting](22-troubleshooting.md) | Common problems and solutions |

## Deployment and maintenance

| Document | Contents |
| --- | --- |
| [21 Deployment guide](21-deployment-guide.md) | Vercel, caching, updates, domains, limits |
| [23 Third-party licenses](23-third-party-licenses.md) | Licenses and obligations |
| [24 Known limitations](24-known-limitations.md) | Limits, known issues, unsupported features |

## Moved documents

These older addresses still exist, because comments in the code refer to them: [ANALYTICS.md](ANALYTICS.md), [DEPLOYMENT.md](DEPLOYMENT.md), [REVIEW_METHOD.md](REVIEW_METHOD.md).

## Keeping the documentation correct

| Change | Update |
| --- | --- |
| Dependency version | 03, 23, `THIRD_PARTY.md` |
| `RULES` in `src/review/categories.ts` | 11, 12 |
| Engine version | 08, 21, 23, `THIRD_PARTY.md` |
| Setting | 16 |
| Analytics event | 18 |
| Database or backup format | 14, 17 |
