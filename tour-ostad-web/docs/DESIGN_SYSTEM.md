# Tour Ostad Design System

## 1. Purpose
This document defines the shared visual foundations and reusable UI
patterns for the Tour Ostad application.

## 2. Brand Colors

| Token | Purpose |
|---|---|
| Primary | Teal brand actions |
| Secondary | Sky blue supporting actions |
| Danger | Error and destructive actions |
| Warning | Warnings and pending states |
| Text | Main content |
| Muted | Secondary content |
| Border | Dividers and component outlines |
| Background | Application background |

## 3. Typography
- Body font: DM Sans
- Heading font: Fredoka
- Bengali font: Noto Sans Bengali
- Use consistent font weights and readable line heights.

## 4. Spacing
Use the shared spacing scale:
4px, 8px, 12px, 16px, 20px, 24px, 32px, 40px and 48px.

## 5. Border Radius
- Small: 8px
- Medium: 12px
- Large: 18px
- Extra large: 24px
- Pill: 999px

## 6. Components
Shared styles are available for:
- Buttons
- Cards and panels
- Form inputs
- Select fields
- Textareas
- Status badges
- Responsive grids

## 7. Accessibility
- Keyboard-visible focus indicators
- Minimum 44px interactive control height
- Responsive layouts
- Reduced-motion support
- Readable text and consistent contrast

## 8. Responsive Breakpoints
- Mobile: up to 640px
- Tablet: up to 950px
- Desktop: above 950px

## 9. Implementation
Shared tokens and component styles are maintained in
`app/globals.css`.

Existing Tour Ostad styles remain compatible. New reusable
design-system classes use the `ds-` prefix.
/* AB-01: Consistent interactive control accessibility */

.ds-button,
.ds-input,
.ds-select,
.ds-textarea {
  box-sizing: border-box;
}

.ds-button:focus-visible,
.ds-input:focus-visible,
.ds-select:focus-visible,
.ds-textarea:focus-visible {
  outline: 3px solid var(--ds-primary);
  outline-offset: 3px;
}

.ds-button:active:not(:disabled) {
  transform: translateY(1px);
}

.ds-button:disabled {
  pointer-events: none;
}

@media (forced-colors: active) {
  .ds-button:focus-visible,
  .ds-input:focus-visible,
  .ds-select:focus-visible,
  .ds-textarea:focus-visible {
    outline: 2px solid Highlight;
  }
}