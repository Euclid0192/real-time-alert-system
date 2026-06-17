# AI Development Notes

## AI Tools Used

- **Claude Code** (Cursor IDE integration) - Primary development assistant
- **Cursor IDE** - Development environment with AI features

## What Was Asked of AI

1. **Created mock SSE server** with mock data covering all scenarios:
   - Valid events
   - Malformed JSON
   - Missing metric field
   - Non-numeric values

2. **Analyzed requirements and used plan mode** to draft implementation plan for:
   - Backend restructuring into domain folders (alerts/, rules/, events/, sse/)
   - Frontend restructuring into organized folders (api/, hooks/, components/, utils/)
   - Test reorganization into parallel structure

3. **Implemented based on the plan**:
   - Moved and reorganized all source files
   - Updated all import paths
   - Verified tests pass after refactoring

4. **Created unit tests** covering:
   - Event schema validation (valid events, malformed JSON, missing fields, type errors)
   - Rule engine (comparison operators, rule matching, evaluation)
   - Cooldown tracker (suppression, expiration, per-source tracking, clear on delete)
   - SSE client (buffer parsing, frame extraction, multiline data)

## AI-Generated Suggestions Accepted

- Implementation plan structure
- Domain-based folder organization
- Unit test coverage patterns
- Extraction of `timeOf()` helper to utils

## AI-Generated Suggestions Rejected or Changed

- **Initial unorganized code** - Rejected in favor of clear domain separation
- **Overly complex deduplication** - Simplified to global counters for session uniqueness
- **Excessive mock event types** - Reduced to 3 key invalid cases (malformed JSON, missing metric, non-numeric value) per user request

## Bugs/Incorrect Assumptions Found in AI Output

1. **Missing `key` parameter in `merge()` function calls** - AI initially wrote `merge(prev, incoming, seen, limit)` but the function signature required a 5th `key` parameter. Fixed by adding `eventKey` and `alertKey`.

2. **React key collision in EventFeed** - AI used `e.id` as React key, but event IDs repeat when upstream reconnects. Fixed by using composite key `${e.id}|${e.timestamp}`.

3. **History seeding causing deduplication issues** - AI included history fetching that pre-populated the `seen` Set, causing live events to be incorrectly filtered as duplicates. Fixed by removing history seeding from the live feed.
