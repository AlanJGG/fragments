# Content Negotiation Integration Test

# 1. Create a Markdown fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Hello **World**`

HTTP/1.1 201

[Captures]
url: header "Location"

# 2. Missing Accept header returns the original format.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/markdown"
header "Vary" contains "Accept"
body == "Hello **World**"

# 3. A universal wildcard returns the original format.
GET {{url}}
Accept: */*
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/markdown"

# 4. A text wildcard returns the original format.
GET {{url}}
Accept: text/*
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/markdown"

# 5. Select the format with the highest quality value.
GET {{url}}
Accept: text/plain;q=0.5, text/html;q=0.9
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/html"
body contains "<strong>World</strong>"

# 6. Fall back to a supported representation.
GET {{url}}
Accept: application/pdf;q=1, text/html;q=0.8
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/html"

# 7. Discard representations with q=0.
GET {{url}}
Accept: text/html;q=0, text/plain;q=0.5
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "Hello World"

# 8. Reject requests with no acceptable representation.
GET {{url}}
Accept: text/html;q=0, text/markdown;q=0, text/plain;q=0
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

# 9. Prefer the more specific representation.
GET {{url}}
Accept: text/*;q=0.8, text/html;q=0.8
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/html"

# 10. Respect client order with equal quality and specificity.
GET {{url}}
Accept: text/plain;q=0.8, text/html;q=0.8
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"

# 11. Respect a specific exclusion over a wildcard.
GET {{url}}
Accept: text/markdown;q=0, text/*;q=0.8
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/"
header "Content-Type" not startsWith "text/markdown"

# 12. Reject unsupported media types.
GET {{url}}
Accept: application/pdf
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 406

[Asserts]
jsonpath "$.error.code" == 406
header "Vary" contains "Accept"

# 13. Verify that the original representation is unchanged.
GET {{url}}
Accept: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Hello **World**"

# 14. Delete the test fragment.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204
