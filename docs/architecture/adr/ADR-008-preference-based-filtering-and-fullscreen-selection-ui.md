# ADR-008: Preference-Based Filtering and Full-Screen Mobile Selection UI

- **Status**: Accepted
- **Author**: Solution Architect
- **Reviewers**: Chief Orchestrator, Frontend Engineer, Backend Engineer, UX Designer
- **Date**: 2026-11-25
- **Tags**: matching, preferences, ui, mobile, ux, dealbreakers

---

## 1. Context and Problem Statement
In previous iterations, Flatmate coupled profile lifestyle attributes with individual `isDealbreaker` boolean toggles (e.g. smoking dealbreaker, dietary dealbreaker, sleep dealbreaker). This created user friction and architectural complexity:
1. **User Experience Complexity**: Pinned dealbreaker toggles cluttered onboarding and profile pages, confusing users about whether they were describing themselves or filtering others.
2. **Coupling of Display Data and Matching Inputs**: A user's profile details (e.g. personal sleep pattern or personal dietary habit) directly influenced who was filtered, violating the person-first separation between "Who I am" (profile display) and "Who I want to live with" (discovery preferences).
3. **Mobile Dropdown Usability Friction**: Traditional dropdown menus (`<select>` and custom dropdown overlays) on mobile devices suffered from viewport clipping, overflow issues, safe-area collisions, and awkward virtual keyboard interactions.

## 2. Decision Drivers
- **Person-First Separation**: User profile details (bio, work, personal habits) must be display-only and never alter discovery feed filters or candidate ranking.
- **Unified Discovery Controls**: All matching constraints must reside in a dedicated **Preferences** model. Setting a preference filters candidates; having no preference set means "no filter" (includes everyone).
- **Clean Mobile Ergonomics**: Eliminate all dropdowns across Profile and Preferences, replacing them with Bumble-style full-screen selection pages featuring 48px+ touch targets, single-action focus, and responsive overview rows.
- **Deterministic Transparency**: Retain deterministic, sub-millisecond filtering and scoring without non-deterministic LLM filtering.

## 3. Decision Outcome

### 3.1 Removal of Dealbreakers and Migration to Preferences
- The "Dealbreaker" data model, API fields, and UI copy are permanently removed.
- All former dealbreakers are merged into standard `UserPreferences` filter fields:
  - `preferredGender`: Filter by gender (`MALE`, `FEMALE`, or `ANY`)
  - `preferredSuburbs`: Location configuration (Trivandrum hubs)
  - `maxBudget`: Maximum monthly rent ceiling
  - `modality`: Discovery modality filter (`MODALITY_1` through `MODALITY_4` or Any)
  - `smokingHabits`: Acceptable smoking habits (e.g. `['NON_SMOKER_STRICT']`)
  - `dietaryTypes`: Acceptable dietary types (e.g. `['STRICT_VEGETARIAN', 'EGGETARIAN']`)
  - `sleepPatterns`: Acceptable sleep rhythms (e.g. `['EARLY_BIRD', 'FLEXIBLE']`)
  - `cleanlinessLevels`: Acceptable cleanliness levels (e.g. `['METICULOUS', 'MODERATE']`)
  - `householdVibes`: Acceptable household atmospheres (e.g. `['QUIET_SANCTUARY']`)
  - `guestFrequencies`: Acceptable guest policies (e.g. `['NO_GUESTS', 'OCCASIONAL_FRIENDS']`)
- **Data Migration**: Existing users with dealbreakers enabled have their choices automatically migrated into the corresponding preference array.

### 3.2 Matching & Discovery Rules
1. **Inputs**: Matching is governed exclusively by **Location** and **Preferences**.
2. **Display-Only Profile**: Profile details (bio, height, occupation, habits) are presented on the card/profile view for human context but have zero impact on candidate filtering or candidate presence.
3. **Filter Semantics**:
   - Unset preference: Acts as "no filter" (excludes nobody).
   - Set preference: Acts as an active filter. A candidate whose profile value does not satisfy the active preference is omitted from discovery.
   - Multi-select preferences evaluate via **OR logic** (a candidate matches if their attribute matches *any* selected option).
   - "Prefer not to say" / unset optional fields on candidate profiles are treated as **inclusive** (not disqualified).
   - Discovery filtering is **viewer-centric** with mutual gender requirement enforcement.

### 3.3 Full-Screen Selection Pages (Mobile Ergonomics)
1. **Overview Rows (List View)**:
   - Each field is rendered as a clean row with a thin outline line icon on the left, a descriptive label, the current selected value (or a subtle "Add" indicator if empty), and a chevron (`›`).
   - Text values truncate with ellipsis to prevent line wrapping or overflow.
2. **Dedicated Full-Screen Selection Page**:
   - Opens full-screen overlay when a row is tapped, respecting `env(safe-area-inset-*)`.
   - Top bar: Close (`✕`) button and progress/category header.
   - Centered minimal icon and bold question (e.g. "Do you smoke?").
   - Outlined, full-width rounded buttons (minimum 48px touch target).
   - Selected option highlighted with accent border and selection indicator.
   - Plain-text "Skip" link below options (preserves previous value and closes).
   - Single-select fields save immediately on tap and return to the overview.
   - Multi-select fields feature option toggling and a sticky bottom "Save" / "Done" button.
3. **Remaining Dropdowns (Location Search Suggestions)**:
   - Location suggestions remain a lightweight dropdown bound by `max-width: calc(100vw - 24px)`.
   - Upward opening when space below is insufficient (<220px).
   - Repositions dynamically on scroll, keyboard appearance, and orientation change.

## 4. Resolution of Open Decisions
1. **Mutual filtering**: Viewer-centric candidate browsing; reciprocal gender constraints strictly enforced.
2. **Preference strictness**: Hard filters. Active preferences exclude non-matching candidates. Unset preferences exclude nobody.
3. **Unset / "Prefer not to say" profile values**: Inclusive. Candidates who haven't populated an optional profile field are not eliminated by viewer's preference.
4. **Multi-select preferences**: Evaluated as OR (any match).
5. **Result volume**: When preferences result in 0 matches, the UI renders an informative empty state with a 1-tap "Expand Preferences" quick action.

## 5. Consequences & Impact
- Eliminates mobile viewport clipping and dropdown overflow across all devices (320px+).
- Dramatically simplifies user mental model (clear distinction between profile editing and matching filters).
- 100% backward compatible data migration for existing dealbreaker users.

