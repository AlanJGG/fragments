# Attempt to create an unsupported fragment
POST http://localhost:8080/v1/fragments
Content-Type: application/xml
[BasicAuth]
test-user1@fragments-testing.com:test-password1
`<fragment>Hello World</fragment>`

HTTP/1.1 415

[Asserts]
jsonpath "$.status" == "error"
jsonpath "$.error.code" == 415