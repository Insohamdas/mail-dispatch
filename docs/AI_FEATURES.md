# AI-Powered Composer Features — Architecture & Design Document (`AI_FEATURES.md`)

This document provides the complete architectural, low-level design, and prompt engineering specifications for the two interactive AI features integrated into the ReachInbox Email Job Scheduler compose interface:
1. **Gmail-Style Inline Tab Autocomplete**
2. **Voice-to-Informal Cold Email Generator**

---

## 1. Conceptual Foundation: "What It Is Based On"

### 1.1 The Product Philosophy
These AI features are built on two foundational human-computer interaction (HCI) patterns pioneered by enterprise outreach and communication platforms:

1. **Gmail Smart Compose Pattern (Inline Predictive UX):**
   * **Origin:** Introduced by Google Research, Smart Compose reduces keystrokes by predicting sentence completions contextually while a user types.
   * **Application:** In an email scheduler, users often write repetitive pitch variations. By projecting ghost suggestions directly in front of the cursor, writers can draft high-converting copy without context-switching away from their composition workflow.

2. **Prompt-Driven Cold Outreach Pattern (Voice-to-Casual Campaign):**
   * **Origin:** Inspired by ReachInbox's core mission of translating user intent into personalized sequences with minimal input effort.
   * **Application:** Modern cold outreach converts highest when emails sound conversational, informal, and deeply human—not stiff or corporatized. Spoken voice dictation captures natural human speech cadence. The AI acts as a tone filter, structuring spoken thoughts into an informal email template while automatically embedding target CSV variables (`{{firstName}}`, `{{company}}`).

### 1.2 Rationale: Safe & Isolated Scope
To guarantee zero risk to core backend scheduling and execution engines, both features follow a strict **Isolated Scope & Fail-Open Design**:

```
 ┌─────────────────────────────────────────────────────────────┐
 │                  FRONTEND COMPOSE MODAL                     │
 │  ┌───────────────────────┐       ┌───────────────────────┐  │
 │  │ Tab Autocomplete UI   │       │ Voice Dictation UI    │  │
 │  └───────────┬───────────┘       └───────────┬───────────┘  │
 └──────────────│───────────────────────────────│──────────────┘
                │ Non-Blocking HTTP             │ REST Payload
                ▼                               ▼
 ┌─────────────────────────────────────────────────────────────┐
 │                  ISOLATED AI ROUTE HANDLERS                 │
 │  POST /api/ai/autocomplete       POST /api/ai/voice-compose │
 └──────────────┬───────────────────────────────┬──────────────┘
                │                               │
                ▼                               ▼
       [ OpenAI gpt-4o-mini ]          [ OpenAI gpt-4o-mini ]
```

* **Zero Queue / DB Coupling:** Neither endpoint interacts with PostgreSQL, Redis queues, or BullMQ workers. They exist purely as stateless, client-assisting API helpers.
* **Fail-Open Circuit Breaker:** If OpenAI returns a rate-limit error ($429$), a timeout, or if the API key is unconfigured, the UI silently falls back to standard manual text editing. The user experience remains uninterrupted, and email scheduling capability remains $100\%$ operational.

---

## 2. Architecture & High-Level Design (HLD / ALLD)

### 2.1 System Topology & Data Flow

#### Feature 1 Sequence: Inline Tab Autocomplete
```
User Typing ──► 450ms Debounce Timer ──► Abort Controller Cancel Stale Req
                                                 │
                                                 ▼
[Render Ghost Text] ◄── 200ms API Response ◄── POST /api/ai/autocomplete
        │
   [Tab Key] ──► Accept Suggestion & Append to State
```

#### Feature 2 Sequence: Voice Dictation to Informal Copy
```
Browser Speech API (Web Speech) ──► Live Speech-to-Text ──► User Clicks "Stop & Generate"
                                                                     │
                                                                     ▼
[Populate Modal Fields] ◄── JSON Payload ({subject, body}) ◄── POST /api/ai/voice-compose
```

### 2.2 Performance & Latency Mitigation Strategies

| Requirement | Strategy | Engineering Implementation |
| :--- | :--- | :--- |
| **Sub-300ms Autocomplete** | Model Selection & Token Cap | Uses `gpt-4o-mini` with `max_tokens: 25` and `temperature: 0.3`. |
| **Keystroke Flood Prevention** | Client-Side Debouncing | Suspends API calls until the user pauses typing for at least $450\text{ ms}$. |
| **Out-of-Order Execution** | AbortController Cancellation | Every new request cancels the active `Fetch` HTTP connection of any pending request. |
| **Client Audio Zero-Cost** | Browser Speech API | Uses Web Speech API (`SpeechRecognition`) natively—eliminates audio file uploads and Whisper API billing costs. |

---

## 3. Low-Level Design (LLD)

### 3.1 REST API Contracts

#### Endpoint 1: Inline Autocomplete
* **Route:** `POST /api/ai/autocomplete`
* **Request Headers:** `Content-Type: application/json`
* **Zod Request Schema:**
```typescript
import { z } from 'zod';

export const AutocompleteRequestSchema = z.object({
  subject: z.string().optional(),
  text: z.string().min(5, 'Requires at least 5 characters to predict context'),
  variables: z.array(z.string()).optional(), // e.g., ["firstName", "company"]
});
```
* **Response Payload ($200\text{ OK}$):**
```json
{
  "suggestion": " hope you're having a great week."
}
```

#### Endpoint 2: Voice Dictation Parsing
* **Route:** `POST /api/ai/voice-compose`
* **Request Headers:** `Content-Type: application/json`
* **Zod Request Schema:**
```typescript
export const VoiceComposeRequestSchema = z.object({
  transcript: z.string().min(3, 'Transcript too short'),
  variables: z.array(z.string()).optional(),
});
```
* **Response Payload ($200\text{ OK}$):**
```json
{
  "subject": "Quick question about {{company}}'s outbound tech stack",
  "body": "Hey {{firstName}},\n\nSaw what you're building over at {{company}} and loved the product approach. We recently built a tool that automates sequence execution without hitting rate limits.\n\nWould you be open to a quick 5-minute chat this Thursday?"
}
```

---

### 3.2 Frontend UI Component Layering & Alignment

To render the Gmail-style "Ghost Text" suggestion without line breaking or font drift, a **Dual-Layer Overlay Architecture** is used:

```
┌─────────────────────────────────────────────────────────────┐
│  CONTAINER (relative w-full font-sans text-sm)              │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │ BACKDROP DIV (absolute inset-0 pointer-events-none)   │  │
│  │ <span class="invisible">User typed text</span>          │  │
│  │ <span class="text-gray-400">Ghost suggestion</span>   │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │ INTERACTIVE TEXTAREA (relative bg-transparent)        │  │
│  │ User typed text (visible cursor)                      │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

#### Keyboard State Machine
* **Key Event `Tab`:** Intercepted via `e.preventDefault()`. Concatenates current value with `suggestion`. Resets `suggestion` state to empty string.
* **Key Event `Escape`:** Resets `suggestion` state to empty string.
* **Any Regular Character:** Updates text state; triggers debounced API call.

---

## 4. Prompt Engineering Blueprint

### 4.1 Gmail-Style Inline Autocomplete Prompt Architecture

#### System Prompt Construction
```text
You are an inline email autocomplete engine identical to Gmail Smart Compose.
Your sole task is to predict and complete the next 3 to 10 words of the user's sentence.

STRICT CONSTRAINTS:
1. Return ONLY the predicted continuation text.
2. Do NOT repeat any characters or words that the user has already typed.
3. Do NOT wrap your output in quotation marks, markdown, or JSON.
4. Maintain a natural, friendly, professional tone suited for business cold emails.
5. If target CSV variables are supplied, naturally incorporate them (e.g., {{firstName}}, {{company}}) ONLY if relevant to the context.

AVAILABLE VARIABLES:
{variablesList}
```

#### User Prompt Input
```text
Subject Context: {subject}
Text typed so far:
{text}
```

#### Parameter Calibration
* **Model:** `gpt-4o-mini`
* **Temperature:** $0.3$ (Lower temperature ensures predictable, grammatical continuations)
* **Max Tokens:** $25$ (Enforces brief, lightweight suggestions)
* **Top_P:** $0.9$

---

### 4.2 Voice Dictation to Informal Cold Email Prompt Architecture

#### System Prompt Construction
```text
You are an expert cold email copywriter for ReachInbox.
Your job is to translate raw, messy spoken voice transcripts into a clean, highly effective, informal cold outreach email.

INSTRUCTIONS:
1. Extract the user's intent for both the email Subject and the Email Body from the transcript.
2. Re-write the text into an informal, relaxed, human tone. 
3. Avoid all corporate jargon and stiff phrases (e.g., NEVER use "I hope this email finds you well", "Dear Sir/Madam", or "Touch base").
4. Keep the subject line under 7 words, casual, and lowercased where natural.
5. Keep the body short (under 100 words), focused on value, and end with a soft call-to-action (CTA).
6. Naturally inject relevant variables from the available list into the subject or body when mentioned or appropriate.

AVAILABLE CSV VARIABLES:
{variablesList}

OUTPUT FORMAT:
You MUST return strictly valid JSON with no markdown formatting around it:
{
  "subject": "string",
  "body": "string"
}
```

#### User Prompt Input (Spoken Transcript Example)
```text
Transcript:
"In the subject write quick question about their workflow, and in the main body say hi to their first name, tell them I loved what their company is doing in tech, and ask if they are free for a 5 minute chat this Thursday."
```

#### Sample Generated Output
```json
{
  "subject": "quick question about {{company}}'s workflow",
  "body": "Hey {{firstName}},\n\nLoved what your team is doing over at {{company}} recently.\n\nWe built a quick tool that helps teams streamline cold outreach without deliverability headaches. Would you be open to a 5-minute chat this Thursday to check it out?\n\nBest,"
}
```

#### Parameter Calibration
* **Model:** `gpt-4o-mini`
* **Response Format:** `{ type: "json_object" }`
* **Temperature:** $0.7$ (Higher temperature allows creative conversational rewriting)
* **Max Tokens:** $350$
* **Top_P:** $0.95$

---

## 5. Summary Matrix

| Metric / Dimension | Feature 1: Tab Autocomplete | Feature 2: Voice Composer |
| :--- | :--- | :--- |
| **Primary Goal** | Typing friction reduction | Conversational copy generation |
| **UX Pattern** | Gmail Smart Compose (Ghost text overlay) | Prompt-Driven Voice Input (Web Speech API) |
| **Model Calibration** | `gpt-4o-mini` ($T=0.3$, $\text{max\_tokens}=25$) | `gpt-4o-mini` ($T=0.7$, JSON mode) |
| **Client-side Triggers** | $450\text{ ms}$ debounced input + `Tab` key | Mic Button click (Start/Stop recording) |
| **Fault Isolation** | Silent fail-open (removes overlay) | Toast notification error fallback |