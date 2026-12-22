# WILD Hike Club: Heuristic Evaluation & Accessibility Report

**Project:** WILD Hike Club booking website (HCI course project)
**Method:** Expert review against Nielsen's 10 usability heuristics, plus WCAG 2.2 checks focused on elderly and low-vision users
**Scope:** Public website (home, hikes, tours, trip details and booking, gallery, custom trip, about/FAQ, login). The staff-only admin portal is out of scope.

Severity scale (Nielsen): 0 = not a problem, 1 = cosmetic, 2 = minor, 3 = major, 4 = catastrophe.

---

## 1. Findings and fixes by heuristic

### H1: Visibility of system status
| Issue found | Sev. | Fix |
|---|---|---|
| Booking is a multi-step flow, but users couldn't tell how many steps remained | 3 | 3-step progress bar labelled "Step 2 of 3: Your details & payment" (`components/TripDetailModal.tsx`) |
| Filtering trips gave no feedback on how many results matched | 2 | Live result count "Showing 3 of 6 trips", announced to screen readers (`components/TripBrowser.tsx`) |
| After pressing **Sign in**, **Reserve**, **Send request**, **Sign out** or an admin **Save/Approve**, the screen looked frozen for 1–5 s, so users clicked again or thought it had failed | 3 | A **"please wait" status popup** used for every action that waits on the server. Kept minimal (H8): a small walking-hiker animation, the action as the title ("Signing you in…"), and one line that follows the progress ("Checking your email and password" → "Taking you to your account"). After 10 s that line explains the delay instead of looking stuck. It appears only after 300 ms so quick actions don't flash, stays up until the next page has loaded, and blocks double-submits. It is screen-reader announced, keyboard-safe, follows reduced motion and contrast themes, and is translated into all 23 languages (`components/WaitOverlay.tsx`) |
| *Already present:* active page highlighted in the navbar; loading skeletons; spinners on submit buttons; seat-availability bars; the selected language/currency/flag always visible | — | — |

### H2: Match between system and the real world
| Issue found | Sev. | Fix |
|---|---|---|
| Difficulty labels ("Challenging") were not explained in everyday terms | 2 | Plain-language explanation in the trip details, e.g. "Moderate: some steep sections and a full day on foot — basic fitness needed." |
| *Already present:* local payment methods (Raast / bank transfer), prices in PKR by default with live conversion, real place names, 23 languages including Urdu with right-to-left layout | — | — |

### H3: User control and freedom
| Issue found | Sev. | Fix |
|---|---|---|
| The hero slideshow advanced automatically with no way to stop it (also fails WCAG 2.2.2 Pause, Stop, Hide) | 3 | Pause/Play button next to the slide dots; dots also jump to any slide (`components/HeroSlideshow.tsx`) |
| The trip popup could only be closed with a "Close" button at the very bottom (after scrolling) or the Esc key | 2 | Always-visible ✕ close button in the top corner of every step |
| *Already present:* "Back" button in the booking form, "Reset filters", backdrop click / Esc closes dialogs, browser Back works for all pages | — | — |

### H4: Consistency and standards
- One button style (`.btn`) and one dialog style throughout; the language, currency and accessibility controls share one capsule in the navbar.
- Standard patterns: logo links home, ✕ closes, underlined text links, pill-shaped primary actions.
- No major violations found.

### H5: Error prevention
- The seat selector only offers the number of seats actually available, so overbooking from the UI is impossible.
- Receipt type and size are checked before upload; required fields use native validation.
- Sold-out trips disable the "Reserve seat" button and say "Sold out".
- The price summary (seats × price = total) is shown before confirming.

### H6: Recognition rather than recall
- The booking form repeats the trip name, date and running total, so users don't need to remember them.
- Search filters are kept in the URL, so Back/refresh keeps the user's choices.
- Hero search placeholder gives examples ("Search Hunza, Trail 5, Skardu…").
- Language and display preferences are remembered between visits.

### H7: Flexibility and efficiency of use
| Issue found | Sev. | Fix |
|---|---|---|
| Keyboard users had to tab through the whole navbar on every page | 2 | "Skip to main content" link (appears on first Tab press) |
| One fixed presentation for all users | 3 | **Display & accessibility panel** (see section 2) |
| *Already present:* hero search jumps straight to filtered results; arrow keys browse the gallery; sign-in pre-fills the booking form | — | — |

### H8: Aesthetic and minimalist design
- The home page was deliberately kept clean. New features were added without new visual clutter: the accessibility control is a single icon inside the existing language/currency capsule, and the slideshow controls are small and in the corner.

### H9: Help users recognize, diagnose, and recover from errors
- Errors are in plain language and say how to fix the problem (e.g. "Upload your transfer receipt or enter the transaction reference.", "Only 2 seat(s) left.").
- Form data is kept when an error occurs, so the user doesn't retype.

### H10: Help and documentation
| Issue found | Sev. | Fix |
|---|---|---|
| No help available at the point of booking | 2 | "Questions before booking? Chat with us on WhatsApp" link inside the booking form, pre-filled with the trip name |
| *Already present:* FAQ page, payment-details popup in the footer, difficulty explanations (H2) | — | — |

### Case study: redesign of the "Plan a Custom Trip" form

The original form was a single narrow column of plain inputs. A heuristic review found:

| Problem (before) | Heuristic | Redesign (after) |
|---|---|---|
| A sample-name placeholder and the default "10" looked like already-filled answers | H2, H5 | Placeholders start with "e.g." and are lighter; group size uses a labelled stepper |
| Destination hidden in a dropdown; users had to recall place names | H6 Recognition over recall | Six photo cards (Hunza, Skardu, Fairy Meadows, Swat, Neelum, Galiyat) + "Somewhere else" |
| Dates, pickup city and trip length typed into one free-text "Notes" box | H5 Error prevention | Date picker (past dates blocked), "My dates are flexible" checkbox, trip-length and pickup-city buttons |
| Group size in a small number box, hard to adjust on touch screens or for older users | Accessibility | Large − / + stepper (48px buttons), limited to 4–100 |
| No indication of what happens after submitting | H1, H10 | "How it works" panel (3 steps) + live "Your request" summary that fills in as the user answers |
| Required vs optional fields unclear | H5 | Optional fields marked "(optional)"; the form is split into 4 numbered sections |
| Browser's default error pop-ups, untranslated | H9 | Inline messages under each field, an error summary, and focus moved to the first problem |
| If the server is down, the request is lost | H9 | Graceful fallback: one tap sends the full, pre-filled request on WhatsApp |
| Half the screen was empty | H8 | Two-column layout: form + sticky side panel (stacks on mobile) |

### Case study: redesign of the Log in / Sign up page

| Problem (before) | Heuristic | Redesign (after) |
|---|---|---|
| Plain form with no reason to create an account | H10, H2 | Photo panel listing member benefits (see bookings, faster booking, early news) |
| Sign in and sign up told apart only by a small text link | H1, H4 | Clear "Sign in / Create account" tabs with a heading that changes per mode |
| Users can't check what they typed in the password box | H5 Error prevention | Show/hide password button |
| No guidance for a good password | H5, H10 | Strength meter (Weak / Good / Strong) and "At least 8 characters" hint |
| No way to recover a forgotten password | H3, H9 | "Forgot password?" sends a reset link; the reset page lets the user set a new password |
| Technical error messages ("Invalid login credentials") | H9 | Plain language: "That email and password don't match. Please try again." |
| Visitors don't know why they need an account | H2, H10 | Clear amber notice when sent from "Reserve seat": "Create a free account to reserve your seat", then they are brought back to the same trip |
| Signed-in view was a plain list | H1, H8 | Account card: initials avatar, Member/Admin badge, "member since" date, booking cards with payment status |

### Case study: signed-in experience (member dashboard)

After signing in, users stayed on the login page, which only swapped the form for a small account card. A usability review found:

| Problem (before) | Heuristic | Redesign (after) |
|---|---|---|
| Signing in looked like nothing happened: same page, same layout | H1 Visibility of status, H4 Standards | Users are taken to a dedicated **My dashboard** page (`/account`), as on most sites |
| The navbar still said "My account", with no sign of who is signed in | H1 | Navbar shows the user's initials and first name |
| Sign out was buried in the page body | H3 User control | Account menu in the navbar with a clearly separated, red **Sign out**, plus a single Sign out at the bottom of the dashboard sidebar. (An early version showed it three times on one page; user feedback flagged this as redundant, H8.) |
| Everything on one long page: profile editing, shortcuts and bookings competed for attention | H8 Minimalist design, H6 | Left sidebar navigation: **Overview / My bookings / Profile & settings** + shortcuts. Profile editing lives in its own section. The sidebar collapses to icons on desktop and becomes a slide-in menu on phones |
| The booking tabs had equal fixed widths, so "Upcoming" was cut off | H4, accessibility | Tabs size to their text (also needed for longer translations) |
| No confirmation after signing out | H1 | Returns home with a "You've been signed out" notice |
| Bookings listed with only a status word ("Rejected") and no explanation | H2, H9 | Each booking explains its status in plain words; a rejected payment shows the admin's reason and a "Contact us on WhatsApp" link |
| No overview of the member's trips | H1, H6 | Stat cards (upcoming, payments being checked, completed, total spent) and a "Your next trip" card with countdown and weather |
| Profile details couldn't be changed | H3 | "Profile & settings" section: edit name and phone; Save and Cancel only enable when something changed; email shown read-only with an explanation |
| Dashboard sections couldn't be bookmarked or reached with Back | H3, H7 | The current section is kept in the URL (`/account?view=bookings`), so Back works and the navbar's "My bookings" opens it directly |
| Visiting /login while signed in showed the login page again | H4 | Signed-in users are sent straight to their dashboard; /account requires sign-in |

The account menu is keyboard-accessible: Enter opens it, the arrow keys move between items, and Esc closes it and returns focus to the button.

### Case study: admin flow and decision-support dashboard

| Problem (before) | Heuristic | Redesign (after) |
|---|---|---|
| Admins landed on the customer dashboard with a "You have admin access" banner, so two interfaces were mixed | H4 Consistency & standards, H8 | Role-based landing, enforced on the server: admins always go to the **admin portal**; members to their dashboard. The admin's navbar menu shows only admin items. |
| The admin overview showed only four totals, so decisions needed manual digging | H1, H6 | Five charts: **weekly revenue**, **payment pipeline**, **seat fill per departure**, **top trips by revenue**, **custom-trip demand by destination** |
| Numbers didn't say what to *do* | H1, H10 | A **"What needs your attention"** list in plain language, e.g. "Mushkpuri departs in 2 days and is only 39% full — consider promoting it", "3 payments are waiting… the oldest has waited 5 hours", "Hunza is the most requested custom destination — a scheduled group departure could meet this demand" |
| Charts that depend on colour or vision | Accessibility | Every chart has a **Chart / Table** toggle; hover *and* keyboard-focus tooltips; direct value labels; status colours always paired with an icon and label; the chart colour (#24875F light / #3FAE82 dark) was checked with a colour-blindness and contrast validator |

---

## 2. Accessibility for elderly and low-vision users

An **accessibility toolbar**, modelled on the ones used by university LMSs and tools like UserWay, opens as a side drawer from the universal-access button next to the currency selector (also linked in the footer and the member dashboard). It has **Reset settings**, **Close** and **Help**. Every option is a toggle: click again to turn it off. Choices are saved on the device and applied before the page draws, so nothing flashes.

**One-click profiles** (H7 Flexibility & efficiency: novices get a sensible bundle, experts fine-tune):

| Profile | What it switches on |
|---|---|
| Visual impairment | Larger text (++), readable font, highlighted headings & links, boosted contrast |
| Seizure & epileptic | Stops all animation (slideshow, transitions), lower saturation |
| Colour vision deficiency | Higher saturation, highlighted links |
| ADHD | Reading mask, stops animation |
| Dyslexia | OpenDyslexic font, wider spacing (++), reading guide |
| Learning | Readable font, extra spacing (+), highlighted headings, reading guide |

**Individual adjustments:**

| Group | Options | WCAG |
|---|---|---|
| Content | Readable font (Atkinson Hyperlegible — Braille Institute), Dyslexia-friendly font (OpenDyslexic), Highlight headings, Highlight links, Highlight buttons, Hide images, **Text size + / ++ / +++**, **Text spacing + / ++ / +++** | 1.4.4 Resize text, 1.4.12 Text spacing, 1.4.10 Reflow |
| Colour | Dark contrast & Light contrast (full Windows-style contrast themes), Invert colours, High contrast, High saturation, Low saturation, Monochrome | 1.4.3 / 1.4.6 Contrast, 1.4.11 Non-text contrast, 1.4.1 Use of colour |
| Orientation | Reading guide (a bar that follows the pointer), Reading mask (dims everything except the line being read), Big black cursor, Big white cursor, Stop animations | 2.2.2 Pause, stop, hide, 2.3.3 Animation from interactions |

Design decisions worth noting:
- **The toolbar itself is never filtered** (invert, monochrome…), so a visitor can always see it and switch back (H3 User control).
- **Text size reflows the layout** instead of squeezing it: the menu folds into ☰ sooner, trip cards drop to 2 then 1 columns, and the hero grows. Wider fonts and spacing trigger the same reflow. Testing found the navbar wrapping with the dyslexia font, which led to this rule.
- **Windows contrast themes** switched on in the operating system are also respected (`forced-colors`).
- Testing with screenshots found that **Invert colours** left inverted text on an un-inverted background; this was fixed before release.

Other accessibility work:
- Slide dots have a 24×28px touch target (WCAG 2.5.8); footer links are at least 24px tall; buttons are at least 44px tall.
- Visible keyboard focus everywhere: a dark amber outline (#9A5B00) in light mode, which reaches 5.4:1 on white and 3.4:1 on the dark hero (WCAG 1.4.11); bright amber in dark mode.
- Dialogs use the native `<dialog>` element (focus trapping, Esc to close, labelled titles).
- Right-to-left layout for Urdu, Arabic and Persian.
- Images have alt text; decorative icons are hidden from screen readers.

---

## 3. Second evaluation round (24 issues) and fixes

A second heuristic walkthrough, with axe-core scans, found 24 issues. Severity uses Nielsen's 0–4 scale. After the fixes, axe reports **0 violations** on all 13 pages tested.

| ID | Sev. | Problem found | Heuristic | Fix |
|---|---|---|---|---|
| I-01 | 4 | Placeholder WhatsApp number and bank IBAN | H2, H9 | **Open:** the club owner must enter the real values in the site settings (`.env.local`) |
| I-02 | 3 | FAQ said "click Reserve and transfer" with no mention of the account, receipt or check | H2, H10 | FAQ rewritten in all 22 languages: free account, 50% advance, upload receipt, confirmation on WhatsApp and email |
| I-03 | 3 | Trip and gallery photos showed other places (some not even in Pakistan) | H2 | Gallery replaced with 36 of the club's own photos (Kumrat, Mushkpuri, Katora Lake, Jahaz Banda, Margalla Trails 3–5); trip covers replaced with matching photos |
| I-04 | 3 | Floating voice-assistant button covers form fields and buttons | H8 | Becomes a small round button on sign-in, custom-trip and account pages and while typing; hidden while typing on phones |
| I-05 | 2 | "Reserve seat" on a card only opened trip details | H4 | Opens the popup straight at the booking step |
| I-06 | 2 | Same action named differently (Log in / Sign in, Booking / Reservation, Title Case) | H4 | One set of terms: "Sign in", "Create account", "Reserve seat", "Confirm reservation"; labels in sentence case |
| I-07 | 2 | "Subscribe" with an email box actually opened WhatsApp | H2 | Replaced by a "Join on WhatsApp" button with the line "We share new trip dates on WhatsApp. No email needed." |
| I-08 | 2 | Price and "Reserve seat" only visible after scrolling the whole itinerary | H6 | Price, seats left and actions stay pinned to the bottom of the popup |
| I-09 | 2 | Pay-before-confirmation not explained | H5 | Shows the exact advance amount ("Pay now to confirm (50% advance)") and a full-refund promise if the trip fills up |
| I-10 | 2 | Small text (12–13px) on tags, badges and steps | Accessibility | Raised to 13–14px minimum |
| I-11 | 2 | Amber focus outline was only 2.2:1 on white | Accessibility | New focus colour with ≥3:1 on light and dark backgrounds |
| I-12 | 2 | Pages had no `h1`; headings skipped levels | Accessibility | Every page has one `h1`; trip cards, footer and side cards use the right levels |
| I-13 | 2 | Accessible names didn't match visible text (logo, Sign-in link); invalid `aria-expanded` on radio buttons | Accessibility | Names match the visible text; radios use `aria-controls` |
| I-14 | 2 | 404 page had no menu or footer (dead end) | H3, H9 | 404 page uses the normal site layout with links to Home, Hikes, Tours and Search |
| I-15 | 2 | Phone menu could not be closed with Esc | H3 | Esc closes it and returns focus to the menu button |
| I-16 | 2 | Empty password box showed "••••••••" and looked filled in | H5 | Placeholder removed |
| I-17 | 1 | Search placeholder too long, cut off on phones | H8 | Shortened to "Try “easy hike under 5000”" |
| I-18 | 1 | Footer "FAQ" link opened the top of the About page | H6 | Links straight to the FAQ section (`/about#faq`) |
| I-19 | 1 | Required consent checkbox for updates | H8 | Removed together with the email form (I-07) |
| I-20 | 1 | Flag and currency were two buttons that did the same thing | H8 | Merged into one button |
| I-21 | 1 | Sign-up panel didn't say an account is needed to book | H10 | "Create a free account to reserve seats and keep every trip in one place." |
| I-22 | 1 | Slideshow dots only 16px wide | Accessibility | 24px wide target |
| I-23 | 1 | Hero logo repeated the navbar logo; stats band misaligned with the content | H8 | Hero logo removed; stats band lines up with the page content |
| I-24 | 1 | Lightbox arrows had generic names | H4 | "Previous photo" / "Next photo" |

**New feature from user feedback: place ratings.** Each gallery cover shows its average star rating (or "No ratings yet"). Inside an album, signed-in members can rate the place from 1 to 5 stars. Each person has one rating per place and can change it. The photo captions on album photos were removed at the user's request; screen readers still hear a description of each photo.

---

### Usability-test findings (round 3)

| ID | Sev. | What the participant did | Heuristic | Fix |
|---|---|---|---|---|
| U-01 | 3 | After signing in and returning to the home page, the participant could not find "My bookings". It was hidden inside the name drop-down menu. | H6 Recognition, H1 Visibility | When a member is signed in, **Dashboard** is the first item of the main menu (bookings and profile live there) and "Home" and "About us" leave the menu to make room (the logo still goes home; About us stays in the footer). A "My bookings" link is on the "Seat held!" screen and in the voice assistant. A first try as a separate header button made the header crowded, so it was moved into the menu. Sign-in keeps `?view=bookings` so members land on the list. |
| U-02 | 3 | There was no way to cancel a booking online. | H3 User control | **Cancel booking** button on every upcoming pending or approved booking. A confirmation dialog states the refund outcome under the published policy (full refund 7+ days before departure), with "Keep my booking" as the default. The "Cancel booking" button is red (the danger colour) and the final "Yes, cancel booking" is solid red. Approved seats are released automatically and the admin sees "Cancelled by member" with the refund note. |

---

## 4. Suggested user testing (to validate the fixes)

1. **Think-aloud tasks** with 5 participants, including at least 2 aged 60+:
   - Find a hike for this weekend and check what's included.
   - Book 2 seats and upload a payment receipt.
   - Make the text larger and switch to high contrast.
   - Request a custom trip for a group of 12.
2. **Measures:** task success rate, time on task, error count, and the **System Usability Scale (SUS)** questionnaire after the session (target score ≥ 68).
3. Compare results with and without the display settings for the older participants.

---

## 5. Where to find each change in the code

| Feature | File |
|---|---|
| Display preferences (state, persistence, pre-paint script) | `components/DisplayPrefs.tsx` |
| Accessibility panel UI | `components/AccessibilityPanel.tsx` |
| Pausable slideshow | `components/HeroSlideshow.tsx` |
| Booking steps, ✕ button, difficulty help, WhatsApp help | `components/TripDetailModal.tsx` |
| Result count | `components/TripBrowser.tsx` |
| "Please wait" status popup for every server action | `components/WaitOverlay.tsx` |
| Skip link | `app/(site)/layout.tsx` |
| All display-mode styles | `app/globals.css` ("Display & accessibility preferences" section) |
| Translations (22 languages) | `lib/i18n/` |
| Place ratings (badge and star picker) | `components/PlaceRating.tsx`, `supabase/ratings.sql` |
| 404 page inside the site layout | `app/not-found.tsx` |
