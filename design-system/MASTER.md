# AuraSmile OS — Master Design System
## Enterprise Dental Clinic Operating System for Pan-India

> **Source of Truth**: Generated November 28, 2026
> **UI Style**: Soft UI Evolution (Healthcare-optimized)
> **Target**: Pan-Indian dental clinics, hospitals, and enterprise chains
> **Compliance**: DPDP Act 2023, WCAG AA+, Indian medical standards

---

## 1. Design Philosophy

### Core Principles
1. **Surgical Matte Aesthetic** — Calm, glare-free chairside UI for 5000K operatory lighting
2. **Zero-Typing Philosophy** — QuickChips, macros, 1-tap actions (95% of charting)
3. **High Density Medical UI** — 7/10 density for maximum information without clutter
4. **Glove-Friendly Touch Targets** — Minimum 44px for touch surfaces
5. **Subtle Motion** — 150-200ms tactile press only, no decorative animations

### Visual Atmosphere
- Calm, matte surfaces inspired by Zeiss/Apple Health surgical consoles
- Zero neon, zero fluorescent teal
- Professional medical-grade interface
- Optimized for prolonged use in clinical environments

---

## 2. Color System

### Surface Colors
```css
/* Clinical Workspace Backgrounds */
--surface-workspace: #F8FAFC;
--surface-workspace-alt: #F1F5F9;
--surface-card: #FFFFFF;
--surface-card-border: #E2E8F0;

/* Never use pure white (#FFFFFF) as page background */
/* Always use F8FAFC → F1F5F9 gradient for workspace */
```

### Brand Primary Colors
```css
/* Medical Professional */
--primary-medical-aegean: #0F4C81;      /* Primary actions, links */
--primary-surgical-slate: #134E5E;      /* Secondary actions */
--primary-surgical-sage: #166534;       /* Success, WhatsApp-calm */
--primary-sage-light: #2E7D73;          /* Alternative success */

/* Dark Mode / Marketing */
--dark-ambient: #0B1320;                /* Ambient glow ≤3-5% opacity */
--dark-clinical-navy: #0A192F;          /* Deep medical navy */
```

### FDI Odontogram Condition Colors
```css
/* Tooth Condition Indicators (Muted/Natural) */
--tooth-sound: #FAF9F5;           /* Sound enamel fill */
--tooth-sound-outline: #94A3B8;   /* Sound enamel outline */

--tooth-caries: #B91C1C;          /* Caries fill */
--tooth-caries-outline: #991B1B;  /* Muted terracotta */

--tooth-composite: #3B6998;       /* Composite fill */
--tooth-composite-outline: #2563EB; /* Ceramic slate blue */

--tooth-amalgam: #475569;         /* Amalgam fill/outline */

--tooth-crown: #B45309;           /* Crown fill */
--tooth-crown-outline: #92400E;   /* Antique brass */

--tooth-rct: #166534;             /* RCT fill */
--tooth-rct-outline: #14532D;     /* Deep forest */

--tooth-extraction: #9F1239;      /* Extraction indicator */

--tooth-missing: #64748B;         /* Missing tooth */
--tooth-missing-outline: #475569; /* Titanium grey */

--tooth-implant: #5B4B8A;         /* Implant fill */
--tooth-implant-outline: #4C1D95; /* Muted (not neon violet) */

--tooth-fracture: #C2410C;        /* Fracture indicator */
```

### Semantic Colors
```css
/* Success States */
--semantic-success: #166534;
--semantic-success-bg: #DCFCE7;
--semantic-success-border: #BBF7D0;

/* Error/Warning States */
--semantic-error: #DC2626;
--semantic-error-bg: #FEE2E2;
--semantic-error-border: #FECACA;

--semantic-warning: #D97706;
--semantic-warning-bg: #FEF3C7;
--semantic-warning-border: #FDE68A;

/* Information */
--semantic-info: #0F4C81;
--semantic-info-bg: #DBEAFE;
--semantic-info-border: #BFDBFE;
```

### Text Colors
```css
--text-primary: #0F172A;        /* Primary text */
--text-secondary: #475569;      /* Secondary text */
--text-tertiary: #64748B;       /* Tertiary/placeholder text */
--text-muted: #94A3B8;          /* Muted/disabled text */
--text-on-primary: #FFFFFF;     /* Text on primary buttons */
```

---

## 3. Typography System

### Font Families
```css
/* UI Text */
--font-sans: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;

/* Clinical Numbers & Technical Text */
--font-mono: 'JetBrains Mono', 'Courier New', monospace;
```

### Type Scale
```css
/* Headings */
--text-5xl: clamp(2.5rem, 5vw, 3rem);    /* Hero titles */
--text-4xl: clamp(2rem, 4vw, 2.5rem);    /* Page titles */
--text-3xl: clamp(1.75rem, 3vw, 2rem);   /* Section headers */
--text-2xl: clamp(1.5rem, 2.5vw, 1.75rem); /* Card headers */
--text-xl: clamp(1.25rem, 2vw, 1.5rem);  /* Subheadings */
--text-lg: clamp(1.125rem, 1.5vw, 1.25rem); /* Large body */

/* Body Text */
--text-base: 1rem;                       /* 16px - Base body */
--text-sm: 0.875rem;                     /* 14px - Small text */
--text-xs: 0.75rem;                      /* 12px - Fine print */

/* Minimum accessible size: 16px for body, 14px minimum for UI labels */
```

### Font Weights
```css
--font-regular: 400;
--font-medium: 500;
--font-semibold: 600;
--font-bold: 700;
```

### Typography Utilities
```css
/* Eyebrow Labels (Compact, muted uppercase) */
.ui-eyebrow {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-tertiary);
}

/* Section Labels (High-contrast monospace) */
.ui-section-label {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 600;
  letter-spacing: 0.025em;
  color: var(--text-primary);
}

/* Section Accent (Branded section markers) */
.ui-section-accent {
  font-family: var(--font-mono);
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--primary-medical-aegean);
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
```

---

## 4. Spacing & Layout

### Spacing Scale (Tailwind-compatible)
```css
--space-0: 0;
--space-1: 0.25rem;   /* 4px */
--space-2: 0.5rem;    /* 8px */
--space-3: 0.75rem;   /* 12px */
--space-4: 1rem;      /* 16px */
--space-5: 1.25rem;   /* 20px */
--space-6: 1.5rem;    /* 24px */
--space-8: 2rem;      /* 32px */
--space-10: 2.5rem;   /* 40px */
--space-12: 3rem;     /* 48px */
--space-16: 4rem;     /* 64px */
--space-20: 5rem;     /* 80px */
--space-24: 6rem;     /* 96px */
```

### Container Widths
```css
/* Page Containers */
.page-container {
  max-width: 1600px;
  margin: 0 auto;
  padding: 24px 16px;      /* Mobile */
}

@media (min-width: 768px) {
  .page-container {
    padding: 24px;
  }
}

@media (min-width: 1024px) {
  .page-container {
    padding: 32px;
  }
}

/* Narrow Containers (Forms, focused content) */
.page-container-narrow {
  max-width: 800px;
  margin: 0 auto;
  padding: 24px 16px;
}

/* Compact Containers */
.page-container-compact {
  max-width: 600px;
  margin: 0 auto;
  padding: 24px 16px;
}
```

### Grid System
```css
/* Dashboard Grid */
.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 24px;
}

/* Dense Medical UI Grid */
.clinical-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 16px;
}
```

---

## 5. Components

### Buttons
```css
/* Primary Button */
.btn-primary {
  background: var(--primary-medical-aegean);
  color: var(--text-on-primary);
  padding: 0.75rem 1.5rem;
  border-radius: 8px;
  font-weight: 600;
  transition: all 150ms ease;
  min-height: 44px;        /* Touch-friendly */
  min-width: 44px;
  cursor: pointer;
}

.btn-primary:hover {
  background: #0A3D6B;     /* Darker shade */
  transform: translateY(-1px);
}

.btn-primary:active {
  transform: translateY(0);
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: var(--primary-medical-aegean);
  border: 1px solid var(--primary-medical-aegean);
  padding: 0.75rem 1.5rem;
  border-radius: 8px;
  font-weight: 600;
  transition: all 150ms ease;
  min-height: 44px;
  min-width: 44px;
  cursor: pointer;
}

.btn-secondary:hover {
  background: rgba(15, 76, 129, 0.05);
}
```

### Cards
```css
.card {
  background: var(--surface-card);
  border: 1px solid var(--surface-card-border);
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
  transition: all 150ms ease;
}

.card:hover {
  box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08);
}

/* Clinical Card (Higher density) */
.card-clinical {
  background: var(--surface-card);
  border: 1px solid var(--surface-card-border);
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}
```

### Form Inputs
```css
.input {
  width: 100%;
  padding: 0.75rem 1rem;
  border: 1px solid #CBD5E1;
  border-radius: 8px;
  font-size: 1rem;
  font-family: var(--font-sans);
  transition: all 150ms ease;
  min-height: 44px;        /* Touch-friendly */
}

.input:focus {
  outline: none;
  border-color: var(--primary-medical-aegean);
  box-shadow: 0 0 0 3px rgba(15, 76, 129, 0.1);
}

.input::placeholder {
  color: var(--text-muted);
}

/* Clinical Input (Monospace for numbers) */
.input-clinical {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}
```

### QuickChips (Zero-typing)
```css
.quick-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--surface-workspace-alt);
  border: 1px solid var(--surface-card-border);
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 150ms ease;
  user-select: none;
  min-height: 32px;
}

.quick-chip:hover {
  background: rgba(15, 76, 129, 0.05);
  border-color: var(--primary-medical-aegean);
}

.quick-chip.active {
  background: var(--primary-medical-aegean);
  color: var(--text-on-primary);
  border-color: var(--primary-medical-aegean);
}
```

---

## 6. Motion & Animation

### Timing Functions
```css
--ease-in: cubic-bezier(0.4, 0, 1, 1);
--ease-out: cubic-bezier(0, 0, 0.2, 1);
--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1);
--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
```

### Duration Scale
```css
--duration-instant: 0ms;
--duration-fast: 150ms;      /* Primary motion */
--duration-normal: 200ms;
--duration-slow: 300ms;
--duration-slower: 400ms;
```

### Animation Guidelines
1. **Tactile Press Only** — 150ms for buttons, chips, interactive elements
2. **No Decorative Animations** — No spinners, pulses, or orbs
3. **Respect prefers-reduced-motion** — Disable all non-essential motion
4. **GPU Acceleration** — Use `transform` and `opacity` only

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 7. Accessibility Standards

### WCAG AA+ Compliance
- **Minimum Contrast**: 4.5:1 for normal text
- **Large Text**: 3:1 for 18px+ or 14px+ bold
- **Touch Targets**: Minimum 44x44px
- **Focus Indicators**: Visible 3-4px ring on all focusable elements
- **Keyboard Navigation**: Full Tab/Enter/Space support

### Focus Styles
```css
*:focus-visible {
  outline: 3px solid var(--primary-medical-aegean);
  outline-offset: 2px;
  border-radius: 4px;
}

button:focus-visible {
  outline: 3px solid var(--primary-medical-aegean);
  outline-offset: 2px;
}
```

### Screen Reader Support
```css
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}
```

---

## 8. Responsive Breakpoints

```css
/* Mobile First Approach */
--screen-sm: 640px;    /* Tablets */
--screen-md: 768px;    /* Small tablets */
--screen-lg: 1024px;   /* Desktop */
--screen-xl: 1280px;   /* Large desktop */
--screen-2xl: 1536px;  /* Extra large */

/* Clinical Tablet Optimization (Common in clinics) */
--screen-tablet: 768px;  /* iPad-sized tablets */
```

---

## 9. Performance Budget

### Bundle Size Targets
- **Core UI Library**: <150KB gzipped
- **Page Load**: First Contentful Paint <1.5s
- **Interactivity**: Time to Interactive <3s
- **Largest Contentful Paint**: <2.5s

### Image Optimization
- **Format**: WebP with JPEG fallback
- **Lazy Loading**: Enabled for images below fold
- **Responsive Images**: srcset for different screen sizes

---

## 10. Anti-Patterns (DO NOT USE)

### Design Anti-Patterns
❌ **No neon cyan/teal gradients**
❌ **No fluorescent colors or gaming aesthetics**
❌ **No pure black (#000000)**
❌ **No pure white (#FFFFFF) as page background**
❌ **No circular infinite spinners**
❌ **No floating-point money** (always use paise: INR × 100)
❌ **No emoji as icons** (use SVG: Heroicons/Lucide)
❌ **No AI purple/pink gradients** (not medical-grade)

### Technical Anti-Patterns
❌ **No complex shadows on every element**
❌ **No animations >300ms for tactile feedback**
❌ **No layout shifts during load**
❌ **No forgotten cursor: pointer on clickable elements**

---

## 11. Code Integration

### Tailwind CSS Configuration
```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        'clinical-navy': '#0A192F',
        'medical-aegean': '#0F4C81',
        'surgical-slate': '#134E5E',
        'surgical-sage': '#166534',
        // Add all design system colors
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      spacing: {
        // Custom spacing if needed
      },
    },
  },
};
```

### CSS Variables Setup
```css
/* app/globals.css */
:root {
  /* Import all design system variables */
  /* Surface Colors */
  --surface-workspace: #F8FAFC;
  --surface-workspace-alt: #F1F5F9;
  
  /* Primary Colors */
  --primary-medical-aegean: #0F4C81;
  
  /* Typography */
  --font-sans: 'Plus Jakarta Sans', sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  
  /* Spacing */
  --space-4: 1rem;
  
  /* Motion */
  --duration-fast: 150ms;
  --ease-out: cubic-bezier(0, 0, 0.2, 1);
}
```

---

## 12. Maintenance & Updates

### Version History
- **v1.0** — November 28, 2026 — Initial design system
- Based on ui-ux-pro-max Style #19: Soft UI Evolution
- Tailored for healthcare/dental applications
- Pan-Indian market considerations

### Review Cycle
- **Quarterly** — Review accessibility compliance
- **Bi-annual** — Update color contrast ratios
- **Annual** — Major version updates with new patterns

---

## Resources

### Design Tools
- **Figma**: AuraSmile OS Design Kit (TBD)
- **Icons**: Lucide React / Heroicons
- **Fonts**: Google Fonts (Plus Jakarta Sans, JetBrains Mono)

### References
- UI-UX-Pro-Max: Soft UI Evolution (#19)
- WCAG 2.1 AA+ Guidelines
- Indian DPDP Act 2023 Compliance
- FDI World Dental Federation Standards

---

**Last Updated**: November 28, 2026
**Maintained by**: AuraSmile OS Design Team
**Status**: Active — Source of Truth
