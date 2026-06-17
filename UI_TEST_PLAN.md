# UI Test Plan

Manual testing guide for the Real-Time Alert System frontend. This document outlines step-by-step test scenarios to verify UI functionality.

---

## Prerequisites

1. Start the mock SSE server: `cd mock-server && npm start` (runs on :4000)
2. Start the application: `cd app && npm run dev` (backend on :4001, frontend on :5173)
3. Open http://localhost:5173 in your browser

---

## UI Layout Overview

The UI is organized into these sections:

### 1. Header Bar (Top)
- **Title**: "Real-Time Alert System"
- **Status indicators** (left to right):
  - Upstream SSE connection status (dot: green=connected, yellow=connecting, red=disconnected)
  - Alert stream status (SSE connection to browser)
  - Event count · Alert count · Bad event count

### 2. Upstream Connection Panel
- **URL input field**: Shows current SSE server URL (default: http://localhost:4000/events)
- **Connect button**: Establish/reconnect to SSE source
- **Disconnect button**: Stop receiving events

### 3. Rules Panel (Left column)
- **New Rule Form**: Create alert rules
  - Name (required)
  - Source (optional)
  - Metric (required)
  - Operator dropdown: >, >=, <, <=, ==, !=
  - Threshold (number)
  - Cooldown seconds (default: 30)
  - "Create rule" button
- **Rules List**: Existing rules with toggle, edit, delete actions

### 4. Live Alerts Panel (Right column)
- **Alert feed**: Real-time triggered alerts
- Each alert shows: Rule name, source, metric, value vs threshold, timestamp

### 5. Events Panel (Bottom, full width)
- **Events table**: All received events
- Columns: ID, Source, Metric, Value, Timestamp
- Shows last 100 events

### Screenshots of UI
### Full page with Rule configration, Event Feed, and Alert Feed
<img width="1593" height="968" alt="page1" src="https://github.com/user-attachments/assets/9053020d-2a9b-4820-816e-f1bd0961951d" />
<img width="1589" height="966" alt="page2" src="https://github.com/user-attachments/assets/52ae3a92-d12c-44a3-961d-7f404db3a293" />

### Edit rule modal
<img width="1591" height="967" alt="edit" src="https://github.com/user-attachments/assets/0e8c3375-882f-4623-a148-46b0fb071c4e" />

---

## Test Scenarios

### Test 1: Initial Page Load

**Steps:**
1. Open http://localhost:5173 with both servers running

**Expected:**
- Header shows: green dot for "Upstream: connected", green dot for "Alert stream: open"
- Counters show: "0 events · 0 alerts · 0 bad" (or counts from previous session if DB persists)
- Upstream URL shows: `http://localhost:4000/events`
- Rules list shows: "No rules yet. Create one to start evaluating events."
- Live alerts panel shows: Empty or previously persisted alerts
- Events panel shows: Empty table or previously persisted events

---

### Test 2: Create a Rule

**Steps:**
1. In the "New rule" form, enter:
   - Name: "High error rate"
   - Source: `checkout-api`
   - Metric: `error_rate`
   - Operator: `>`
   - Threshold: `5`
   - Cooldown: `10`
2. Click "Create rule"

**Expected:**
- Rule appears in the Rules list below
- Rule shows: "High error rate" with condition "checkout-api · error_rate > 5"
- Toggle switch shows "Enabled"
- Edit and Delete buttons are visible
- Form resets to empty/default values

---

### Test 3: Rule Triggers Alert

**Prerequisites:** Test 2 completed (rule for error_rate > 5 on checkout-api)

**Steps:**
1. Wait for the mock server to emit events (one every second)
2. Mock sends: `error_rate: 2.1` (below threshold) — no alert
3. Mock sends: `error_rate: 7.5` (above threshold) — **ALERT**
4. Mock sends: `error_rate: 8.2` (above threshold) — check cooldown

**Expected:**
- After step 3: Alert appears in "Live alerts" panel:
  - "High error rate" 
  - Detail: "checkout-api error_rate=7.5 > 5"
  - Timestamp shown
- Events table shows all events including the triggering one
- Counter updates: "X events · 1 alert · 0 bad"
- After step 4: No new alert (within 10s cooldown)

---

### Test 4: Disable/Enable Rule

**Steps:**
1. Find the rule created in Test 2
2. Click the toggle switch to change from "Enabled" to "Disabled"
3. Wait for mock to send error_rate > 5
4. Click toggle again to re-enable

**Expected:**
- Step 2: Toggle shows "Disabled", rule card fades (opacity reduced)
- Step 3: No alert triggers (rule is disabled)
- Step 4: Toggle shows "Enabled", rule card returns to full opacity
- Subsequent matching events trigger alerts again

---

### Test 5: Edit Rule (via Modal)

**Steps:**
1. Click "Edit" button on the rule from Test 2
2. Modal popup appears with form pre-filled:
   - Name: "High error rate"
   - Source: "checkout-api"
   - etc.
3. Change threshold from `5` to `10`
4. Click "Save changes"
5. Modal closes

**Expected:**
- Step 2: Modal overlay appears, background dims
- Rule list updates to show new condition: "error_rate > 10"
- Old alerts remain in feed
- New events must have error_rate > 10 to trigger

---

### Test 6: Edit Rule and Cancel

**Steps:**
1. Click "Edit" on a rule
2. Change some fields
3. Click outside the modal OR press Escape (if implemented) OR click × button

**Expected:**
- Modal closes
- Original rule values remain unchanged
- No network request sent

---

### Test 7: Delete Rule

**Steps:**
1. Click "Delete" button on a rule
2. Confirm (if prompted) or observe immediate deletion

**Expected:**
- Rule disappears from the list
- No alerts trigger for that rule anymore
- Existing alerts remain in the feed (historical record)

---

### Test 8: Upstream Connection Control

**Steps:**
1. Click "Disconnect" button in upstream panel
2. Observe for 10 seconds
3. Click "Connect" button (or change URL and connect)

**Expected:**
- Step 1: 
  - Status dot turns red "disconnected"
  - "Alert stream" may show "connecting" briefly then back to "open"
  - No new events appear in the table
- Step 2: Counters freeze, no new alerts
- Step 3: 
  - Status dot turns green
  - Events resume appearing
  - May see a burst of events if buffer accumulated

---

### Test 9: Change Upstream URL

**Steps:**
1. Change URL field to a different value (e.g., `http://localhost:9999/events`)
2. Click "Connect"

**Expected:**
- Status shows "connecting" then "disconnected" (invalid URL)
- Or if valid: connects to new source
- Error message appears if connection fails
- Events from old source stop, new events from new source appear

---

### Test 10: Form Validation

**Steps:**
1. Try to create rule with empty Name
2. Try to create rule with empty Metric  
3. Try to create rule with non-numeric Threshold
4. Try to create rule with negative Cooldown

**Expected:**
- Each case shows inline error: "Name is required", "Metric is required", etc.
- Rule is not created
- Form stays populated with entered values

---

### Test 11: Create Rule Without Source (Global)

**Steps:**
1. Create rule:
   - Name: "Any high latency"
   - Source: (leave blank)
   - Metric: `latency_ms`
   - Operator: `>`
   - Threshold: `1000`
   - Cooldown: `30`
2. Wait for events

**Expected:**
- Rule shows condition as "any · latency_ms > 1000"
- Triggers for `latency_ms` events from ANY source (checkout-api, payment-worker, etc.)

---

### Test 12: Cooldown Deduplication

**Steps:**
1. Create rule with cooldown: `60` (1 minute)
2. Wait for triggering event
3. Note alert appears
4. Wait for another triggering event within 60 seconds
5. Wait 60+ seconds for another triggering event

**Expected:**
- Step 3: Alert appears
- Step 4: No alert (suppressed by cooldown)
- Step 5: Alert appears again (cooldown expired)

---

### Test 13: Persisted Data on Reload

**Steps:**
1. Create several rules, let some alerts trigger
2. Refresh the browser page (F5)

**Expected:**
- Rules list reloads with all previously created rules
- Events table shows persisted events from SQLite
- Alerts panel shows persisted alerts
- Connection automatically re-establishes
- Counters reflect database totals

---

### Test 14: Multiple Rules Same Metric

**Steps:**
1. Create rule A: error_rate > 5, cooldown 10
2. Create rule B: error_rate > 3, cooldown 30
3. Wait for event: error_rate = 4

**Expected:**
- Only Rule B triggers (4 > 3, but 4 is not > 5)
- One alert appears

---

### Test 15: Zero Cooldown (Always Fire)

**Steps:**
1. Create rule with cooldown: `0`
2. Wait for multiple matching events

**Expected:**
- Every matching event triggers an alert
- Multiple identical alerts may appear in feed
- No deduplication

---

## Visual/Layout Checks

### Responsive Design
**Steps:**
1. Open DevTools (F12)
2. Toggle device toolbar
3. Select mobile viewport (e.g., iPhone SE)

**Expected:**
- Layout switches to single column
- Panels stack vertically
- Forms remain usable
- Text remains readable

### Dark Theme
**Expected:**
- Background: dark (#0f1115)
- Panels: slightly lighter (#181b22)
- Text: light (#e6e8ec)
- Accents: blue (#4f8cff), green (#38c172), red (#ff5d5d)

---

## Troubleshooting Common Issues

| Issue | Diagnostic Steps |
|-------|-----------------|
| No events appearing | Check upstream connection status (should be green). Verify mock server is running on correct port. |
| Alerts not triggering | Verify rule is Enabled. Check metric name matches exactly (case-sensitive). Check threshold logic. |
| Modal won't close | Click outside modal area or × button. Check browser console for JS errors. |
| Form validation errors | All required fields must be filled. Threshold/cooldown must be valid numbers. |
| Stale data after reconnect | Events/alerts are persisted; new events append to existing list. |

---

## End-to-End Verification Flow

A complete walkthrough to verify the system works end-to-end:

1. **Start fresh**: Clear browser cache or use incognito
2. **Connect**: Verify green status indicators
3. **Create rule**: "CPU High" metric=cpu operator=> threshold=80 cooldown=5
4. **Wait**: Observe events flowing in Events panel
5. **Trigger**: Wait for cpu > 80 event or use curl to mock one
6. **Verify alert**: Alert appears in Live alerts panel
7. **Edit rule**: Change threshold to 90
8. **Verify no alert**: Old cpu=85 events no longer trigger
9. **Disable rule**: Toggle off, verify no new alerts
10. **Delete rule**: Rule removed, but historical alerts remain
11. **Reconnect**: Disconnect and reconnect, verify flow resumes
12. **Persist**: Refresh page, verify all data intact
