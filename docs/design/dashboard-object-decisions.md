# Pairfect home · design decisions

Scope is the signed-in dashboard based on ff14235 and the object study. The desktop workspace prioritizes a single action and keeps partner context beside it. On phones, partner status and the primary action come first. Keep every room reachable. Preserve the four mobile tabs, active pairing checks, session recovery and single mounts for dialogs and data. Check at 320–430 px, tablet and desktop with the local browser fixture.

| Choice | Alternatives considered | Reason |
| --- | --- | --- |
| Use Pairfect’s existing camera on sky and projector on cream. | Keep the stock scenes, use line icons or pull in the couple’s photos. | The renders identify the rooms without implying that strangers are the couple or surfacing private photos. |
| Keep the two destinations fixed as presence changes. | Promote Photo Booth when both are online and move Love Match into its place. | Live reconnections should never move a target under a finger. |
| Use the jar and the existing time-sensitive prompt when paired. Keep the existing onboarding redirect for pending or missing pairs. | Keep the daisy, always feature the jar or show two equal actions. | The physical object describes the destination. A shared jar needs a partner. |
| Greet the signed-in person. Keep partner presence with the hug and city controls. | Make offline status the headline or repeat it in the sidebar. | Returning home should still feel welcoming when one person is away. |
| Keep real avatars, time of day and saved names. | Use initials throughout or title-case every name. | Preserving people’s chosen spelling and portraits matters more than matching the static sample. |
| Put Shared Wall in the shelf heading. Keep five illustrated destinations with positive counts on larger screens. | Six cards, a horizontal carousel of pills or hiding counts. | Keep the shelf scannable without making anyone discover sideways scrolling. |
| Show the next milestone in words with the hugging Beans. | Keep a percentage bar or remove milestones. | Time together belongs here without making it a completion score. |
| Place the desktop profile above Settings and restore the account menu when collapsed. Use the existing More drawer on mobile. | Keep two visible account controls, two mobile menu triggers or hide lesser-used rooms. | The menu keeps settings and sign out accessible even with the sidebar collapsed. |
| Demote Plus to a secondary action. | Retain the large purchase panel or remove the upgrade path. | Keep subscription and trial options accessible without competing with the shared ritual. |
| Use white for the workspace, blush for the daily prompt and a deeper existing rose for its button. | Use the original pink wash, add shadows to every section or change the palette. | The one solid action helps the eye settle on the jar. The sidebar and artwork retain Pairfect’s color. |
| Animate only the room someone points to or focuses with the keyboard. Touch gives press feedback and navigates immediately. | Autoplay both loops, require a preview tap or use motion everywhere. | Avoid unsolicited video downloads and extra taps. Fall back to the still on reduced motion, data saving and unsupported browsers. |
| Use a gamepad and timer for the two smaller shortcuts. | Keep the cassette deck on Games or give all four activities the same prominence. | The cassette belongs to Mixtapes. These shortcuts need quick recognition. |
| Group consecutive notes and letters from the same sender on the same local day. Keep titled memories separate. | Repeat each identical line or combine all events for the day. | Preserve order and authorship. Counts here describe the recent items returned by the server, not a complete daily total. |
| Show a featured keepsake below the shelf when it adds a destination or item. | Repeat the same letter beside the activity feed or drop the shortcut entirely. | Keep direct access to whispers and tapes without showing the same letter twice. |
| Move images above room labels when space is tight. Center three then two keepsakes below 336 px of available content width. | Keep the desktop row everywhere, shrink the type or scroll sideways. | The labels remain legible at 320 px. Counts remain available to screen readers when the shelf is narrow. |
| Use the existing date prompt and a compact anniversary link. | Write a fixed evening prompt, keep a second countdown or show only the day total. | Preserve the original time-of-day behavior and calendar destination. |
| Keep one summary retry action. Keep the notification prompt stacked. | Show two retry panels or put the notification actions beside the description. | A single recovery path is easier to find. At 1024 px a horizontal prompt left too little room to read. |
| Keep the sidebar offset immediate when the layout changes. | Animate it on every resize. | Chrome screenshots caught the greeting and first tile slipping under the sidebar during a breakpoint change. |
| Give the account and notification controls at least 44 px of hit area. | Keep their former 32–36 px boxes or enlarge the artwork itself. | The controls are easier to tap without adding visual weight. |

## Review notes

The before and after comparison uses the same destinations on a local build. The screenshots use fictional Ash and Lark accounts, a local presence fixture and a fixed evening clock. No production content or credentials are included. The artwork came from the repository. No extra package or media download is required to apply these changes to the base revision.

Local Chrome checks cover the paired layout, room destinations, motion fallback and restoration, mobile drawer focus, city and hug controls, delayed notification prompt, summary errors and recovery. The existing auth provider redirects missing and pending pairs to onboarding. This pass does not certify physical devices, live delivery between two accounts, push delivery, payments or production performance.
