# Community Story Fiction Labels

## Goal

Make fictional Community Map entries unmistakably fictional while presenting them as thoughtful, emotionally resonant vignettes rather than fabricated visitor testimonials.

## User Stories

### US1 — Distinguish fictional vignettes from genuine notes (P1)

As a visitor, I can tell at a glance whether a map entry is fictional or a genuine contribution, so I am not misled about who submitted it.

**Acceptance scenarios**
- Given a fictional seed entry, when it appears in a province feed, full story view, or recent activity, then it is labelled as a fictional vignette and its name is described as a fictional character.
- Given the site creator's existing personal note, when it appears, then it is labelled as the site creator's note and is not described as fictional.
- Given a future genuine visitor submission, when it appears, then it is not labelled as fictional and remains distinguishable from the fictional seed entries.

### US2 — Preserve the map and its content boundaries (P1)

As the site owner, existing map structure and story metadata remain stable while the labels become truthful.

**Acceptance scenarios**
- The story count, record IDs, names, dates, province/location values, approval states, pagination, filters, reactions, and sharing behaviour remain unchanged by the UI implementation.
- The homepage, map artwork, province markers, and unrelated experiences are untouched.
- The map explains that fictional vignettes are creative content, not verified testimonials.

## Requirements

- **FR-001**: The public story shape MUST expose an explicit fictional-content flag derived from the fixed IDs of the 20 fictional seed entries, so later visitor submissions cannot be misclassified.
- **FR-002**: The UI MUST label fictional entries as fictional vignettes in the province feed and recent activity.
- **FR-003**: The UI MUST identify the existing creator note separately.
- **FR-004**: The map introduction MUST clearly state that fictional vignettes are not real submitters or verified testimonials.
- **FR-005**: Existing story content, names, dates, province assignments, IDs, counts, and map behaviour MUST remain intact.

## Success Criteria

- **SC-001**: All 20 fictional seed entries are visibly labelled as fictional wherever listed.
- **SC-002**: The creator's note remains recognizably genuine and is not given a fictional label.
- **SC-003**: The 21-record count and all preserved metadata remain unchanged.
- **SC-004**: Automated tests cover the fictional and genuine story-shape distinction.
