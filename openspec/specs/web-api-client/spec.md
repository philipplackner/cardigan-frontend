# web-api-client Specification

## Purpose
Defines how the web client reaches the Cardigan API: where requests go, how the contract is generated and kept in step, how responses are validated, and how every failure becomes one error type the features handle.

## Requirements

### Requirement: Requests go to the same-origin API base path
The web client SHALL send every API request to the configured API base path, which is `/api/v1` on the app's own origin outside tests. Loading the API client SHALL fail with an error naming `VITE_API_BASE_URL` when the base path is missing or is not a path that starts with exactly one `/`, has at least one segment and contains only URL path characters. No request is sent in that case. Only in test mode MAY the base be an absolute `http` or `https` URL without query or fragment.

#### Scenario: Request URL
- **WHEN** the client requests `/users/me` with the base path `/api/v1` on `https://cardigan.example`
- **THEN** the request goes to `https://cardigan.example/api/v1/users/me`

#### Scenario: Protocol-relative base rejected
- **WHEN** the configured base path is `//evil.example/api`
- **THEN** loading the API client fails before any request is sent

#### Scenario: Host tricks rejected
- **WHEN** the configured base path is `/\evil.example/api`, `/`, or `/` followed by a tab, carriage return or line feed and `/evil.example/api`
- **THEN** loading the API client fails before any request is sent

#### Scenario: Absolute base outside tests
- **WHEN** an app built outside test mode is configured with `https://evil.example/api/v1`
- **THEN** loading the API client fails before any request is sent

#### Scenario: Missing base path
- **WHEN** no base path is configured
- **THEN** loading the API client fails with an error that names `VITE_API_BASE_URL`

### Requirement: Request body encoding
A request with a JSON body SHALL send it serialized with the content type `application/json`. A form-data body SHALL be sent as is, with the content type the browser sets including the multipart boundary. A request without a body SHALL send no content type.

#### Scenario: JSON body
- **WHEN** a POST is sent with the body `{ "name": "Work" }`
- **THEN** the server receives that JSON with the content type `application/json`

#### Scenario: Form data
- **WHEN** a POST is sent with a form-data body containing a file
- **THEN** the server receives a `multipart/form-data` content type with a boundary

#### Scenario: No body
- **WHEN** a GET is sent
- **THEN** the request has no body and no content type

### Requirement: Query parameters
The client SHALL encode query parameters into the URL and leave out parameters whose value is absent.

#### Scenario: Absent parameter
- **WHEN** a request is sent with the query parameters `search = "a b"` and `label` absent
- **THEN** the URL contains `search=a+b` or `search=a%20b` and no `label` parameter

### Requirement: Dev proxy target
In development and preview, requests to `/api` SHALL be proxied to `http://localhost:8080`, or to the target a developer sets in their local, uncommitted environment file. That setting SHALL NOT be included in the built app.

#### Scenario: Default target
- **WHEN** a developer runs the dev server without a local proxy setting
- **THEN** `/api` requests reach `http://localhost:8080`

#### Scenario: Local override
- **WHEN** a developer sets the proxy target to `http://localhost:9090` in their local environment file
- **THEN** `/api` requests reach `http://localhost:9090` and the built bundle contains no reference to that target

### Requirement: Responses are validated against the generated contract
Every successful response the caller reads a value from SHALL be parsed with the schema generated from the committed OpenAPI document before the app uses it. Unknown response fields SHALL be ignored. A missing or empty body, a body that is not JSON, or a body that does not match the schema SHALL fail as a serialization error. A call that reads no value SHALL ignore the response body.

#### Scenario: Valid response
- **WHEN** `GET /users/me` answers 200 with `id`, `email` and `createdAt` in the documented formats
- **THEN** the call returns those values

#### Scenario: Extra field
- **WHEN** the same response also contains a field the contract doesn't document
- **THEN** the call succeeds and the extra field is dropped

#### Scenario: Missing required field
- **WHEN** the response lacks `email`
- **THEN** the call fails with the kind `serialization`

#### Scenario: Not JSON
- **WHEN** a 200 response body is `<html>`
- **THEN** the call fails with the kind `serialization`

#### Scenario: Empty body
- **WHEN** a call that reads a value gets 204 with no body
- **THEN** the call fails with the kind `serialization`

### Requirement: Unknown enum values are tolerated
Enum fields in responses SHALL accept any string, so a value added by the backend does not fail the response. Enum fields in request bodies SHALL stay limited to the documented values at compile time.

#### Scenario: New label color
- **WHEN** a label response contains a `color` value the committed contract doesn't list
- **THEN** the response parses and the value is passed on as a string

### Requirement: Failures become one error type
Every failed API call SHALL reject with the client's error type, carrying a kind, and for HTTP error responses the status. The only exception is a request the caller cancels through its abort signal, which SHALL reject with that signal's abort reason, the same object.

#### Scenario: Network failure
- **WHEN** the request cannot reach the server
- **THEN** the call fails with the kind `network`

#### Scenario: Cancelled request
- **WHEN** the caller aborts the request
- **THEN** the call rejects with the signal's abort reason itself, not the client's error type

### Requirement: Error kind follows the HTTP status
An error response SHALL get its kind and its status from the HTTP status code of the response, never from the `status` field of the body: 400 and 422 `badRequest`, 401 `unauthorized`, 403 `forbidden`, 404 `notFound`, 408 `timeout`, 409 `conflict`, 413 `payloadTooLarge`, 429 `tooManyRequests`, any 5xx `server`, any other status `unknown`. The kind SHALL NOT depend on the error code.

#### Scenario: Unauthenticated
- **WHEN** `GET /users/me` answers 401 with code `UNAUTHENTICATED`
- **THEN** the call fails with the kind `unauthorized`, status 401 and code `UNAUTHENTICATED`

#### Scenario: Internal error
- **WHEN** it answers 500 with code `INTERNAL_ERROR`
- **THEN** the call fails with the kind `server`, status 500 and code `INTERNAL_ERROR`

#### Scenario: Unknown code
- **WHEN** a response is 409 with a code the client doesn't know
- **THEN** the call fails with the kind `conflict` and that code

#### Scenario: Unsupported media type
- **WHEN** a response is 415
- **THEN** the call fails with the kind `unknown` and status 415

#### Scenario: Body status differs
- **WHEN** a response is 503 with complete problem details whose `status` is 409 and code `CONFLICT`
- **THEN** the call fails with the kind `server`, status 503 and code `CONFLICT`

### Requirement: Problem details are read strictly
From a problem-details body the error SHALL carry `code` and the field errors with `field`, `code`, and `min` and `max` when present. The body SHALL count as problem details only when `type`, `title`, `status`, `detail`, `code` and `fieldErrors` are all present with their documented types and every field error is valid. Any other body SHALL give the status's kind with no code and no field errors. `title` and `detail` SHALL NOT be carried.

#### Scenario: Field errors
- **WHEN** a response is 400 `VALIDATION_FAILED` with field errors `name` `TOO_LONG` `max` 100 and `key` `INVALID_FORMAT`
- **THEN** the error carries both field errors with exactly those fields, codes and limits

#### Scenario: Proxy error page
- **WHEN** a response is 502 with an HTML body
- **THEN** the call fails with the kind `server`, status 502, no code and no field errors

#### Scenario: Incomplete problem details
- **WHEN** a response is 409 with `{ "code": "CONFLICT" }` and no other fields
- **THEN** the call fails with the kind `conflict`, status 409, no code and no field errors

#### Scenario: Broken field error
- **WHEN** a response is 400 with complete problem details whose `fieldErrors` contains an entry without `field`
- **THEN** the call fails with the kind `badRequest`, no code and no field errors

#### Scenario: Developer text not exposed
- **WHEN** a problem-details response contains `title` and `detail`
- **THEN** neither text is part of the error the features receive

### Requirement: Field error codes are normalized
Field error codes SHALL be passed on trimmed and in upper case, so features match them regardless of case and surrounding spaces. The top-level `code` SHALL be passed on exactly as sent.

#### Scenario: Lower-case field code
- **WHEN** a field error has the code ` too_long ` and the top-level code is `VALIDATION_FAILED`
- **THEN** the field error code is `TOO_LONG` and the top-level code is `VALIDATION_FAILED`

#### Scenario: Top-level code kept as sent
- **WHEN** the top-level code is `conflict`
- **THEN** the error's code is `conflict`

### Requirement: Retry-After on rate-limited responses
An error SHALL carry the wait from the `Retry-After` header in seconds when the header is a whole number from 1 to 86400 (24 hours). Otherwise the wait SHALL be absent.

#### Scenario: Valid header
- **WHEN** a response is 429 `RATE_LIMITED` with `Retry-After: 42`
- **THEN** the error has the kind `tooManyRequests` and a wait of 42 seconds

#### Scenario: Unusable header
- **WHEN** the header is missing, `0`, `-5`, `1.5`, `86401`, `99999999999999999999` or an HTTP date
- **THEN** the error has no wait

### Requirement: Request timeout
Each request SHALL fail with the kind `timeout` when it has not finished within 30 seconds, counted from the start of the request until the response body has been read, including the time to send the request body. A caller SHALL be able to set a different timeout for one request. When the caller's signal aborts before the timeout, the call SHALL reject with the abort reason. When the timeout fires first, it SHALL fail with `timeout` even if a caller's signal was given.

#### Scenario: Default timeout
- **WHEN** the server doesn't answer for 30 seconds
- **THEN** the call fails with the kind `timeout`

#### Scenario: Body stalls
- **WHEN** the server sends headers and part of the body, then nothing for 30 seconds
- **THEN** the call fails with the kind `timeout`

#### Scenario: Longer timeout for one call
- **WHEN** a caller sets 120 seconds and the server answers after 60 seconds
- **THEN** the call succeeds

#### Scenario: Abort before timeout
- **WHEN** a caller aborts after 5 seconds of a request with the default timeout
- **THEN** the call rejects with the signal's abort reason

### Requirement: No automatic repeats
The client SHALL NOT repeat a request on its own after a network failure, a timeout, a serialization failure or an error response. The one repeat after a 401 and a successful refresh that the shared `api-auth-tokens` › *Clients refresh once on an unauthenticated response* allows is specified by `web-auth-connect`, not here.

#### Scenario: POST after network failure
- **WHEN** a POST fails with the kind `network`
- **THEN** exactly one request was sent

### Requirement: Generated code matches the committed contract
The repository SHALL contain a committed copy of the backend's OpenAPI document and the code generated from it. A check SHALL fail when the committed generated code differs from what the committed document produces, and it SHALL run before every commit. The check SHALL NOT need the backend repository.

#### Scenario: Forgotten regeneration
- **WHEN** the committed OpenAPI document gains a field and the generated code was not regenerated
- **THEN** the check fails and names the generated files that differ

#### Scenario: Hand edit
- **WHEN** a generated file is edited by hand
- **THEN** the check fails

#### Scenario: In step
- **WHEN** the generated code was produced from the committed document
- **THEN** the check passes, whether or not the backend repository is present
