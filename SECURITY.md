# Security policy

## Reporting a vulnerability

Please don't post the details of a security problem in a public issue. Report it privately instead, through [private vulnerability reporting](https://github.com/Kirt22/SwipeUI/security/advisories/new) on this repository or by email to [security@swipeui.app](mailto:security@swipeui.app).

Tell us what's affected (a component, the CLI, the MCP server or the registry at swipeui.app), the version, how to reproduce it and the impact you see. We acknowledge reports within two business days and keep you updated until the problem is fixed. If you'd like, we credit you when the fix ships.

## Supported versions

| Part           | Supported                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Components     | The latest version of each, named in the first line of every file (`// swipeui:<item>@<version>`) |
| `@swipeui/cli` | The latest release                                                                                |
| `@swipeui/mcp` | The latest release                                                                                |

Fixes ship as new versions. `npx @swipeui/cli add <item> --overwrite` installs the latest version of a component.

## Scope

In scope: the source in this repository, the `@swipeui/cli` and `@swipeui/mcp` packages on npm, and the registry they read at swipeui.app. Out of scope: problems in third-party packages, which belong upstream, and findings that need an already compromised device or development machine.
