# Fragment User Isolation Integration Test

# 1. Create a private fragment as user 1.
POST http://localhost:8080/v1/fragments
Content-Type: text/markdown
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`Private **fragment**`

HTTP/1.1 201

[Captures]
user1_url: header "Location"
user1_id: jsonpath "$.fragment.id"
user1_owner: jsonpath "$.fragment.ownerId"

# 2. Create a private fragment as user 2.
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
[BasicAuth]
test-user2@fragments-testing:test-password2
`User 2 private data`

HTTP/1.1 201

[Captures]
user2_url: header "Location"
user2_id: jsonpath "$.fragment.id"

[Asserts]
jsonpath "$.fragment.ownerId" != "{{user1_owner}}"

# 3. Verify that user 1 only sees their own fragments.
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
jsonpath "$.fragments" contains "{{user1_id}}"
jsonpath "$.fragments" not contains "{{user2_id}}"

# 4. Verify that user 2 only sees their own fragments.
GET http://localhost:8080/v1/fragments
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 200

[Asserts]
jsonpath "$.fragments" contains "{{user2_id}}"
jsonpath "$.fragments" not contains "{{user1_id}}"

# 5. Verify isolation in expanded fragment lists.
GET http://localhost:8080/v1/fragments?expand=1
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 200

[Asserts]
jsonpath "$.fragments[*].id" contains "{{user2_id}}"
jsonpath "$.fragments[*].id" not contains "{{user1_id}}"

# 6. Attempt to retrieve another user's fragment.
GET {{user1_url}}
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 404

[Asserts]
jsonpath "$.error.code" == 404

# 7. Attempt to retrieve another user's metadata.
GET {{user1_url}}/metadata
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 404

[Asserts]
jsonpath "$.error.code" == 404

# 8. Attempt to convert another user's fragment.
GET {{user1_url}}
Accept: text/html
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 404

# 9. Attempt to update another user's fragment.
PUT {{user1_url}}
Content-Type: text/markdown
[BasicAuth]
test-user2@fragments-testing:test-password2
`Unauthorized update`

HTTP/1.1 404

# 10. Attempt to delete another user's fragment.
DELETE {{user1_url}}
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 404

# 11. Verify that user 1 cannot retrieve user 2 data.
GET {{user2_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 404

# 12. Verify that user 1 data is unchanged.
GET {{user1_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 200

[Asserts]
body == "Private **fragment**"

# 13. Verify that user 2 can retrieve their own data.
GET {{user2_url}}
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 200

[Asserts]
body == "User 2 private data"

# 14. Delete user 1 test fragment.
DELETE {{user1_url}}
[BasicAuth]
test-user1@fragments-testing.com:test-password1

HTTP/1.1 204

# 15. Delete user 2 test fragment.
DELETE {{user2_url}}
[BasicAuth]
test-user2@fragments-testing:test-password2

HTTP/1.1 204
