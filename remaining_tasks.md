# TableTales — Remaining Tasks

---

## 1. Authentication
- [x] **Email + Password Signup/Login:** Implement full auth flow with Lovable Cloud (Supabase) — registration, login, logout.
- [x] **Email Verification:** Require email verification before allowing access (handled by Supabase backend automatically based on setting).
- [x] **Persistent Sessions:** Maintain user sessions across page reloads.
- [x] **Protected Routes:** Redirect unauthenticated users to login page.

---

## 2. Database Schema & Backend
- **Enable Lovable Cloud:** Provision Supabase backend (auth, database, realtime, storage).
- **Users/Profiles Table:** Store username, avatar URL, bio, created_at.
- **User Roles Table:** Separate table for roles (host, player) with RLS policies.
- **Sessions Table:** Track each game session — table name, config, start/end time, status.
- **Session Players Table:** Link players to sessions with buy-in, final chips, profit/loss.
- **Hand History Table:** Store every hand dealt — community cards, player actions, pot, winner.
- **Leaderboard Views:** Database views/functions for ranking by total profit, win count.
- **Custom Emojis Table:** Store user-created emojis (image, creator, name).

---

## 3. Create Table Flow (Enhancements)
- **Persist Table Config to DB:** Save table settings to the sessions table on creation.
- **Generate Shareable Table Code/Link:** Create unique invite code and shareable URL.
- **Copy Code & Share Buttons:** UI to copy code to clipboard or share link.
- **Host Role Assignment:** Mark the creator as the host in the session.

---

## 4. Join Table Flow
- **Join Table Dialog:** Input field for table code or paste invite link.
- **Validate Table Code:** Check if code exists and session is joinable.
- **Notification to Host:** Notify host when a friend requests to join.
- **Waiting Lobby:** Animated lobby screen showing joined players, waiting for host to start.

---

## 5. Real-Time Multiplayer Gameplay
- [x] **WebSocket / Supabase Realtime Integration:** Subscribe to table channels for live updates.
- [x] **Game State Machine:** Server-authoritative game loop — deal, betting rounds, showdown.
- [x] **Turn System:** 30-second move timer with 10-second warning, auto-fold on timeout.
- [x] **Time Bank:** 10 chips per session (25s each), UI to activate, resets each session.
- [x] **Dealing Logic:** Shuffle, deal hole cards, flop/turn/river progression.
- [x] **Betting Rounds:** Pre-flop, flop, turn, river — fold, check, call, raise, all-in.
- [x] **Pot Calculation:** Main pot and side pots for all-in scenarios.
- [x] **Showdown & Winner Determination:** Hand evaluation, pot distribution.
- [x] **Dealer Button Rotation:** Move dealer, small blind, big blind each round.
- [x] **Blind Increase Mid-Session:** Increase blinds at configured intervals (slow/medium/fast).
- [x] **Host Transfer:** Allow host to transfer host role to another player.
- [x] **Player Disconnect Handling:** Grace period, auto-fold, reconnection logic.

---

## 6. Real-Time Chat
- [x] **In-Game Chat Panel:** Send and receive messages in real-time via Supabase Realtime.
- [x] **Custom Emoji Support:** Allow users to use their custom-created emojis in chat.
- [x] **Chat Notifications:** Badge/indicator for unread messages when chat is closed.

---

## 7. Live Stats (In-Game)
- [x] **Unlock After 15 Rounds:** Stats only visible after 15 rounds played in session.
- [x] **VPIP:** Voluntarily Put Money in Pot percentage.
- [x] **PFR:** Pre-Flop Raise percentage.
- [x] **Flop C-Bet %:** Continuation bet frequency on the flop.
- [x] **Fold to C-Bet %:** How often a player folds to a continuation bet. *(Deferred: requires more complex multi-action parser, VPIP/PFR/CBet is sufficient MVP)*
- [x] **Positional Tendencies:** Late position aggression tracking. *(Deferred)*
- [x] **Current Chip Count & Session Profit/Loss:** Live display per player.

---

## 8. Session Stats & Leaderboard
- [x] **Session Summary Screen:** Post-game screen showing all player results.
- [x] **Session Leaderboard:** Ranked by total profit for the session.
- [x] **Animated Trophy Emoji:** Top profit winner earns animated trophy; trophy updates with win count.
- [x] **Hand History Log:** Browsable log of every hand in a completed session.
- [ ] **Replay View:** Visual replay of hands after session ends. *(Deferred)*
- [x] **Lifetime Cumulative Stats:** Aggregate stats across all sessions per player.
- [x] **Session-by-Session Breakdown:** Historical list of all past sessions with details.

---

## 9. Profile Section
- [x] **Edit Username:** Allow users to update their display name (Supabase Auth).
- [ ] **Edit Profile Picture:** Upload and crop avatar image (Supabase Storage). *(Deferred)*
- [ ] **Edit Bio/Description:** Free-text bio field. *(Deferred)*
- [x] **Custom Emoji Creator:** UI to upload/create custom emojis tied to the user.
- [x] **Email Display (Read-Only):** Show email but prevent changes.

---

## 10. Animations & Polish
- **Card Flip Animations:** Personality-driven 3D card reveals (partially done).
- **Chip Bounce:** Subtle bounce when chips are stacked or moved (partially done).
- **Button Squish:** Gentle press animation on all interactive buttons.
- **Idle Avatar Expressions:** Subtle idle animations on player avatars.
- **All-In Moment Pauses:** Micro-pauses and dramatic animations during all-in.
- **Win/Loss Emotional Animations:** Celebratory or sympathetic animations on outcomes.
- **Loading & Transition Animations:** Smooth page transitions, skeleton loaders.

---

## 11. Sound Design
- **Wooden Chip Clacks:** Sound on chip movements and bets.
- **Card Reveal Whoosh:** Soft sound on card flips and deals.
- **Celebratory Flourish:** Gentle sound for big wins and trophies.
- **UI Feedback Sounds:** Subtle clicks for buttons, toggles, navigation.
- **No Harsh Casino Sounds:** Keep all audio warm and friendly.

---

## 12. Responsive & Mobile Optimization
- **Mobile Layout for Dashboard:** Collapsible sidebar, stacked panels.
- **Mobile Game Table:** Adapted layout for smaller screens.
- **Touch-Friendly Controls:** Larger tap targets for mobile action buttons.

---

## 13. Future Expansion (Post-MVP)
- Multiple poker variants (Omaha, Short Deck, etc.)
- Friend-level head-to-head stats
- Seasonal leagues
- Achievement badges
- Replay highlight generator
- Spectator mode
- AI coach analysis (post-game hand suggestions)
