# PUT Fragment Integration test

# 1. Create a plain text fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Original data`

HTTP/1.1 201

[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"
ownerId: jsonpath "$.fragment.ownerId"
created: jsonpath "$.fragment.created"

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 13

# 2. Update the fragment.
PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Updated fragment data`

HTTP/1.1 200

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{id}}"
jsonpath "$.fragment.ownerId" == "{{ownerId}}"
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 21

# 3. Retrieve the updated fragment.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Updated fragment data"

# 4. Verify the updated metadata.
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.status" == "ok"
jsonpath "$.fragment.id" == "{{id}}"
jsonpath "$.fragment.ownerId" == "{{ownerId}}"
jsonpath "$.fragment.created" == "{{created}}"
jsonpath "$.fragment.type" == "text/plain"
jsonpath "$.fragment.size" == 21

# 5. Attempt to change the fragment type.
PUT {{url}}
Content-Type: application/json
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`{"message":"Invalid update"}`

HTTP/1.1 400

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 400

# 6. Attempt to use an unsupported content type.
PUT {{url}}
Content-Type: application/xml
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`<message>Invalid update</message>`

HTTP/1.1 415

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 415

# 7. Attempt to update without authentication.
PUT {{url}}
Content-Type: text/plain
`Unauthorized update`

HTTP/1.1 401

# 8. Attempt to update another user's fragment.
PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user2@fragments-testing:test-password2
`Unauthorized update`

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404

# 9. Verify that failed updates did not modify the data.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Updated fragment data"

# 10. Delete the fragment.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

[Asserts]
body == ""

# 11. Attempt to update a deleted fragment.
PUT {{url}}
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Invalid update`

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404
