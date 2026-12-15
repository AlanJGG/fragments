# GET Fragments Integration Test

# 1. Create a plain text fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Hello World`

HTTP/1.1 201

[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
ownerId: jsonpath "$.fragment.ownerId"
created: jsonpath "$.fragment.created"
updated: jsonpath "$.fragment.updated"

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.size" == 11

# 2. Retrieve the fragment list.
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragments" contains "{{id}}"

# 3. Retrieve the expanded fragment list.
GET http://localhost:8080/v1/fragments?expand=1
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragments[*].id" contains "{{id}}"

# 4. Retrieve the fragment metadata.
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{id}}"
jsonpath "$.fragment.ownerId" == "{{ownerId}}"
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.updated" == "{{updated}}"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 11

# 5. Retrieve the original fragment data.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
header "Content-Type" startsWith "text/plain"
body == "Hello World"

# 6. Attempt to list fragments without authentication.
GET http://localhost:8080/v1/fragments

HTTP/1.1 401

# 7. Attempt to retrieve data without authentication.
GET {{url}}

HTTP/1.1 401

# 8. Attempt to retrieve metadata without authentication.
GET {{url}}/metadata

HTTP/1.1 401

# 9. Delete the test fragment.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

[Asserts]
body == ""

# 10. Verify that deleted metadata cannot be retrieved.
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404
