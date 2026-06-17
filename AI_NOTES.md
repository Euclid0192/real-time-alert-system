# AI Development Notes

## AI Tools Used

* Claude Code (Cursor IDE integration) - Primary development assistant
* Cursor IDE - Development environment with AI features

## What Was Asked of AI

* Created mock SSE server with mock data covering different scenarios of events
* Analyzed requirements and used plan mode to draft implementation plan
* Implemented backend and frontend restructuring into organized folders
* Created unit tests covering event schema validation, rule engine, cooldown tracker, and SSE client
* Code implementation after I approve the implementation plan with consideration

## How I Used AI

* Use for initial understanding, clarification of the requirements
* Discussing high-level design pros and cons, learning about terms like SSE and how it works
* Given requirements, draft implementation plan outlining all details and steps. I then read through, validate them first before use Claude to implement for me
* After implementation, verify to make sure the code works
  * by unit tests, thinking of edge cases/scenarios along with sample tests cases in instruction to write unit tests
  * by UI testing: watching UI to make sure the events come through to UI, being properly processed and alerts are triggered and shown on UI
* Use Cursor IDE to scaffold and format docs based on my desired structure and details

## AI-Generated Suggestions Accepted

* Implementation plan structure
* Domain-based folder organization
* Unit test coverage patterns

## AI-Generated Suggestions Rejected or Changed

* Initial unorganized code - Rejected in favor of clear domain separation
* Dedup logic: initially using map to track in-memory, but later I made it persistent for consistency by querying the database instead
* Excessive mock event types - Reduced to 3 key invalid cases per user request

## Bugs/Incorrect Assumptions Found in AI Output

* Missing key parameter in merge() function calls - AI initially wrote merge(prev, incoming, seen, limit) but the function signature required a 5th key parameter. Fixed by adding eventKey and alertKey.
* React key collision in EventFeed - AI used e.id as React key, but event IDs repeat when upstream reconnects. Fixed by using composite key `${e.id}|${e.timestamp}`.
* History seeding causing deduplication issues - AI included history fetching that pre-populated the seen Set, causing live events to be incorrectly filtered as duplicates. Fixed by removing history seeding from the live feed.
