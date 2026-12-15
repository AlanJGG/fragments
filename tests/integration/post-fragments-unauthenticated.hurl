# Attempt to create a fragment without authentication
POST http://localhost:8080/v1/fragments
Content-Type: text/plain
`This is an unauthenticated fragment!`

HTTP/1.1 401

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 401