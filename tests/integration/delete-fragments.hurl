# DELETE Fragment Integration Test

# 1. Create a fragment.
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Fragment to delete`

HTTP/1.1 201

[Captures]
url: header "Location"
id: jsonpath "$.fragment.id"

[Asserts]
jsonpath "$.status" == "ok"

# 2. Verify that the fragment appears in the user's list.
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.fragments" contains "{{id}}"

# 3. Attempt to delete without authentication.
DELETE {{url}}

HTTP/1.1 401

# 4. Attempt to delete another user's fragment.
DELETE {{url}}
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404

# 5. Verify that the fragment still exists.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Fragment to delete"

# 6. Delete the fragment as its owner.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

[Asserts]
body == ""

# 7. Verify that the fragment data no longer exists.
GET {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404

# 8. Verify that the fragment metadata no longer exists.
GET {{url}}/metadata
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404

# 9. Verify that the deleted fragment is not in the list.
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.fragments" not contains "{{id}}"

# 10. Attempt to delete the same fragment again.
DELETE {{url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 404
