# Pairfect product design phases

Pairfect already has a recognizable warm, playful identity. The design work should make the product easier to understand and use together, while keeping the moments that feel specific to Pairfect: the photobooth curtain and printed strip, letters, handmade keepsakes, and a shared space for two.

The owner reports more than 200 registrations and about 4–5 couples using the product. That is a signal to prioritize the path from account creation to a first shared memory. It is not enough information to diagnose why couples leave; the stages below should be checked against real behavior as instrumentation becomes available.

## Problems observed before these phases

- The navigation offered 16 shortcuts at once, including two names for the same Memories route. A fixed “this week's date night” promotion occupied space without a weekly selection behind it.
- The Activities screen duplicated Photobooth and Roulette in its featured row and catalog, and showed “Playing with Partner” even for a guest.
- The dashboard said a letter was waiting regardless of letter state. It mixes meaningful live information with many visual treatments and several static examples.
- Onboarding needed clearer invite status, authentication context, and terminal error states. The paired photobooth handoff needed to offer one camera or two devices directly. These changes are now local and awaiting publication.
- Visual languages vary by feature: sticker outlines, pixel labels, pastel cards, paper textures, and decorative animation compete for attention. This inconsistency makes the platform feel like separate mini-apps.

## Phase 1 — A clear product shell and first action

**Goal:** On desktop and mobile, a visitor understands where they are and can reach a meaningful activity without scanning a long menu.

- Curate the primary navigation and five frequent experiences. Keep all other routes available through expansion and the Activities catalog.
- Use one warm surface, one accent family, consistent icon treatment, and visible focus states in the shell.
- Remove fixed promotional content that implies personalization. Make dashboard entry copy depend on available data and offer a photobooth route beside letters.
- Remove duplicate featured items from the Activities catalog and use truthful pairing language.

**Acceptance:** All original destinations remain reachable. Mobile and desktop navigation work with pointer and keyboard. The first screen never claims that a partner is playing or a letter is waiting without evidence.

**Status:** Implemented locally. Verification and review precede any publication.

## Phase 2 — Make pairing feel like an invitation

**Goal:** A couple can open an invite, understand what will happen, join, and choose a first shared activity without needing to decipher a code.

- Finish the local invite continuity and camera-choice work, then visually align the host waiting, guest invite, login, signup, expiry, and success states.
- Put the actual status and share action first. Hide recovery codes and technical details until requested.
- Retain the inviting partner's context through authentication without exposing invitation secrets in URL queries or analytics.

**Acceptance:** Invite link to shared activity works on mobile for signup, existing login, and refresh. Expired and incomplete links have clear terminal states. Focus and screen-reader announcements make each step understandable.

**Implementation:** Guest invitation, authentication, acceptance, host waiting, and completion now share a restrained warm surface and burgundy action hierarchy. The host sees the actual pending status and share controls first; alternate strings and link replacement sit under “Other ways to share.” Copy failures select the real link for manual copying. Invalid or expired invitations replace the acceptance form with a dedicated recovery screen and focus its heading. Signup and sign-in retain invitation context, with labeled inputs and mobile-sized verification boxes. No new dependencies or storage were added.

**Status:** Implemented locally. Verification uses simulated Supabase accounts and real local Next routes; production authentication still needs a check after an approved publication.

## Phase 3 — Redesign the shared home around real activity

**Goal:** The dashboard reflects this couple's actual space and offers one useful next step.

- Audit each dashboard section against its source data. Remove or clearly label static showcase art that looks like saved memories.
- Establish a hierarchy: relationship status, latest real keepsake or a truthful empty state, then a small number of actions.
- Reduce repeated badges, icons, shadows, and competing CTAs. Make waiting, offline, empty, and error states deliberate.

**Acceptance:** A new couple and a returning couple both see an accurate, useful first screen at 390px and desktop widths. No simulated content appears as their own history.

**Design decision:** Keep the original pink dashboard, illustrated envelope, date cards, and polaroids. The illustrated cards are labeled as keepsake ideas. Personal activity comes from the couple’s records.

## Phase 4 — Bring the core experiences into one family

**Goal:** Photobooth, letters, memories, and shared rituals feel related while retaining their distinct interactions.

- Define shared page headers, action hierarchy, forms, surfaces, feedback, loading, and empty states.
- Keep bespoke physical interactions where they carry the experience, such as the booth curtain and print. Remove motion that delays a task or mimics a result that has not happened.
- Prioritize the most used experiences and the paths that lead to a saved or downloaded keepsake. Defer low-use feature redesign until usage evidence justifies it.

**Acceptance:** Each core flow completes on mobile with clear progress, recovery, and accessible controls. The resulting memory is real and retrievable by the product's actual storage model.

## Phase 5 — System and quality pass

**Goal:** Make the improvements consistent and maintainable.

- Consolidate recurring tokens and components only after the patterns have proved useful across screens. Use the existing Framer Motion dependency for intentional transitions; consider accessible headless primitives for complex overlays when current controls need replacement.
- Check responsive behavior, keyboard navigation, focus return, reduced motion, contrast, loading shifts, and performance on ordinary phones.
- Compare the new paired-to-first-keepsake journey with the old one. Use observed completion and return behavior to choose the next area of work.

**Acceptance:** No critical journey depends on hover, decorative motion, or a desktop viewport. Design changes do not break existing functionality.

## Design references and decisions

- [Nielsen Norman Group, progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/) supports showing common actions first and making less-used options easy to find later. This informs the reduced default menu, not the removal of features.
- [Radix Primitives accessibility guidance](https://www.radix-ui.com/primitives/docs/overview/accessibility) is useful for future dialog and drawer work, especially focus and keyboard behavior. It is not a reason to install a library for simple links and buttons.
- [Motion reduced-motion guidance](https://motion.dev/docs/react-use-reduced-motion) supports keeping transitions responsive to user settings. Pairfect already uses Framer Motion, so phase 1 adds no animation dependency.
