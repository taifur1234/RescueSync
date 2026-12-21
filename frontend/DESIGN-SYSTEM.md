# RescueSync design system

The theme and shared classes live in [src/index.css](src/index.css). Use the same visual meaning across citizen, volunteer and admin screens. The [dashboard feedback components](src/components/DashboardFeedback.jsx) contain state-specific markup.

## Color and type

| Token | Use |
| --- | --- |
| `ink` on `canvas` | Public content and primary copy |
| `rust` with white | Main actions, keyboard focus and navigation |
| `paper` with rust | Secondary actions and selected tabs |
| `flare` with ink | Bright action over dark artwork |
| `workspace` with white panels | Dashboard background and content hierarchy |
| `slate-600` | Supporting copy and disabled labels |

Use Manrope for Latin text. Keep Hindi headings at normal letter spacing with extra line height. Use `title` for public sections, `ui-page-title` for dashboard screens and `ui-heading` for cards. Choose heading levels according to document structure.

## Components

| Context | Classes or component |
| --- | --- |
| Public action | `action primary`, `action action-outline` or `action action-bright` |
| Dashboard action | `ui-button ui-primary`, `ui-button ui-secondary` or `ui-button ui-outline` |
| Inline action | `ui-link` or `ui-icon` with an accessible name |
| Panel | `ui-panel` provides 20px padding on phones and 28px on wider screens. Use `ui-surface` when a table or map needs its own padding. |
| Input | `field` for labeled forms, `account-field` for grouped authentication inputs and `ui-filter` for compact searches and filters |
| Request state | `<StatusBadge status={row.status}>{t(...steps[row.status])}</StatusBadge>` |
| Initial load | `<LoadingRows t={t}/>` while the first response is pending |
| Empty result | `EmptyState` with a short title, context and a relevant next step |
| Failed refresh | `<RefreshError t={t} stale={!!data} retry={refresh}/>` when a retry is possible |

Keep status text visible in both languages. Critical cases use red, ongoing work uses burnt orange, resolved cases use green and cancelled cases use muted text. Reserve the raised circular action for the mobile SOS or admin map shortcut.

## Review

Check narrow screens at 320px, desktop at 1366px, Hindi text wrapping, keyboard focus, reduced motion, and loading, error and empty responses. Interactive targets should be at least 44px high. Verify that the mobile dock leaves the last action reachable.
